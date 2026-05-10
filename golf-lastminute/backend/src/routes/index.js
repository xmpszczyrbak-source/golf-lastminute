const express = require('express');
const router = express.Router();

const { authLimiter, strictLimiter, verifyClubApiKey } = require('../middleware/security');
const { requireUser, requireClubAdmin } = require('../middleware/auth');
const { validate } = require('../utils/validation');
const v = require('../utils/validation');

const authCtrl = require('../controllers/auth.controller');
const userCtrl = require('../controllers/user.controller');
const clubAuthCtrl = require('../controllers/clubAuth.controller');
const clubRulesCtrl = require('../controllers/clubRules.controller');
const offersCtrl = require('../controllers/offers.controller');
const bookingsCtrl = require('../controllers/bookings.controller');
const webhookCtrl = require('../controllers/clubWebhook.controller');

// ═══════════════════════════════════════════════════════════
// USER AUTH
// ═══════════════════════════════════════════════════════════
const auth = express.Router();
auth.post('/register', authLimiter, validate(v.registerSchema), authCtrl.register);
auth.post('/login', authLimiter, validate(v.loginSchema), authCtrl.login);
auth.post('/refresh', authLimiter, authCtrl.refresh);
auth.post('/logout', authCtrl.logout);
auth.post('/forgot-password', strictLimiter, validate(v.forgotPasswordSchema), authCtrl.forgotPassword);
auth.post('/reset-password', strictLimiter, validate(v.resetPasswordSchema), authCtrl.resetPassword);
router.use('/auth', auth);

// ═══════════════════════════════════════════════════════════
// USER PROFILE & GDPR
// ═══════════════════════════════════════════════════════════
const users = express.Router();
users.use(requireUser);
users.get('/me', userCtrl.getProfile);
users.patch('/me', validate(v.updateProfileSchema), userCtrl.updateProfile);
users.delete('/me', userCtrl.deleteAccount);
users.get('/me/data-export', userCtrl.exportData);
users.get('/me/bookings', userCtrl.getMyBookings);
users.post('/me/location', validate(v.updateLocationSchema), userCtrl.updateLocation);
users.post('/me/push-token', validate(v.pushTokenSchema), userCtrl.registerPushToken);
users.delete('/me/push-token', userCtrl.removePushToken);
router.use('/users', users);

// ═══════════════════════════════════════════════════════════
// PUBLIC OFFERS
// ═══════════════════════════════════════════════════════════
const offers = express.Router();
offers.get('/', validate(v.searchOffersSchema, 'query'), offersCtrl.searchOffers);
offers.get('/:id', offersCtrl.getOffer);
router.use('/offers', offers);

// ═══════════════════════════════════════════════════════════
// BOOKINGS (authenticated user)
// ═══════════════════════════════════════════════════════════
const bookings = express.Router();
bookings.post('/', requireUser, validate(v.createBookingSchema), bookingsCtrl.createBooking);
bookings.get('/:id', requireUser, bookingsCtrl.getBooking);
bookings.post('/:id/cancel', requireUser, bookingsCtrl.cancelBooking);
router.use('/bookings', bookings);

// ═══════════════════════════════════════════════════════════
// STRIPE WEBHOOK (raw body needed)
// ═══════════════════════════════════════════════════════════
router.post(
  '/webhooks/stripe',
  express.raw({ type: 'application/json' }),
  bookingsCtrl.stripeWebhook
);

// ═══════════════════════════════════════════════════════════
// CLUB AUTH
// ═══════════════════════════════════════════════════════════
const clubAuth = express.Router();
clubAuth.post('/register', authLimiter, validate(v.clubRegisterSchema), clubAuthCtrl.registerClub);
clubAuth.post('/login', authLimiter, validate(v.loginSchema), clubAuthCtrl.loginClub);
clubAuth.post('/refresh', authLimiter, clubAuthCtrl.refreshClubToken);
clubAuth.post('/logout', clubAuthCtrl.logoutClub);
router.use('/club/auth', clubAuth);

// ═══════════════════════════════════════════════════════════
// CLUB DASHBOARD (authenticated club admin)
// ═══════════════════════════════════════════════════════════
const club = express.Router();
club.use(requireClubAdmin);

// Profile
club.get('/profile', clubAuthCtrl.getClubProfile);
club.patch('/profile', validate(v.clubUpdateSchema), clubAuthCtrl.updateClubProfile);
club.post('/profile/regenerate-api-key', clubAuthCtrl.regenerateApiKey);

// Rules
club.get('/rules', clubRulesCtrl.getRules);
club.post('/rules', validate(v.clubRuleSchema), clubRulesCtrl.createRule);
club.put('/rules/:id', validate(v.clubRuleSchema), clubRulesCtrl.updateRule);
club.delete('/rules/:id', clubRulesCtrl.deleteRule);

// Offers
club.get('/offers', offersCtrl.getClubOffers);
club.post('/offers', validate(v.createOfferSchema), offersCtrl.createOffer);
club.patch('/offers/:id', offersCtrl.updateOffer);

// Bookings
club.get('/bookings', offersCtrl.getClubBookings);

router.use('/club', club);

// ═══════════════════════════════════════════════════════════
// CLUB SYSTEM WEBHOOKS (API-key authenticated)
// ═══════════════════════════════════════════════════════════
const clubWebhooks = express.Router();
clubWebhooks.use(verifyClubApiKey);
clubWebhooks.post('/tee-times', validate(v.teeTimeWebhookSchema), webhookCtrl.receiveTeeTime);
clubWebhooks.post('/cancellations', webhookCtrl.receiveExternalCancellation);
router.use('/webhooks/club', clubWebhooks);

// ═══════════════════════════════════════════════════════════
// PUBLIC CLUBS (for app: club listing/search)
// ═══════════════════════════════════════════════════════════
router.get('/clubs', async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (page - 1) * limit;
  const clubs = await require('../config/prisma').club.findMany({
    where: { isActive: true },
    select: {
      id: true, name: true, address: true, city: true, lat: true, lng: true,
      holesCount: true, website: true, description: true,
    },
    orderBy: { name: 'asc' },
    skip: parseInt(skip),
    take: parseInt(limit),
  });
  res.json({ success: true, data: clubs });
});

router.get('/clubs/:id', async (req, res) => {
  const club = await require('../config/prisma').club.findUnique({
    where: { id: req.params.id, isActive: true },
    select: {
      id: true, name: true, address: true, city: true, postalCode: true,
      lat: true, lng: true, holesCount: true, phone: true, website: true, description: true,
    },
  });
  if (!club) return res.status(404).json({ success: false, error: 'Club nicht gefunden' });
  res.json({ success: true, data: club });
});

module.exports = router;
