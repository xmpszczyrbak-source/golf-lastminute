# ⛳ Golf Last-Minute App

Vollständige Plattform zum Anbieten und Buchen von Last-Minute Greenfees – bestehend aus Backend-API, Club-Admin-Panel und mobiler App (iOS & Android).

---

## Projektstruktur

```
golf-lastminute/
├── backend/          Node.js REST-API + Regel-Engine
├── admin-panel/      React Web-App für Club-Admins
├── mobile-app/       React Native / Expo App für Spieler
├── docker-compose.yml          Lokale Entwicklung
├── docker-compose.prod.yml     Produktion (Hetzner + Traefik)
└── .github/workflows/deploy.yml  CI/CD Pipeline
```

---

## Schnellstart (lokal)

### Voraussetzungen
- Docker + Docker Compose
- Node.js 20+ (für mobile App)

### 1. Repository klonen und starten

```bash
git clone https://github.com/yourname/golf-lastminute.git
cd golf-lastminute

# Alle Services starten (DB, Redis, API, Admin-Panel)
docker compose up -d

# Logs verfolgen
docker compose logs -f api
```

### 2. Datenbank migrieren und Seed-Daten laden

```bash
# Migration wird automatisch beim ersten Start ausgeführt
# (docker-entrypoint-initdb.d)

# Demo-Daten laden
docker compose exec api node prisma/seed.js
```

### 3. Erreichbar unter

| Service | URL |
|---|---|
| API | http://localhost:3000 |
| Admin Panel | http://localhost:3001 |
| API Health | http://localhost:3000/health |

**Demo-Zugänge:**
- Spieler: `demo@example.com` / `password123`
- Club-Admin: `admin@gc-muenchen-sued.de` / `admin123`

### 4. Mobile App starten

```bash
cd mobile-app
npm install
npx expo start
```

Scanne den QR-Code mit der **Expo Go** App (iOS/Android).

---

## Konfiguration

### Backend `.env`

```bash
cp backend/.env.example backend/.env
# Dann Werte eintragen (Stripe, Firebase, SMTP...)
```

Wichtigste Variablen:

| Variable | Beschreibung |
|---|---|
| `DATABASE_URL` | PostgreSQL-Verbindungsstring |
| `STRIPE_SECRET_KEY` | Stripe API-Key (sk_test_... / sk_live_...) |
| `STRIPE_WEBHOOK_SECRET` | Stripe Webhook-Signing-Secret |
| `FIREBASE_PROJECT_ID` | Firebase Projekt für Push-Notifications |
| `SMTP_HOST` / `SMTP_PASS` | E-Mail-Versand (z.B. Resend) |
| `JWT_ACCESS_SECRET` | Mindestens 32 zufällige Zeichen |

### Mobile App `.env`

```bash
# mobile-app/.env
EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1
EXPO_PUBLIC_PROJECT_ID=your-eas-project-id
```

---

## Architektur

```
┌──────────────┐    ┌──────────────┐    ┌─────────────────┐
│  Mobile App  │    │  Admin Panel │    │  Club-Buchungs- │
│ (React Native│    │   (React)    │    │  system         │
└──────┬───────┘    └──────┬───────┘    └────────┬────────┘
       │                   │                      │ Webhook
       └──────────┬─────────┘                     │ (HMAC)
                  ▼                               ▼
         ┌─────────────────────────────────────────┐
         │            Backend API (Node.js)         │
         │  Auth │ Offers │ Bookings │ Notifications │
         └───────┬────────────────────┬────────────┘
                 │                    │
          ┌──────┴──────┐    ┌────────┴────────┐
          │ PostgreSQL  │    │     Redis        │
          │ (Daten)     │    │ (Cache/Sessions) │
          └─────────────┘    └─────────────────┘
                 │
         ┌───────┴────────┐
         │ Regel-Engine   │  ← läuft als separater Worker
         │ (Worker)       │    prüft alle 60s Regeln
         └────────────────┘
```

---

## API-Übersicht

### Authentifizierung
```
POST /api/v1/auth/register          Nutzer registrieren
POST /api/v1/auth/login             Login
POST /api/v1/auth/refresh           Token erneuern
POST /api/v1/auth/logout            Abmelden
POST /api/v1/auth/forgot-password   Passwort-Reset anfordern
```

### Angebote (public)
```
GET  /api/v1/offers                 Angebote suchen
     ?lat=48.137&lng=11.576         → mit Standortfilter
     &radius=20&date=2025-07-15     → Datum
     &holes=18&maxPrice=5000        → weitere Filter
     &sort=distance|price|tee_time  → Sortierung

GET  /api/v1/offers/:id             Einzelnes Angebot
```

### Buchungen (Auth required)
```
POST /api/v1/bookings               Buchen (gibt Stripe clientSecret)
GET  /api/v1/bookings/:id           Buchungsdetails
POST /api/v1/bookings/:id/cancel    Stornieren
POST /api/v1/webhooks/stripe        Stripe Webhook
```

### Club-API (Club-Admin Auth)
```
GET/PATCH /api/v1/club/profile      Club-Profil
GET/POST  /api/v1/club/rules        Automatische Regeln
GET/POST  /api/v1/club/offers       Angebote verwalten
GET       /api/v1/club/bookings     Eingegangene Buchungen
```

### Club-System-Webhook (API-Key Auth)
```
POST /api/v1/webhooks/club/tee-times       Belegung senden
POST /api/v1/webhooks/club/cancellations   Absage melden
```

---

## Club-Anbindung

