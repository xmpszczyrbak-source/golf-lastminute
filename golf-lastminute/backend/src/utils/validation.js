const Joi = require('joi');

// ── User Auth ──────────────────────────────────────────────────────────────
const registerSchema = Joi.object({
  email: Joi.string().email().lowercase().required(),
  password: Joi.string().min(8).max(128).required(),
  firstName: Joi.string().min(1).max(100).required(),
  lastName: Joi.string().min(1).max(100).required(),
  phone: Joi.string().pattern(/^\+?[0-9\s\-().]{7,30}$/).optional(),
  gdprConsent: Joi.boolean().valid(true).required().messages({
    'any.only': 'DSGVO-Einwilligung ist erforderlich',
  }),
});

const loginSchema = Joi.object({
  email: Joi.string().email().lowercase().required(),
  password: Joi.string().required(),
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().email().lowercase().required(),
});

const resetPasswordSchema = Joi.object({
  token: Joi.string().required(),
  password: Joi.string().min(8).max(128).required(),
});

// ── User Profile ───────────────────────────────────────────────────────────
const updateProfileSchema = Joi.object({
  firstName: Joi.string().min(1).max(100),
  lastName: Joi.string().min(1).max(100),
  phone: Joi.string().pattern(/^\+?[0-9\s\-().]{7,30}$/).allow(null),
  notificationRadiusKm: Joi.number().integer().min(1).max(200),
}).min(1);

const updateLocationSchema = Joi.object({
  lat: Joi.number().min(-90).max(90).required(),
  lng: Joi.number().min(-180).max(180).required(),
  locationConsent: Joi.boolean().valid(true).required(),
});

const pushTokenSchema = Joi.object({
  token: Joi.string().required(),
  platform: Joi.string().valid('ios', 'android').required(),
});

// ── Club Auth ──────────────────────────────────────────────────────────────
const clubRegisterSchema = Joi.object({
  name: Joi.string().min(2).max(200).required(),
  address: Joi.string().min(5).max(500).required(),
  city: Joi.string().min(2).max(100).required(),
  postalCode: Joi.string().min(4).max(10).required(),
  lat: Joi.number().min(-90).max(90).required(),
  lng: Joi.number().min(-180).max(180).required(),
  holesCount: Joi.number().valid(9, 18).required(),
  contactEmail: Joi.string().email().required(),
  phone: Joi.string().optional(),
  website: Joi.string().uri().optional(),
  description: Joi.string().max(2000).optional(),
  adminEmail: Joi.string().email().required(),
  adminPassword: Joi.string().min(8).max(128).required(),
  adminFirstName: Joi.string().min(1).max(100).required(),
  adminLastName: Joi.string().min(1).max(100).required(),
});

const clubUpdateSchema = Joi.object({
  name: Joi.string().min(2).max(200),
  address: Joi.string().min(5).max(500),
  city: Joi.string().min(2).max(100),
  postalCode: Joi.string().min(4).max(10),
  lat: Joi.number().min(-90).max(90),
  lng: Joi.number().min(-180).max(180),
  holesCount: Joi.number().valid(9, 18),
  contactEmail: Joi.string().email(),
  phone: Joi.string().allow(null),
  website: Joi.string().uri().allow(null),
  description: Joi.string().max(2000).allow(null),
  webhookUrl: Joi.string().uri().allow(null),
  autoPublishCancellations: Joi.boolean(),
}).min(1);

// ── Club Rules ─────────────────────────────────────────────────────────────
const clubRuleSchema = Joi.object({
  name: Joi.string().min(1).max(200).required(),
  leadTimeMinutes: Joi.number().integer().min(15).max(1440).required(),
  minPlayersRequired: Joi.number().integer().min(1).max(4).required(),
  discountPercent: Joi.number().integer().min(1).max(90).required(),
  maxSlotsPerOffer: Joi.number().integer().min(1).max(4).default(4),
  appliesToDays: Joi.array().items(Joi.number().integer().min(0).max(6)).min(1).required(),
  isActive: Joi.boolean().default(true),
});

// ── Offers ─────────────────────────────────────────────────────────────────
const createOfferSchema = Joi.object({
  teeTime: Joi.date().iso().greater('now').required(),
  originalPriceCents: Joi.number().integer().min(100).required(),
  offerPriceCents: Joi.number().integer().min(100).required(),
  slotsAvailable: Joi.number().integer().min(1).max(4).required(),
  slotsTotal: Joi.number().integer().min(1).max(4).required(),
  notes: Joi.string().max(500).optional(),
});

const searchOffersSchema = Joi.object({
  lat: Joi.number().min(-90).max(90),
  lng: Joi.number().min(-180).max(180),
  radius: Joi.number().min(1).max(500).default(20),
  date: Joi.date().iso(),
  holes: Joi.number().valid(9, 18),
  maxPrice: Joi.number().integer().min(0),
  sort: Joi.string().valid('distance', 'price', 'tee_time').default('distance'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
});

// ── Bookings ───────────────────────────────────────────────────────────────
const createBookingSchema = Joi.object({
  offerId: Joi.string().uuid().required(),
  slotsBooked: Joi.number().integer().min(1).max(4).default(1),
});

// ── Tee-Time Webhook (from club systems) ──────────────────────────────────
const teeTimeWebhookSchema = Joi.object({
  teeTime: Joi.date().iso().required(),
  currentPlayers: Joi.number().integer().min(0).max(4).required(),
  totalSlots: Joi.number().integer().min(1).max(4).required(),
  originalPriceCents: Joi.number().integer().min(0).required(),
  externalRef: Joi.string().max(100).optional(),
});

function validate(schema, target = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[target], {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      const errors = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      }));
      return res.status(422).json({ success: false, error: 'Validierungsfehler', errors });
    }
    req[target] = value;
    next();
  };
}

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  updateLocationSchema,
  pushTokenSchema,
  clubRegisterSchema,
  clubUpdateSchema,
  clubRuleSchema,
  createOfferSchema,
  searchOffersSchema,
  createBookingSchema,
  teeTimeWebhookSchema,
};
