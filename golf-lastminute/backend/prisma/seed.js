/**
 * Seed script – creates demo data for local development.
 * Run: node prisma/seed.js
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Demo user
  const userHash = await bcrypt.hash('password123', 12);
  const user = await prisma.user.upsert({
    where: { email: 'demo@example.com' },
    update: {},
    create: {
      email: 'demo@example.com',
      passwordHash: userHash,
      firstName: 'Max',
      lastName: 'Mustermann',
      phone: '+49 151 12345678',
      notificationRadiusKm: 30,
      lastKnownLat: 48.137,
      lastKnownLng: 11.576,
      gdprConsentAt: new Date(),
      locationConsentAt: new Date(),
    },
  });
  console.log('✓ Demo user:', user.email);

  // Demo clubs
  const clubs = [
    {
      name: 'Golfclub München Süd',
      address: 'Golfstraße 1',
      city: 'München',
      postalCode: '81667',
      lat: 48.0999,
      lng: 11.5899,
      holesCount: 18,
      contactEmail: 'info@gc-muenchen-sued.de',
      phone: '+49 89 123456',
      description: 'Einer der schönsten 18-Loch-Plätze Bayerns mit herrlichem Alpenblick.',
    },
    {
      name: 'GC Starnberger See',
      address: 'Seestraße 42',
      city: 'Starnberg',
      postalCode: '82319',
      lat: 47.9988,
      lng: 11.3422,
      holesCount: 18,
      contactEmail: 'info@gc-starnberg.de',
      description: 'Idyllischer Platz direkt am Starnberger See.',
    },
    {
      name: 'Golfanlage Vaterstetten',
      address: 'Am Golfplatz 5',
      city: 'Vaterstetten',
      postalCode: '85591',
      lat: 48.1088,
      lng: 11.7652,
      holesCount: 9,
      contactEmail: 'info@golf-vaterstetten.de',
      description: 'Familienfreundlicher 9-Loch-Platz östlich von München.',
    },
  ];

  const adminHash = await bcrypt.hash('admin123', 12);

  for (const clubData of clubs) {
    const apiKey = `glm_${crypto.randomBytes(32).toString('hex')}`;
    const apiKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
    const apiSecret = crypto.randomBytes(32).toString('hex');

    const club = await prisma.club.upsert({
      where: { contactEmail: clubData.contactEmail },
      update: { isActive: true },
      create: {
        ...clubData,
        apiKeyHash,
        apiSecret,
        isActive: true,
        autoPublishCancellations: true,
        adminUsers: {
          create: {
            email: `admin@${clubData.contactEmail.split('@')[1]}`,
            passwordHash: adminHash,
            firstName: 'Club',
            lastName: 'Admin',
          },
        },
        rules: {
          create: [
            {
              name: '60-Minuten-Regel',
              leadTimeMinutes: 60,
              minPlayersRequired: 2,
              discountPercent: 40,
              maxSlotsPerOffer: 2,
              appliesToDays: [0, 1, 2, 3, 4, 5, 6],
            },
            {
              name: '120-Minuten-Wochenend-Regel',
              leadTimeMinutes: 120,
              minPlayersRequired: 3,
              discountPercent: 25,
              maxSlotsPerOffer: 3,
              appliesToDays: [5, 6, 0], // Fri, Sat, Sun
            },
          ],
        },
      },
    });

    // Create some sample offers
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(10, 0, 0, 0);

    await prisma.offer.create({
      data: {
        clubId: club.id,
        teeTime: tomorrow,
        originalPriceCents: 8000,
        offerPriceCents: 4800,
        slotsAvailable: 2,
        slotsTotal: 4,
        triggerType: 'MANUAL',
        validUntil: tomorrow,
        notes: 'Wetterbedingte Last-Minute-Freigabe',
      },
    }).catch(() => {}); // ignore duplicate

    console.log(`✓ Club: ${club.name} (API-Key gespeichert: ${apiKey.slice(0, 20)}...)`);
  }

  console.log('\n✅ Seeding complete!');
  console.log('Demo Login: demo@example.com / password123');
  console.log('Club Admin: admin@gc-muenchen-sued.de / admin123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