Clubs senden ihre Belegungsdaten per HMAC-gesichertem Webhook:

```bash
# Signatur erstellen (Node.js)
const crypto = require('crypto');
const timestamp = Date.now().toString();
const body = JSON.stringify({ teeTime, currentPlayers, totalSlots, originalPriceCents });
const signature = crypto.createHmac('sha256', API_SECRET)
  .update(timestamp + body).digest('hex');

# Request senden
POST https://api.yourdomain.de/api/v1/webhooks/club/tee-times
Headers:
  X-Api-Key:    glm_xxxxxxxx
  X-Timestamp:  1700000000000
  X-Signature:  abc123...
  Content-Type: application/json

Body:
{
  "teeTime": "2025-07-15T14:30:00Z",
  "currentPlayers": 1,
  "totalSlots": 4,
  "originalPriceCents": 8000
}
```

---

## Deployment (Produktion)

### 1. Server vorbereiten (Hetzner CX31, Ubuntu 22.04)

```bash
# Docker installieren
curl -fsSL https://get.docker.com | sh
usermod -aG docker $USER

# Projektverzeichnis anlegen
mkdir -p /opt/golf-lastminute && cd /opt/golf-lastminute
```

### 2. Secrets setzen

```bash
cp .env.prod.example .env.prod
nano .env.prod  # Alle Werte eintragen

# Wichtig: starke Passwörter generieren
openssl rand -hex 32  # für JWT_ACCESS_SECRET
openssl rand -hex 32  # für JWT_REFRESH_SECRET
openssl rand -hex 16  # für DB_PASSWORD
```

### 3. Images bauen und starten

```bash
# Images bauen
docker build -t golf-lastminute-api:latest ./backend
docker build -t golf-lastminute-admin:latest ./admin-panel \
  --build-arg VITE_API_URL=https://api.yourdomain.de/api/v1

# Starten (Traefik übernimmt TLS automatisch)
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d

# Erste Migration
docker compose -f docker-compose.prod.yml exec api \
  psql $DATABASE_URL -f prisma/migrations/001_initial.sql

# Demo-Daten (optional)
docker compose -f docker-compose.prod.yml exec api node prisma/seed.js
```

### 4. DNS konfigurieren

```
api.yourdomain.de    → Server-IP
admin.yourdomain.de  → Server-IP
```

---

## Mobile App – App-Store Deployment

### Vorbereitung

```bash
cd mobile-app
npm install -g eas-cli
eas login
```

### iOS (App Store)

```bash
# Build
eas build --platform ios --profile production

# Submit (nach erfolgreichem Build)
eas submit --platform ios --profile production
```

### Android (Google Play)

```bash
# Build (AAB)
eas build --platform android --profile production

# Submit
eas submit --platform android --profile production
```

**Checkliste vor App-Store-Einreichung:**
- [ ] `app.json`: `bundleIdentifier` / `package` auf eigene Domain setzen
- [ ] `eas.json`: `projectId` (nach `eas init`) eintragen
- [ ] Screenshots erstellen (iPhone 6.7", 5.5", iPad; Android Phone)
- [ ] Datenschutzerklärung-URL in App Store Connect / Google Play Console
- [ ] Stripe Live-Key in Produktions-Build verwenden
- [ ] Firebase-Projekt für Production-App registrieren

---

## Stripe-Integration einrichten

1. Account unter https://stripe.com anlegen
2. Test-Keys in `.env` eintragen
3. Webhook-Endpunkt registrieren:
   ```
   https://api.yourdomain.de/api/v1/webhooks/stripe
   Events: payment_intent.succeeded, payment_intent.payment_failed
   ```
4. Webhook-Secret in `.env` eintragen (`STRIPE_WEBHOOK_SECRET`)
5. Für mobile App: `@stripe/stripe-react-native` installieren und in `BookingConfirmScreen.js` den auskommentierten Code aktivieren

---

## Firebase einrichten (Push-Notifications)

1. Projekt unter https://console.firebase.google.com anlegen
2. Android-App + iOS-App registrieren
3. Dienstschlüssel (Service Account) herunterladen
4. Werte in `.env` eintragen:
   ```
   FIREBASE_PROJECT_ID=...
   FIREBASE_CLIENT_EMAIL=...
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
   ```
5. `google-services.json` (Android) / `GoogleService-Info.plist` (iOS) in `mobile-app/` ablegen

---

## Tests ausführen

```bash
cd backend

# Unit + Integration Tests (braucht laufende DB)
npm test

# Mit Docker
docker compose up -d db redis
npm test
```

---

## DSGVO-Checkliste

- [x] Einwilligung vor Standort-Erhebung (locationConsentAt)
- [x] Einwilligung bei Registrierung (gdprConsentAt)
- [x] Datenlöschung / Anonymisierung (DELETE /api/v1/users/me)
- [x] Datenexport als JSON (GET /api/v1/users/me/data-export)
- [x] Keine Kartendaten gespeichert (Stripe-seitig)
- [x] TLS für alle Verbindungen
- [x] Passwörter gehasht (bcrypt, cost 12)
- [x] Server-Standort EU (Hetzner Deutschland)
- [ ] AVV mit Hetzner abschließen
- [ ] AVV mit Stripe abschließen
- [ ] AVV mit Firebase/Google abschließen
- [ ] Datenschutzerklärung durch Anwalt prüfen lassen
- [ ] Impressum mit echten Kontaktdaten befüllen

---

## Lizenz

Proprietär – alle Rechte vorbehalten.
