-- Golf Last-Minute App – Initial Database Migration
-- Run: psql -d golf_lastminute -f prisma/migrations/001_initial.sql

-- Enums
CREATE TYPE "OfferStatus" AS ENUM ('ACTIVE', 'FULLY_BOOKED', 'EXPIRED', 'CANCELLED');
CREATE TYPE "TriggerType" AS ENUM ('AUTO_RULE', 'MANUAL', 'CANCELLATION');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'REFUNDED', 'FAILED');

-- Users
CREATE TABLE users (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                 VARCHAR(255) UNIQUE NOT NULL,
  password_hash         VARCHAR(255) NOT NULL,
  first_name            VARCHAR(100) NOT NULL,
  last_name             VARCHAR(100) NOT NULL,
  phone                 VARCHAR(30),
  push_token            VARCHAR(500),
  notification_radius_km INTEGER DEFAULT 20 NOT NULL,
  last_known_lat        DECIMAL(9,6),
  last_known_lng        DECIMAL(9,6),
  gdpr_consent_at       TIMESTAMPTZ,
  location_consent_at   TIMESTAMPTZ,
  created_at            TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  deleted_at            TIMESTAMPTZ
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_push_token ON users(push_token) WHERE push_token IS NOT NULL;
CREATE INDEX idx_users_location ON users(last_known_lat, last_known_lng)
  WHERE last_known_lat IS NOT NULL AND deleted_at IS NULL AND location_consent_at IS NOT NULL;

-- Refresh tokens
CREATE TABLE refresh_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token      VARCHAR(255) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);

-- Clubs
CREATE TABLE clubs (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                       VARCHAR(200) NOT NULL,
  address                    TEXT NOT NULL,
  city                       VARCHAR(100) NOT NULL,
  postal_code                VARCHAR(10) NOT NULL,
  lat                        DECIMAL(9,6) NOT NULL,
  lng                        DECIMAL(9,6) NOT NULL,
  holes_count                INTEGER NOT NULL CHECK (holes_count IN (9, 18)),
  contact_email              VARCHAR(255) NOT NULL,
  phone                      VARCHAR(30),
  website                    VARCHAR(500),
  description                TEXT,
  api_key_hash               VARCHAR(64),
  api_secret                 VARCHAR(64),
  webhook_url                VARCHAR(500),
  auto_publish_cancellations BOOLEAN DEFAULT TRUE NOT NULL,
  is_active                  BOOLEAN DEFAULT FALSE NOT NULL,
  created_at                 TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_clubs_location ON clubs(lat, lng) WHERE is_active = TRUE;
CREATE UNIQUE INDEX idx_clubs_contact_email ON clubs(contact_email);

-- Club admins
CREATE TABLE club_admins (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id       UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  first_name    VARCHAR(100) NOT NULL,
  last_name     VARCHAR(100) NOT NULL,
  role          VARCHAR(50) DEFAULT 'ADMIN' NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Club refresh tokens
CREATE TABLE club_refresh_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id   UUID NOT NULL REFERENCES club_admins(id) ON DELETE CASCADE,
  token      VARCHAR(255) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Club rules
CREATE TABLE club_rules (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id              UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name                 VARCHAR(200) DEFAULT 'Standard-Regel' NOT NULL,
  lead_time_minutes    INTEGER NOT NULL,
  min_players_required INTEGER NOT NULL,
  discount_percent     INTEGER NOT NULL CHECK (discount_percent BETWEEN 1 AND 90),
  max_slots_per_offer  INTEGER DEFAULT 4 NOT NULL,
  applies_to_days      INTEGER[] NOT NULL,
  is_active            BOOLEAN DEFAULT TRUE NOT NULL,
  created_at           TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_rules_club ON club_rules(club_id) WHERE is_active = TRUE;

-- Offers
CREATE TABLE offers (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id              UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  tee_time             TIMESTAMPTZ NOT NULL,
  original_price_cents INTEGER NOT NULL,
  offer_price_cents    INTEGER NOT NULL,
  slots_available      INTEGER NOT NULL,
  slots_total          INTEGER NOT NULL,
  status               "OfferStatus" DEFAULT 'ACTIVE' NOT NULL,
  trigger_type         "TriggerType" NOT NULL,
  rule_id              UUID REFERENCES club_rules(id),
  notes                TEXT,
  valid_until          TIMESTAMPTZ NOT NULL,
  created_at           TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_offers_active ON offers(status, valid_until) WHERE status = 'ACTIVE';
CREATE INDEX idx_offers_club ON offers(club_id, tee_time);
CREATE INDEX idx_offers_tee_time ON offers(tee_time);

-- Bookings
CREATE TABLE bookings (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id                 UUID NOT NULL REFERENCES offers(id),
  user_id                  UUID NOT NULL REFERENCES users(id),
  slots_booked             INTEGER DEFAULT 1 NOT NULL,
  total_price_cents        INTEGER NOT NULL,
  stripe_payment_intent_id VARCHAR(255),
  payment_status           "PaymentStatus" DEFAULT 'PENDING' NOT NULL,
  confirmation_code        VARCHAR(20) UNIQUE NOT NULL,
  cancelled_at             TIMESTAMPTZ,
  refund_amount_cents      INTEGER,
  created_at               TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_bookings_user ON bookings(user_id);
CREATE INDEX idx_bookings_offer ON bookings(offer_id);
CREATE INDEX idx_bookings_confirmation ON bookings(confirmation_code);

-- Tee-time occupancy (populated by club webhook)
CREATE TABLE tee_time_occupancies (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id              UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  tee_time             TIMESTAMPTZ NOT NULL,
  current_players      INTEGER NOT NULL,
  total_slots          INTEGER NOT NULL,
  original_price_cents INTEGER NOT NULL,
  external_ref         VARCHAR(100),
  updated_at           TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (club_id, tee_time)
);

CREATE INDEX idx_occupancies_club_time ON tee_time_occupancies(club_id, tee_time);
