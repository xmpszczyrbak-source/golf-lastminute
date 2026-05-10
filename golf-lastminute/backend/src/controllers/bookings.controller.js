const Stripe = require('stripe');
const prisma = require('../config/prisma');
const config = require('../config');
const { generateConfirmationCode } = require('../utils/auth');
const { successResponse, errorResponse } = require('../utils/response');
const { sendBookingConfirmationEmail, sendClubBookingNotification } = require('../services/email.service');
const { sendBookingConfirmationPush } = require('../services/push.service');
const logger = require('../utils/logger');

const stripe = config.stripe.secretKey ? new Stripe(config.stripe.secretKey) : null;

// ── Create booking (returns Stripe client secret) ─────────────────────────
async function createBooking(req, res) {
  const { offerId, slotsBooked = 1 } = req.body;
  const userId = req.user.id;

  // Use a transaction to prevent double-booking
  let booking;
  let paymentIntentClientSecret;

  try {
    await prisma.$transaction(async (tx) => {
      // Lock the offer row (SELECT FOR UPDATE via raw query not available in Prisma,
      // so we do an atomic decrement with a where-guard)
      const offer = await tx.offer.findUnique({
        where: { id: offerId },
        include: { club: true },
      });

      if (!offer) throw Object.assign(new Error('Angebot nicht gefunden'), { code: 'NOT_FOUND' });
      if (offer.status !== 'ACTIVE') throw Object.assign(new Error('Angebot nicht mehr aktiv'), { code: 'UNAVAILABLE' });
      if (offer.validUntil < new Date()) throw Object.assign(new Error('Angebot abgelaufen'), { code: 'EXPIRED' });
      if (offer.slotsAvailable < slotsBooked) {
        throw Object.assign(new Error(`Nur noch ${offer.slotsAvailable} Plätze verfügbar`), { code: 'INSUFFICIENT_SLOTS' });
      }

      const totalCents = offer.offerPriceCents * slotsBooked;
      const confirmationCode = generateConfirmationCode();

      // Create Stripe PaymentIntent
      let stripePaymentIntentId = null;
      if (stripe) {
        const intent = await stripe.paymentIntents.create({
          amount: totalCents,
          currency: 'eur',
          metadata: { offerId, userId, slotsBooked: String(slotsBooked), confirmationCode },
          description: `Golf Last-Minute: ${offer.club.name} – ${new Date(offer.teeTime).toLocaleDateString('de-DE')}`,
        });
        stripePaymentIntentId = intent.id;
        paymentIntentClientSecret = intent.client_secret;
      }

      // Reserve slots
      const updated = await tx.offer.updateMany({
        where: { id: offerId, slotsAvailable: { gte: slotsBooked }, status: 'ACTIVE' },
        data: {
          slotsAvailable: { decrement: slotsBooked },
        },
      });

      if (updated.count === 0) {
        throw Object.assign(new Error('Angebot in der Zwischenzeit vergeben'), { code: 'RACE_CONDITION' });
      }

      // Update offer status if fully booked
      const refreshed = await tx.offer.findUnique({ where: { id: offerId } });
      if (refreshed.slotsAvailable === 0) {
        await tx.offer.update({ where: { id: offerId }, data: { status: 'FULLY_BOOKED' } });
      }

      booking = await tx.booking.create({
        data: {
          offerId,
          userId,
          slotsBooked,
          totalPriceCents: totalCents,
          stripePaymentIntentId,
          paymentStatus: stripe ? 'PENDING' : 'PAID', // dev mode without Stripe → auto-paid
          confirmationCode,
        },
        include: {
          offer: { include: { club: true } },
          user: true,
        },
      });
    });
  } catch (err) {
    if (['NOT_FOUND', 'UNAVAILABLE', 'EXPIRED', 'INSUFFICIENT_SLOTS', 'RACE_CONDITION'].includes(err.code)) {
      return errorResponse(res, err.message, err.code === 'NOT_FOUND' ? 404 : 409);
    }
    logger.error('Booking creation failed', { error: err.message, offerId, userId });
    throw err;
  }

  logger.info('Booking created', { bookingId: booking.id, offerId, userId });

  // If no Stripe (dev mode) – send confirmation immediately
  if (!stripe) {
    await sendConfirmations(booking);
  }

  return successResponse(res, {
    bookingId: booking.id,
    confirmationCode: booking.confirmationCode,
    totalPriceCents: booking.totalPriceCents,
    ...(paymentIntentClientSecret ? { clientSecret: paymentIntentClientSecret } : {}),
    paymentRequired: !!stripe,
  }, 201);
}

