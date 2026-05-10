const { verifyAccessToken } = require('../utils/auth');
const { errorResponse } = require('../utils/response');
const prisma = require('../config/prisma');
const logger = require('../utils/logger');

// ── User authentication ────────────────────────────────────────────────────
async function requireUser(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return errorResponse(res, 'Kein Authentifizierungs-Token vorhanden', 401);
    }
    const token = authHeader.split(' ')[1];
    const payload = verifyAccessToken(token);

    if (payload.type !== 'user') {
      return errorResponse(res, 'Ungültiger Token-Typ', 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub, deletedAt: null },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        notificationRadiusKm: true,
      },
    });

    if (!user) {
      return errorResponse(res, 'Nutzer nicht gefunden', 401);
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return errorResponse(res, 'Token abgelaufen', 401);
    }
    logger.warn('Auth middleware error', { error: err.message });
    return errorResponse(res, 'Ungültiger Token', 401);
  }
}

// ── Club admin authentication ──────────────────────────────────────────────
async function requireClubAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return errorResponse(res, 'Kein Authentifizierungs-Token vorhanden', 401);
    }
    const token = authHeader.split(' ')[1];
    const payload = verifyAccessToken(token);

    if (payload.type !== 'club_admin') {
      return errorResponse(res, 'Ungültiger Token-Typ', 401);
    }

    const admin = await prisma.clubAdmin.findUnique({
      where: { id: payload.sub },
      include: {
        club: {
          select: { id: true, name: true, isActive: true },
        },
      },
    });

    if (!admin) {
      return errorResponse(res, 'Admin nicht gefunden', 401);
    }

    req.admin = admin;
    req.club = admin.club;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return errorResponse(res, 'Token abgelaufen', 401);
    }
    return errorResponse(res, 'Ungültiger Token', 401);
  }
}

// ── Optional user auth (doesn't fail if no token) ─────────────────────────
async function optionalUser(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) return next();
    const token = authHeader.split(' ')[1];
    const payload = verifyAccessToken(token);
    if (payload.type === 'user') {
      const user = await prisma.user.findUnique({
        where: { id: payload.sub, deletedAt: null },
        select: { id: true, email: true, firstName: true, lastName: true },
      });
      req.user = user || null;
    }
  } catch {
    // ignore
  }
  next();
}

module.exports = { requireUser, requireClubAdmin, optionalUser };
