const express = require('express');
const { corsMiddleware, helmetMiddleware, generalLimiter, errorHandler, notFoundHandler } = require('./middleware/security');
const routes = require('./routes');
const logger = require('./utils/logger');

const app = express();

// ── Security middleware ────────────────────────────────────────────────────
app.use(helmetMiddleware);
app.use(corsMiddleware);

// ── Body parsing ───────────────────────────────────────────────────────────
// NOTE: Stripe webhook needs raw body – its route uses express.raw() directly
app.use((req, res, next) => {
  if (req.originalUrl === '/api/v1/webhooks/stripe') return next();
  express.json({ limit: '1mb' })(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── Rate limiting ──────────────────────────────────────────────────────────
app.use('/api/', generalLimiter);

// ── Trust proxy (for Hetzner LB / Nginx) ──────────────────────────────────
app.set('trust proxy', 1);

// ── Health check ───────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: process.env.npm_package_version || '1.0.0' });
});

// ── API Routes ─────────────────────────────────────────────────────────────
app.use('/api/v1', routes);

// ── 404 & Error handlers ───────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
