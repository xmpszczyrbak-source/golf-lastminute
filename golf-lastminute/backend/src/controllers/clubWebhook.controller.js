const prisma = require('../config/prisma');
const { successResponse, errorResponse } = require('../utils/response');
const { notifyNearbyUsers } = require('./offers.controller');
const logger = require('../utils/logger');

/**
 * Receives current tee-time occupancy data from club booking systems.
 * Club sends this for each tee time approaching the lead-time threshold.
 * The rule engine also runs on a cron; this webhook enables real-time updates.
 */
async function receiveTeeTime(req, res) {
  const { teeTime, currentPlayers, totalSlots, originalPriceCents, externalRef } = req.body;
  const club = req.club;

  const teeTimeDate = new Date(teeTime);
  const now = new Date();

  if (teeTimeDate <= now) {
    return errorResponse(res, 'Startzeit liegt in der Vergangenheit', 400);
  }

  // Find matching active rule for this club and time
  const minutesUntilTeeTime = Math.floor((teeTimeDate - now) / (1000 * 60));
  const dayOfWeek = teeTimeDate.getDay(); // 0 = Sunday... JS convention

  const rules = await prisma.clubRule.findMany({
    where: { clubId: club.id, isActive: true },
  });

  // Find the most appropriate rule: lead time must match AND day must match
  const matchingRule = rules.find((rule) => {
    const dayMatch = rule.appliesToDays.includes(dayOfWeek);
    const timeMatch =
      minutesUntilTeeTime <= rule.leadTimeMinutes &&
      minutesUntilTeeTime >= rule.leadTimeMinutes - 10; // 10-minute grace
    return dayMatch && timeMatch && currentPlayers < rule.minPlayersRequired;
  });

  if (!matchingRule) {
    return successResponse(res, { message: 'Keine passende Regel gefunden, kein Angebot erstellt' });
  }

  // Check if an active offer for this tee time already exists
  const existingOffer = await prisma.offer.findFirst({
    where: {
      clubId: club.id,
      teeTime: teeTimeDate,
      status: { in: ['ACTIVE', 'FULLY_BOOKED'] },
    },
  });

  if (existingOffer) {
    return successResponse(res, { message: 'Angebot für diese Startzeit existiert bereits', offerId: existingOffer.id });
  }

  const slotsAvailable = Math.min(totalSlots - currentPlayers, matchingRule.maxSlotsPerOffer);
  const offerPriceCents = Math.round(originalPriceCents * (1 - matchingRule.discountPercent / 100));

  const offer = await prisma.offer.create({
    data: {
      clubId: club.id,
      teeTime: teeTimeDate,
      originalPriceCents,
      offerPriceCents,
      slotsAvailable,
      slotsTotal: totalSlots,
      triggerType: 'AUTO_RULE',
      ruleId: matchingRule.id,
      validUntil: teeTimeDate,
    },
    include: { club: true },
  });

  logger.info('Auto offer created via webhook', {
    offerId: offer.id,
    clubId: club.id,
    ruleId: matchingRule.id,
    discount: `${matchingRule.discountPercent}%`,
  });

  // Notify nearby users (non-blocking)
  notifyNearbyUsers(offer).catch((err) =>
    logger.warn('Push notification failed', { error: err.message })
  );

  return successResponse(res, { message: 'Angebot erstellt', offerId: offer.id }, 201);
}

/**
 * Called when a player cancels their booking through the club's own system.
 * Creates a last-minute offer from the freed slot.
 */
async function receiveExternalCancellation(req, res) {
  const { teeTime, freedSlots = 1, originalPriceCents, externalRef } = req.body;
  const club = req.club;

  if (!club.autoPublishCancellations) {
    return successResponse(res, { message: 'Automatische Veröffentlichung deaktiviert' });
  }

  const teeTimeDate = new Date(teeTime);
  const minutesUntilTeeTime = Math.floor((teeTimeDate - new Date()) / (1000 * 60));

  if (minutesUntilTeeTime < 0) {
    return successResponse(res, { message: 'Startzeit bereits vergangen' });
  }

  // For cancellations: apply maximum available discount rule
  const rules = await prisma.clubRule.findMany({
    where: { clubId: club.id, isActive: true },
    orderBy: { discountPercent: 'desc' },
  });
  const bestRule = rules[0];
  const discountPercent = bestRule?.discountPercent || 30;
  const offerPriceCents = Math.round(originalPriceCents * (1 - discountPercent / 100));

  // Check for existing offer for this tee time
  const existing = await prisma.offer.findFirst({
    where: { clubId: club.id, teeTime: teeTimeDate, status: 'ACTIVE' },
  });

  let offer;
  if (existing) {
    // Add freed slots to existing offer
    offer = await prisma.offer.update({
      where: { id: existing.id },
      data: { slotsAvailable: { increment: freedSlots } },
      include: { club: true },
    });
  } else {
    offer = await prisma.offer.create({
      data: {
        clubId: club.id,
        teeTime: teeTimeDate,
        originalPriceCents,
        offerPriceCents,
        slotsAvailable: freedSlots,
        slotsTotal: freedSlots,
        triggerType: 'CANCELLATION',
        validUntil: teeTimeDate,
      },
      include: { club: true },
    });

    notifyNearbyUsers(offer).catch((err) =>
      logger.warn('Push notification failed', { error: err.message })
    );
  }

  logger.info('Cancellation offer created', { offerId: offer.id, clubId: club.id });
  return successResponse(res, { offerId: offer.id }, 201);
}

module.exports = { receiveTeeTime, receiveExternalCancellation };
