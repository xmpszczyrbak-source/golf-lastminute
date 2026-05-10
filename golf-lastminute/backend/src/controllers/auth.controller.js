const bcrypt = require('bcrypt');
const crypto = require('crypto');
const prisma = require('../config/prisma');
const { getRedisClient } = require('../config/redis');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateSecureToken,
} = require('../utils/auth');
const { successResponse, errorResponse } = require('../utils/response');
const { sendWelcomeEmail, sendPasswordResetEmail } = require('../services/email.service');
const logger = require('../utils/logger');

const SALT_ROUNDS = 12;
const RESET_TOKEN_TTL = 60 * 60; // 1 hour in seconds

// ── Register ───────────────────────────────────────────────────────────────
async function register(req, res) {
  const { email, password, firstName, lastName, phone, gdprConsent } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return errorResponse(res, 'E-Mail-Adresse bereits registriert', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName,
      lastName,
      phone: phone || null,
      gdprConsentAt: gdprConsent ? new Date() : null,
    },
    select: { id: true, email: true, firstName: true, lastName: true, createdAt: true },
  });

  const accessToken = generateAccessToken({ sub: user.id, type: 'user' });
  const refreshToken = generateRefreshToken({ sub: user.id, type: 'user' });

  // Store refresh token
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      token: refreshToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  // Send welcome email (non-blocking)
  sendWelcomeEmail(user).catch((err) => logger.warn('Welcome email failed', { error: err.message }));

  logger.info('User registered', { userId: user.id, email: user.email });

  return successResponse(res, { user, accessToken, refreshToken }, 201);
}

// ── Login ──────────────────────────────────────────────────────────────────
async function login(req, res) {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email, deletedAt: null },
    select: { id: true, email: true, firstName: true, lastName: true, passwordHash: true },
  });

  // Timing-safe: always run bcrypt even if user not found
  const dummyHash = '$2b$12$invalidhashfortimingreasons.....';
  const valid = await bcrypt.compare(password, user?.passwordHash || dummyHash);

  if (!user || !valid) {
    return errorResponse(res, 'E-Mail oder Passwort falsch', 401);
  }

  const accessToken = generateAccessToken({ sub: user.id, type: 'user' });
  const refreshToken = generateRefreshToken({ sub: user.id, type: 'user' });

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      token: refreshToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  const { passwordHash: _, ...userWithoutHash } = user;
  return successResponse(res, { user: userWithoutHash, accessToken, refreshToken });
}

// ── Refresh token ──────────────────────────────────────────────────────────
async function refresh(req, res) {
  const { refreshToken } = req.body;
  if (!refreshToken) return errorResponse(res, 'Refresh-Token erforderlich', 400);

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    return errorResponse(res, 'Ungültiger Refresh-Token', 401);
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
  });

  if (!stored || stored.expiresAt < new Date()) {
    return errorResponse(res, 'Refresh-Token abgelaufen oder ungültig', 401);
  }

  // Rotate refresh token
  await prisma.refreshToken.delete({ where: { token: refreshToken } });

  const newAccessToken = generateAccessToken({ sub: payload.sub, type: 'user' });
  const newRefreshToken = generateRefreshToken({ sub: payload.sub, type: 'user' });

  await prisma.refreshToken.create({
    data: {
      userId: payload.sub,
      token: newRefreshToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  return successResponse(res, { accessToken: newAccessToken, refreshToken: newRefreshToken });
}

// ── Logout ─────────────────────────────────────────────────────────────────
async function logout(req, res) {
  const { refreshToken } = req.body;
  if (refreshToken) {
    await prisma.refreshToken.deleteMany({ where: { token: refreshToken } }).catch(() => {});
  }
  return successResponse(res, { message: 'Erfolgreich abgemeldet' });
}

// ── Forgot password ────────────────────────────────────────────────────────
async function forgotPassword(req, res) {
  const { email } = req.body;
  const user = await prisma.user.findUnique({ where: { email, deletedAt: null } });

  // Always return success to prevent email enumeration
  if (!user) {
    return successResponse(res, { message: 'Falls die E-Mail existiert, wurde ein Reset-Link gesendet.' });
  }

  const resetToken = generateSecureToken();
  const redis = getRedisClient();
  await redis.setex(`pwd_reset:${resetToken}`, RESET_TOKEN_TTL, user.id);

  sendPasswordResetEmail(user, resetToken).catch((err) =>
    logger.warn('Reset email failed', { error: err.message })
  );

  return successResponse(res, { message: 'Falls die E-Mail existiert, wurde ein Reset-Link gesendet.' });
}

// ── Reset password ─────────────────────────────────────────────────────────
async function resetPassword(req, res) {
  const { token, password } = req.body;
  const redis = getRedisClient();
  const userId = await redis.get(`pwd_reset:${token}`);

  if (!userId) return errorResponse(res, 'Token ungültig oder abgelaufen', 400);

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  await redis.del(`pwd_reset:${token}`);
  // Invalidate all refresh tokens
  await prisma.refreshToken.deleteMany({ where: { userId } });

  return successResponse(res, { message: 'Passwort erfolgreich geändert' });
}

module.exports = { register, login, refresh, logout, forgotPassword, resetPassword };
