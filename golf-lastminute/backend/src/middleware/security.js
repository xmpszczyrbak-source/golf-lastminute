const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const config = require('../config');

// ── CORS ───────────────────────────────────────────────────────────────────
const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl)
    if (!origin) return callback(null, true);
    if (config.corsOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Api-Key', 'X-Signature', 'X-Timestamp'],
});

// ── Helmet (security headers) ──────────────────────────────────────────────
const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
});

// ── Rate limiters ──────────────────────────────────────────────────────────
const generalLimiter = rateLimit({
  windowMs: 60 * 1000,       // 1 minute
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Zu viele Anfragen. Bitte warte eine Minute.' },
});

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Zu viele Login-Versuche. Bitte warte eine Minute.' },
  skipSuccessfulRequests: true,
});

const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Zu viele Anfragen. Bitte warte 15 Minuten.' },
});

// ── Club webhook API key verification ─────────────────────────────────────
const crypto = require('crypto');
const prisma = require('../config/prisma');
const { errorResponse } = require('../utils/response');
const logger = require('../utils/logger');

async function verifyClubApiKey(req, res, next) {
  try {
    const apiKey = req.headers['x-api-key'];
    const signature = req.headers['x-signature'];
    const timestamp = req.headers['x-timestamp'];

    if (!apiKey || !signature || !timestamp) {
      return errorResponse(res, 'API-Key, Signatur und Timestamp erforderlich', 401);
    }

    // Replay attack protection – max 5 minutes
    const ts = parseInt(timestamp, 10);
    if (isNaN(ts) || Math.abs(Date.now() - ts) > 5 * 60 * 1000) {
      return errorResponse(res, 'Request abgelaufen (Timestamp)', 401);
    }

    // Hash of the incoming api key to look up club
    const incomingKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
    const club = await prisma.club.findFirst({
      where: { apiKeyHash: incomingKeyHash, isActive: true },
    });

    if (!club || !club.apiSecret) {
      return errorResponse(res, 'Ungültiger API-Key', 401);
    }

    // Verify HMAC signature
    const rawBody = JSON.stringify(req.body);
    const expected = crypto
      .createHmac('sha256', club.apiSecret)
      .update(timestamp + rawBody)
      .digest('hex');

    const sigBuffer = Buffer.from(signature, 'hex');
    const expBuffer = Buffer.from(expected, 'hex');

    if (sigBuffer.length !== expBuffer.length || !crypto.timingSafeEqual(sigBuffer, expBuffer)) {
      logger.warn('Invalid webhook signature', { clubId: club.id });
      return errorResponse(res, 'Ungültige Signatur', 401);
    }

    req.club = club;
    next();
  } catch (err) {
    logger.error('Webhook auth error', { error: err.message });
    return errorResponse(res, 'Authentifizierungsfehler', 500);
  }
}

// ── Error handler ──────────────────────────────────────────────────────────
function errorHandler(err, req, res, next) {
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  if (err.name === 'ValidationError') {
    return res.status(422).json({ success: false, error: err.message });
  }
  if (err.code === 'P2002') {
    return res.status(409).json({ success: false, error: 'Datensatz existiert bereits' });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ success: false, error: 'Datensatz nicht gefunden' });
  }

  const statusCode = err.statusCode || 500;
  const message =
    config.nodeEnv === 'production' && statusCode === 500
      ? 'Interner Serverfehler'
      : err.message;

  res.status(statusCode).json({ success: false, error: message });
}

function notFoundHandler(req, res) {
  res.status(404).json({ success: false, error: `Route ${req.method} ${req.path} nicht gefunden` });
}

module.exports = {
  corsMiddleware,
  helmetMiddleware,
  generalLimiter,
  authLimiter,
  strictLimiter,
  verifyClubApiKey,
  errorHandler,
  notFoundHandler,
};
