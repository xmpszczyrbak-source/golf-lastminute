const prisma = require('../config/prisma');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');
const { notifyUsersNearOffer } = require('../services/push.service');
const logger = require('../utils/logger');

// ── Public: Search offers ──────────────────────────────────────────────────
async function searchOffers(req, res) {
  const { lat, lng, radius = 20, date, holes, maxPrice, sort = 'distance', page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  // Base filter
  const where = {
    status: 'ACTIVE',
    validUntil: { gt: new Date() },
    slotsAvailable: { gt: 0 },
    club: { isActive: true },
  };
  if (holes) where.club = { ...where.club, holesCount: parseInt(holes) };
  if (maxPrice) where.offerPriceCents = { lte: parseInt(maxPrice) };
  if (date) {
    const d = new Date(date);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    where.teeTime = { gte: d, lt: next };
  }

  // If location provided, use Haversine distance filter via raw query
  if (lat && lng) {
    const offers = await prisma.$queryRawUnsafe(`
      SELECT
        o.id, o.tee_time, o.original_price_cents, o.offer_price_cents,
        o.slots_available, o.slots_total, o.status, o.notes, o.created_at,
        c.id as club_id, c.name as club_name, c.address, c.city,
        c.lat as club_lat, c.lng as club_lng, c.holes_count,
        ROUND(
          6371 * acos(
            GREATEST(-1, LEAST(1,
              cos(radians($1::float)) * cos(radians(c.lat::float))
              * cos(radians(c.lng::float) - radians($2::float))
              + sin(radians($1::float)) * sin(radians(c.lat::float))
            ))
          )::numeric, 1
        ) AS distance_km
      FROM offers o
      JOIN clubs c ON o.club_id = c.id
      WHERE o.status = 'ACTIVE'
        AND o.valid_until > NOW()
        AND o.slots_available > 0
        AND c.is_active = true
        ${holes ? `AND c.holes_count = ${parseInt(holes)}` : ''}
        ${maxPrice ? `AND o.offer_price_cents <= ${parseInt(maxPrice)}` : ''}
        ${date ? `AND DATE(o.tee_time) = '${new Date(date).toISOString().split('T')[0]}'` : ''}
      HAVING ROUND(
        6371 * acos(
          GREATEST(-1, LEAST(1,
            cos(radians($1::float)) * cos(radians(c.lat::float))
            * cos(radians(c.lng::float) - radians($2::float))
            + sin(radians($1::float)) * sin(radians(c.lat::float))
          ))
        )::numeric, 1
      ) <= $3::float
      ORDER BY ${sort === 'price' ? 'o.offer_price_cents ASC' : sort === 'tee_time' ? 'o.tee_time ASC' : 'distance_km ASC'}
      LIMIT $4 OFFSET $5
    `, parseFloat(lat), parseFloat(lng), parseFloat(radius), parseInt(limit), parseInt(skip));

    return res.json({ success: true, data: offers });
  }

  // Without location: standard prisma query
  const [offers, total] = await Promise.all([
    prisma.offer.findMany({
      where,
      include: {
        club: { select: { id: true, name: true, address: true, city: true, lat: true, lng: true, holesCount: true } },
      },
      orderBy: sort === 'price' ? { offerPriceCents: 'asc' } : { teeTime: 'asc' },
      skip: parseInt(skip),
      take: parseInt(limit),
    }),
    prisma.offer.count({ where }),
  ]);

  return paginatedResponse(res, offers, total, page, limit);
}

// ── Public: Get single offer ───────────────────────────────────────────────
async function getOffer(req, res) {
  const offer = await prisma.offer.findUnique({
    where: { id: req.params.id },
    include: {
      club: {
        select: {
          id: true, name: true, address: true, city: true, postalCode: true,
          lat: true, lng: true, holesCount: true, phone: true, website: true, description: true,
        },
      },
    },
  });

  if (!offer) return errorResponse(res, 'Angebot nicht gefunden', 404);
  if (offer.status !== 'ACTIVE') return errorResponse(res, 'Angebot nicht mehr verfügbar', 410);

  return successResponse(res, offer);
}

// ── Club: List own offers ──────────────────────────────────────────────────
async function getClubOffers(req, res) {
  const { status, page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  const where = { clubId: req.club.id };
  if (status) where.status = status;

  const [offers, total] = await Promise.all([
    prisma.offer.findMany({
      where,
      include: {
        _count: { select: { bookings: true } },
        rule: { select: { name: true } },
      },
      orderBy: { teeTime: 'desc' },
      skip: parseInt(skip),
      take: parseInt(limit),
    }),
    prisma.offer.count({ where }),
  ]);

  return paginatedResponse(res, offers, total, page, limit);
}

// ── Club: Create manual offer ──────────────────────────────────────────────
async function createOffer(req, res) {
  const { teeTime, originalPriceCents, offerPriceCents, slotsAvailable, slotsTotal, notes } = req.body;

  if (offerPriceCents >= originalPriceCents) {
    return errorResponse(res, 'Angebotspreis muss niedriger als Originalpreis sein', 400);
  }

  const offer = await prisma.offer.create({
    data: {
      clubId: req.club.id,
      teeTime: new Date(teeTime),
      originalPriceCents,
      offerPriceCents,
      slotsAvailable,
      slotsTotal,
      notes: notes || null,
      triggerType: 'MANUAL',
      validUntil: new Date(teeTime),
    },
    include: {
      club: { select: { id: true, name: true, lat: true, lng: true } },
    },
  });

  // Trigger push notifications asynchronously
  notifyNearbyUsers(offer).catch((err) =>
    logger.warn('Push notification failed for new offer', { error: err.message })
  );

  logger.info('Manual offer created', { offerId: offer.id, clubId: req.club.id });
  return successResponse(res, offer, 201);
}

// ── Club: Update/cancel offer ──────────────────────────────────────────────
async function updateOffer(req, res) {
  const { id } = req.params;
  const existing = await prisma.offer.findFirst({ where: { id, clubId: req.club.id } });
  if (!existing) return errorResponse(res, 'Angebot nicht gefunden', 404);

  const offer = await prisma.offer.update({
    where: { id },
    data: req.body,
  });
  return successResponse(res, offer);
}

// ── Club: Get club bookings ────────────────────────────────────────────────
async function getClubBookings(req, res) {
  const { status, page = 1, limit = 20, from, to } = req.query;
  const skip = (page - 1) * limit;

  const where = { offer: { clubId: req.club.id } };
  if (status) where.paymentStatus = status;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) where.createdAt.lte = new Date(to);
  }

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: {
        offer: { select: { teeTime: true, offerPriceCents: true } },
        user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: parseInt(skip),
      take: parseInt(limit),
    }),
    prisma.booking.count({ where }),
  ]);

  return paginatedResponse(res, bookings, total, page, limit);
}

