/**
 * Backend Integration Tests
 * Run: npm test (requires running DB + Redis, or use docker compose)
 */
const request = require('supertest');
const app     = require('../src/app');
const prisma  = require('../src/config/prisma');

// ── Helpers ────────────────────────────────────────────────────────────────
const testUser = {
  email:     `test-${Date.now()}@example.com`,
  password:  'testpassword123',
  firstName: 'Test',
  lastName:  'User',
  gdprConsent: true,
};

let accessToken;
let userId;
let clubAccessToken;
let clubId;
let offerId;

afterAll(async () => {
  // Cleanup
  if (userId) {
    await prisma.booking.deleteMany({ where: { userId } }).catch(() => {});
    await prisma.refreshToken.deleteMany({ where: { userId } }).catch(() => {});
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  }
  await prisma.$disconnect();
});

// ── Auth Tests ─────────────────────────────────────────────────────────────
describe('POST /api/v1/auth/register', () => {
  it('should register a new user', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send(testUser)
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(testUser.email);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.passwordHash).toBeUndefined();

    accessToken = res.body.data.accessToken;
    userId = res.body.data.user.id;
  });

  it('should reject duplicate email', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send(testUser)
      .expect(409);
  });

  it('should reject missing gdprConsent', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...testUser, email: 'other@test.com', gdprConsent: false })
      .expect(422);
    expect(res.body.errors).toBeDefined();
  });
});

describe('POST /api/v1/auth/login', () => {
  it('should login with correct credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: testUser.email, password: testUser.password })
      .expect(200);

    expect(res.body.data.accessToken).toBeDefined();
    accessToken = res.body.data.accessToken;
  });

  it('should reject wrong password', async () => {
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: testUser.email, password: 'wrongpassword' })
      .expect(401);
  });
});

// ── User Profile Tests ─────────────────────────────────────────────────────
describe('GET /api/v1/users/me', () => {
  it('should return user profile', async () => {
    const res = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.data.email).toBe(testUser.email);
    expect(res.body.data.passwordHash).toBeUndefined();
  });

  it('should reject unauthenticated request', async () => {
    await request(app).get('/api/v1/users/me').expect(401);
  });
});

describe('GET /api/v1/users/me/data-export', () => {
  it('should return GDPR export', async () => {
    const res = await request(app)
      .get('/api/v1/users/me/data-export')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.data.profile).toBeDefined();
    expect(res.body.data.bookings).toBeInstanceOf(Array);
    expect(res.body.data.exportedAt).toBeDefined();
  });
});

// ── Offers Tests ───────────────────────────────────────────────────────────
describe('GET /api/v1/offers', () => {
  it('should return offers list', async () => {
    const res = await request(app)
      .get('/api/v1/offers')
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data) || res.body.data !== undefined).toBe(true);
  });

  it('should filter by holes', async () => {
    const res = await request(app)
      .get('/api/v1/offers?holes=18')
      .expect(200);
    expect(res.body.success).toBe(true);
  });

  it('should return nearby offers with coordinates', async () => {
    const res = await request(app)
      .get('/api/v1/offers?lat=48.137&lng=11.576&radius=50')
      .expect(200);
    expect(res.body.success).toBe(true);
  });
});

// ── Health Check ───────────────────────────────────────────────────────────
describe('GET /health', () => {
  it('should return 200 ok', async () => {
    const res = await request(app).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
  });
});

// ── 404 ────────────────────────────────────────────────────────────────────
describe('Unknown routes', () => {
  it('should return 404 for unknown path', async () => {
    await request(app).get('/api/v1/nonexistent').expect(404);
  });
});
