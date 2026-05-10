/**
 * Rule Engine Worker
 * Runs every 60 seconds. For each active club rule, it checks all upcoming
 * tee times (if the club has provided occupancy data) and creates Last-Minute
 * offers when conditions are met.
 *
 * This worker is designed to run as a separate Node.js process:
 *   node src/workers/ruleEngine.worker.js
 *
 * In production, use PM2 or a Kubernetes CronJob.
 */

const prisma = require('../config/prisma');
const { notifyNearbyUsers } = require('../controllers/offers.controller');
const logger = require('../utils/logger');

const CHECK_INTERVAL_MS = 60 * 1000; // every 60 seconds

async function runRuleEngine() {
  const now = new Date();

  // Find all active rules across all active clubs
  const rules = await prisma.clubRule.findMany({
    where: { isActive: true, club: { isActive: true } },
    include: {
      club: {
        select: { id: true, name: true, lat: true, lng: true },
      },
    },
  });

  if (rules.length === 0) return;

  for (const rule of rules) {
    try {
      await processRule(rule, now);
    } catch (err) {
      logger.error('Rule processing error', { ruleId: rule.id, error: err.message });
    }
  }
}

async function processRule(rule, now) {
  const { leadTimeMinutes, minPlayersRequired, discountPercent, maxSlotsPerOffer, appliesToDays } = rule;

  // Calculate the target window: offers whose tee time is ~leadTimeMinutes away
  const windowStart = new Date(now.getTime() + (leadTimeMinutes - 1) * 60 * 1000);
  const windowEnd = new Date(now.getTime() + (leadTimeMinutes + 1) * 60 * 1000);

  // Find tee-time occupancy records in this window
  // (Clubs submit via webhook; we look at tee_time_occupancies table if it exists,
  //  or fall back to checking existing offers created by webhook with placeholder data)
  //
  // For simplicity, this engine checks if any TeeTimeOccupancy records exist.
  // If your club integration uses only webhooks, this worker acts as a safety net.

  const occupancies = await prisma.$queryRawUnsafe(`
    SELECT * FROM tee_time_occupancies
    WHERE club_id = $1
      AND tee_time BETWEEN $2 AND $3
      AND current_players < $4
    `, rule.clubId, windowStart, windowEnd, minPlayersRequired
  ).catch(() => []); // gracefully handle if table doesn't exist

  for (const occ of occupancies) {
    const teeTimeDay = new Date(occ.tee_time).getDay();
    if (!appliesToDays.includes(teeTimeDay)) continue;

    // Check if an offer already exists for this tee time
    const existing = await prisma.offer.findFirst({
      where: {
        clubId: rule.clubId,
        teeTime: occ.tee_time,
        status: { in: ['ACTIVE', 'FULLY_BOOKED'] },
      },
    });
    if (existing) continue;

    const slotsAvailable = Math.min(occ.total_slots - occ.current_players, maxSlotsPerOffer);
    const offerPriceCents = Math.round(occ.original_price_cents * (1 - discountPercent / 100));

    const offer = await prisma.offer.create({
      data: {
        clubId: rule.clubId,
        teeTime: occ.tee_time,
        originalPriceCents: occ.original_price_cents,
        offerPriceCents,
        slotsAvailable,
        slotsTotal: occ.total_slots,
        triggerType: 'AUTO_RULE',
        ruleId: rule.id,
        validUntil: occ.tee_time,
      },
      include: { club: true },
    });

    logger.info('Rule engine created offer', {
      offerId: offer.id,
      clubId: rule.clubId,
      ruleId: rule.id,
      teeTime: occ.tee_time,
    });

    await notifyNearbyUsers(offer).catch(() => {});
  }

  // Also expire offers that have passed their tee time
  await prisma.offer.updateMany({
    where: {
      status: 'ACTIVE',
      validUntil: { lt: now },
    },
    data: { status: 'EXPIRED' },
  });
}

// ── Start ──────────────────────────────────────────────────────────────────
async function start() {
  logger.info('Rule Engine Worker started');

  // Run immediately on startup
  await runRuleEngine().catch((err) => logger.error('Initial rule run failed', { error: err.message }));

  setInterval(async () => {
    try {
      await runRuleEngine();
    } catch (err) {
      logger.error('Rule engine interval error', { error: err.message });
    }
  }, CHECK_INTERVAL_MS);
}

start();

module.exports = { runRuleEngine }; // for testing
