const bcrypt = require('bcrypt');
const crypto = require('crypto');
const prisma = require('../config/prisma');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateApiKey,
} = require('../utils/auth');
const { successResponse, errorResponse } = require('../utils/response');
const logger = require('../utils/logger');

const SALT_ROUNDS = 12;

// ── Club registration (also creates first admin) ───────────────────────────
async function registerClub(req, res) {
  const {
    name, address, city, postalCode, lat, lng, holesCount,
    contactEmail, phone, website, description,
    adminEmail, adminPassword, adminFirstName, adminLastName,
  } = req.body;

  const existing = await prisma.clubAdmin.findUnique({ where: { email: adminEmail } });
  if (existing) return errorResponse(res, 'Admin-E-Mail bereits registriert', 409);

  const adminPasswordHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);
  const apiKey = generateApiKey();
  const apiKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
  const apiSecret = crypto.randomBytes(32).toString('hex');

  const club = await prisma.club.create({
    data: {
      name, address, city, postalCode,
      lat, lng, holesCount, contactEmail,
      phone: phone || null, website: website || null,
      description: description || null,
      apiKeyHash, apiSecret,
      adminUsers: {
        create: {
          email: adminEmail,
          passwordHash: adminPasswordHash,
          firstName: adminFirstName,
          lastName: adminLastName,
          role: 'ADMIN',
        },
      },
    },
    include: { adminUsers: { select: { id: true, email: true, firstName: true, lastName: true } } },
  });

  logger.info('Club registered', { clubId: club.id, name: club.name });

  return successResponse(res, {
    club: {
      id: club.id, name: club.name, isActive: club.isActive,
      apiKey, // Return plain API key ONCE – not stored in DB
      apiKeyNote: 'Speichere diesen API-Key sicher! Er wird nur einmal angezeigt.',
    },
  }, 201);
}

// ── Club admin login ───────────────────────────────────────────────────────
async function loginClub(req, res) {
  const { email, password } = req.body;

  const admin = await prisma.clubAdmin.findUnique({
    where: { email },
    include: {
      club: { select: { id: true, name: true, isActive: true, holesCount: true } },
    },
  });

  const dummy = '$2b$12$invalidhashfortimingreasons.....';
  const valid = await bcrypt.compare(password, admin?.passwordHash || dummy);

  if (!admin || !valid) {
    return errorResponse(res, 'E-Mail oder Passwort falsch', 401);
  }

  const accessToken = generateAccessToken({ sub: admin.id, type: 'club_admin', clubId: admin.clubId });
  const refreshToken = generateRefreshToken({ sub: admin.id, type: 'club_admin' });

  await prisma.clubRefreshToken.create({
    data: {
      adminId: admin.id,
      token: refreshToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  const { passwordHash: _, ...adminData } = admin;
  return successResponse(res, { admin: adminData, accessToken, refreshToken });
}

// ── Refresh club token ─────────────────────────────────────────────────────
async function refreshClubToken(req, res) {
  const { refreshToken } = req.body;
  if (!refreshToken) return errorResponse(res, 'Refresh-Token erforderlich', 400);

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    return errorResponse(res, 'Ungültiger Refresh-Token', 401);
  }

  const stored = await prisma.clubRefreshToken.findUnique({ where: { token: refreshToken } });
  if (!stored || stored.expiresAt < new Date()) {
    return errorResponse(res, 'Refresh-Token abgelaufen', 401);
  }

  await prisma.clubRefreshToken.delete({ where: { token: refreshToken } });

  const admin = await prisma.clubAdmin.findUnique({ where: { id: payload.sub } });
  const newAccessToken = generateAccessToken({ sub: admin.id, type: 'club_admin', clubId: admin.clubId });
  const newRefreshToken = generateRefreshToken({ sub: admin.id, type: 'club_admin' });

  await prisma.clubRefreshToken.create({
    data: {
      adminId: admin.id,
      token: newRefreshToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  return successResponse(res, { accessToken: newAccessToken, refreshToken: newRefreshToken });
}

// ── Club logout ────────────────────────────────────────────────────────────
async function logoutClub(req, res) {
  const { refreshToken } = req.body;
  if (refreshToken) {
    await prisma.clubRefreshToken.deleteMany({ where: { token: refreshToken } }).catch(() => {});
  }
  return successResponse(res, { message: 'Erfolgreich abgemeldet' });
}

// ── Get club profile ───────────────────────────────────────────────────────
async function getClubProfile(req, res) {
  const club = await prisma.club.findUnique({
    where: { id: req.club.id },
    select: {
      id: true, name: true, address: true, city: true, postalCode: true,
      lat: true, lng: true, holesCount: true, contactEmail: true,
      phone: true, website: true, description: true,
      webhookUrl: true, autoPublishCancellations: true,
      isActive: true, createdAt: true,
      _count: { select: { offers: true } },
    },
  });
  return successResponse(res, club);
}

// ── Update club profile ────────────────────────────────────────────────────
async function updateClubProfile(req, res) {
  const club = await prisma.club.update({
    where: { id: req.club.id },
    data: req.body,
    select: {
      id: true, name: true, address: true, city: true, postalCode: true,
      lat: true, lng: true, holesCount: true, contactEmail: true,
      phone: true, website: true, description: true,
      webhookUrl: true, autoPublishCancellations: true, isActive: true,
    },
  });
  return successResponse(res, club);
}

// ── Regenerate API key ─────────────────────────────────────────────────────
async function regenerateApiKey(req, res) {
  const apiKey = generateApiKey();
  const apiKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
  const apiSecret = crypto.randomBytes(32).toString('hex');

  await prisma.club.update({
    where: { id: req.club.id },
    data: { apiKeyHash, apiSecret },
  });

  logger.info('API key regenerated', { clubId: req.club.id });
  return successResponse(res, {
    apiKey,
    apiSecret,
    note: 'Speichere API-Key und Secret sicher! Sie werden nur einmal angezeigt.',
  });
}

module.exports = {
  registerClub,
  loginClub,
  refreshClubToken,
  logoutClub,
  getClubProfile,
  updateClubProfile,
  regenerateApiKey,
};