// ── Internal: notify nearby users (called after offer creation) ────────────
async function notifyNearbyUsers(offer) {
  const users = await prisma.$queryRawUnsafe(`
    SELECT u.id, u.push_token, u.notification_radius_km
    FROM users u
    WHERE u.push_token IS NOT NULL
      AND u.deleted_at IS NULL
      AND u.location_consent_at IS NOT NULL
      AND u.last_known_lat IS NOT NULL
      AND u.last_known_lng IS NOT NULL
      AND (
        6371 * acos(
          GREATEST(-1, LEAST(1,
            cos(radians(u.last_known_lat::float)) * cos(radians($1::float))
            * cos(radians($2::float) - radians(u.last_known_lng::float))
            + sin(radians(u.last_known_lat::float)) * sin(radians($1::float))
          ))
        )
      ) <= u.notification_radius_km
  `, parseFloat(offer.club.lat), parseFloat(offer.club.lng));

  if (users.length === 0) return;

  const { invalidTokens } = await notifyUsersNearOffer(users, offer, offer.club.name);

  // Clean up invalid tokens
  if (invalidTokens?.length > 0) {
    await prisma.user.updateMany({
      where: { pushToken: { in: invalidTokens } },
      data: { pushToken: null },
    });
  }
}

module.exports = {
  searchOffers,
  getOffer,
  getClubOffers,
  createOffer,
  updateOffer,
  getClubBookings,
  notifyNearbyUsers,
};
