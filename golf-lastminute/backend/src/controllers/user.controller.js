const prisma = require('../config/prisma');
const { successResponse, errorResponse } = require('../utils/response');
const logger = require('../utils/logger');

// ── Get own profile ────────────────────────────────────────────────────────
async function getProfile(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id, deletedAt: null },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      notificationRadiusKm: true,
      locationConsentAt: true,
      gdprConsentAt: true,
      createdAt: true,
      _count: { select: { bookings: true } },
    },
  });
  if (!user) return errorResponse(res, 'Nutzer nicht gefunden', 404);
  return successResponse(res, user);
}

// ── Update profile ─────────────────────────────────────────────────────────
async function updateProfile(req, res) {
  const data = req.body;
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data,
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      notificationRadiusKm: true,
    },
  });
  return successResponse(res, user);
}

// ── Update location (with consent) ────────────────────────────────────────
async function updateLocation(req, res) {
  const { lat, lng, locationConsent } = req.body;
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      lastKnownLat: lat,
      lastKnownLng: lng,
      locationConsentAt: locationConsent ? new Date() : undefined,
    },
    select: { id: true, lastKnownLat: true, lastKnownLng: true, locationConsentAt: true },
  });
  return successResponse(res, user);
}

// ── Register push token ────────────────────────────────────────────────────
async function registerPushToken(req, res) {
  const { token } = req.body;
  await prisma.user.update({
    where: { id: req.user.id },
    data: { pushToken: token },
  });
  return successResponse(res, { message: 'Push-Token registriert' });
}

// ── Remove push token (opt-out) ────────────────────────────────────────────
async function removePushToken(req, res) {
  await prisma.user.update({
    where: { id: req.user.id },
    data: { pushToken: null },
  });
  return successResponse(res, { message: 'Push-Benachrichtigungen deaktiviert' });
}

// ── GDPR: Data export (Art. 20) ────────────────────────────────────────────
async function exportData(req, res) {
  const userId = req.user.id;

  const [user, bookings] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, firstName: true, lastName: true,
        phone: true, notificationRadiusKm: true,
        gdprConsentAt: true, locationConsentAt: true, createdAt: true,
      },
    }),
    prisma.booking.findMany({
      where: { userId },
      include: {
        offer: {
          include: { club: { select: { name: true, address: true, city: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const exportData = {
    exportedAt: new Date().toISOString(),
    exportedBy: 'Golf Last-Minute App',
    legalBasis: 'Art. 20 DSGVO – Recht auf Datenübertragbarkeit',
    profile: {
      id: user.id,
      email: user.email,
      name: `${user.firstName} ${user.lastName}`,
      phone: user.phone,
      notificationRadiusKm: user.notificationRadiusKm,
      registeredAt: user.createdAt,
      gdprConsentAt: user.gdprConsentAt,
      locationConsentAt: user.locationConsentAt,
    },
    bookings: bookings.map((b) => ({
      id: b.id,
      confirmationCode: b.confirmationCode,
      club: b.offer.club.name,
      clubAddress: `${b.offer.club.address}, ${b.offer.club.city}`,
      teeTime: b.offer.teeTime,
      slotsBooked: b.slotsBooked,
      totalPriceCents: b.totalPriceCents,
      paymentStatus: b.paymentStatus,
      bookedAt: b.createdAt,
      cancelledAt: b.cancelledAt,
    })),
  };

  logger.info('GDPR data export', { userId });
  return successResponse(res, exportData);
}

// ── GDPR: Delete account (Art. 17) ────────────────────────────────────────
async function deleteAccount(req, res) {
  const userId = req.user.id;

  // Anonymize user data (keep bookings for accounting, 10-year retention)
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        email: `deleted-${userId}@anonymized.invalid`,
        passwordHash: 'DELETED',
        firstName: 'Gelöscht',
        lastName: 'Gelöscht',
        phone: null,
        pushToken: null,
        lastKnownLat: null,
        lastKnownLng: null,
        locationConsentAt: null,
        deletedAt: new Date(),
      },
    }),
    prisma.refreshToken.deleteMany({ where: { userId } }),
  ]);

  logger.info('User account deleted (GDPR)', { userId });
  return successResponse(res, { message: 'Account gelöscht. Deine Daten wurden anonymisiert.' });
}

// ── Get own bookings ───────────────────────────────────────────────────────
async function getMyBookings(req, res) {
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where: { userId: req.user.id },
      include: {
        offer: {
          include: {
            club: { select: { id: true, name: true, address: true, city: true, lat: true, lng: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: parseInt(skip),
      take: parseInt(limit),
    }),
    prisma.booking.count({ where: { userId: req.user.id } }),
  ]);

  return res.json({
    success: true,
    data: bookings,
    pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / limit) },
  });
}

module.exports = {
  getProfile,
  updateProfile,
  updateLocation,
  registerPushToken,
  removePushToken,
  exportData,
  deleteAccount,
  getMyBookings,
};