// ── Get single booking ─────────────────────────────────────────────────────
async function getBooking(req, res) {
  const booking = await prisma.booking.findFirst({
    where: { id: req.params.id, userId: req.user.id },
    include: {
      offer: {
        include: {
          club: { select: { id: true, name: true, address: true, city: true, lat: true, lng: true, phone: true } },
        },
      },
    },
  });
  if (!booking) return errorResponse(res, 'Buchung nicht gefunden', 404);
  return successResponse(res, booking);
}

// ── Cancel booking ─────────────────────────────────────────────────────────
async function cancelBooking(req, res) {
  const booking = await prisma.booking.findFirst({
    where: { id: req.params.id, userId: req.user.id },
    include: { offer: true },
  });

  if (!booking) return errorResponse(res, 'Buchung nicht gefunden', 404);
  if (booking.cancelledAt) return errorResponse(res, 'Buchung bereits storniert', 409);
  if (booking.paymentStatus !== 'PAID') return errorResponse(res, 'Buchung kann nicht storniert werden', 400);

  const hoursUntilTeeTime = (new Date(booking.offer.teeTime) - new Date()) / (1000 * 60 * 60);
  let refundAmountCents = 0;

  // Refund policy: full refund if > 24h before tee time, else no refund
  if (hoursUntilTeeTime > 24) {
    refundAmountCents = booking.totalPriceCents;
  }

  await prisma.$transaction(async (tx) => {
    await tx.booking.update({
      where: { id: booking.id },
      data: {
        cancelledAt: new Date(),
        paymentStatus: refundAmountCents > 0 ? 'REFUNDED' : booking.paymentStatus,
        refundAmountCents,
      },
    });

    // Release slots
    await tx.offer.update({
      where: { id: booking.offerId },
      data: {
        slotsAvailable: { increment: booking.slotsBooked },
        status: 'ACTIVE',
      },
    });

    // Process Stripe refund
    if (refundAmountCents > 0 && stripe && booking.stripePaymentIntentId) {
      await stripe.refunds.create({
        payment_intent: booking.stripePaymentIntentId,
        amount: refundAmountCents,
      });
    }
  });

  return successResponse(res, {
    message: 'Buchung storniert',
    refundAmountCents,
    refundNote: refundAmountCents > 0
      ? 'Erstattung wird in 5-10 Werktagen bearbeitet'
      : 'Keine Erstattung (weniger als 24h vor Startzeit)',
  });
}

// ── Stripe webhook (payment confirmation) ─────────────────────────────────
async function stripeWebhook(req, res) {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, config.stripe.webhookSecret);
  } catch (err) {
    logger.warn('Stripe webhook signature invalid', { error: err.message });
    return res.status(400).json({ error: 'Invalid signature' });
  }

  if (event.type === 'payment_intent.succeeded') {
    const intent = event.data.object;
    const booking = await prisma.booking.findFirst({
      where: { stripePaymentIntentId: intent.id },
      include: { offer: { include: { club: true } }, user: true },
    });

    if (booking && booking.paymentStatus === 'PENDING') {
      await prisma.booking.update({
        where: { id: booking.id },
        data: { paymentStatus: 'PAID' },
      });
      await sendConfirmations(booking);
      logger.info('Payment confirmed', { bookingId: booking.id, intentId: intent.id });
    }
  }

  if (event.type === 'payment_intent.payment_failed') {
    const intent = event.data.object;
    const booking = await prisma.booking.findFirst({
      where: { stripePaymentIntentId: intent.id },
    });

    if (booking) {
      await prisma.$transaction([
        prisma.booking.update({ where: { id: booking.id }, data: { paymentStatus: 'FAILED' } }),
        prisma.offer.update({
          where: { id: booking.offerId },
          data: { slotsAvailable: { increment: booking.slotsBooked }, status: 'ACTIVE' },
        }),
      ]);
      logger.info('Payment failed, slots released', { bookingId: booking.id });
    }
  }

  res.json({ received: true });
}

// ── Internal: send all confirmations after payment ─────────────────────────
async function sendConfirmations(booking) {
  const { user, offer } = booking;
  const { club } = offer;

  await Promise.allSettled([
    sendBookingConfirmationEmail(user, booking, offer, club),
    sendClubBookingNotification(club, booking, offer, user),
    user.pushToken
      ? sendBookingConfirmationPush(user.pushToken, booking, club.name, offer.teeTime)
      : Promise.resolve(),
  ]);
}

module.exports = { createBooking, getBooking, cancelBooking, stripeWebhook };
