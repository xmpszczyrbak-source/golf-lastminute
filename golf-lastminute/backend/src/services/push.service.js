const admin = require('firebase-admin');
const config = require('../config');
const logger = require('../utils/logger');

let initialized = false;

function initFirebase() {
  if (initialized || !config.firebase.projectId) return;
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: config.firebase.projectId,
        clientEmail: config.firebase.clientEmail,
        privateKey: config.firebase.privateKey,
      }),
    });
    initialized = true;
    logger.info('Firebase Admin SDK initialized');
  } catch (err) {
    logger.warn('Firebase init failed (push notifications disabled)', { error: err.message });
  }
}

initFirebase();

/**
 * Send push notification to a single device token
 */
async function sendPushNotification(token, title, body, data = {}) {
  if (!initialized) {
    logger.debug('Firebase not initialized, skipping push', { title });
    return null;
  }
  try {
    const result = await admin.messaging().send({
      token,
      notification: { title, body },
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
      android: {
        priority: 'high',
        notification: { channelId: 'golf_offers', sound: 'default' },
      },
      apns: {
        payload: { aps: { sound: 'default', badge: 1 } },
      },
    });
    return result;
  } catch (err) {
    // Token invalid or expired – caller should remove it
    if (err.code === 'messaging/registration-token-not-registered') {
      throw Object.assign(err, { invalidToken: true });
    }
    logger.error('Push send failed', { error: err.message, token: token.slice(0, 20) });
    throw err;
  }
}

/**
 * Send push notifications to multiple users near a new offer.
 * Automatically cleans up invalid tokens.
 */
async function notifyUsersNearOffer(users, offer, clubName) {
  if (!initialized || users.length === 0) return { sent: 0, failed: 0 };

  const teeTime = new Date(offer.teeTime).toLocaleTimeString('de-DE', {
    hour: '2-digit', minute: '2-digit',
  });
  const price = (offer.offerPriceCents / 100).toFixed(2);
  const discount = Math.round((1 - offer.offerPriceCents / offer.originalPriceCents) * 100);

  const messages = users
    .filter((u) => u.pushToken)
    .map((u) => ({
      token: u.pushToken,
      notification: {
        title: `⛳ Last-Minute: ${clubName}`,
        body: `${teeTime} Uhr – nur ${price} € (${discount}% Rabatt!)`,
      },
      data: {
        offerId: offer.id,
        type: 'NEW_OFFER',
        clubName,
        teeTime: offer.teeTime.toISOString(),
        price: String(offer.offerPriceCents),
      },
      android: {
        priority: 'high',
        notification: { channelId: 'golf_offers', sound: 'default' },
      },
      apns: {
        payload: { aps: { sound: 'default', badge: 1 } },
      },
    }));

  if (messages.length === 0) return { sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;
  const invalidTokens = [];

  // Firebase batch limit: 500 per call
  for (let i = 0; i < messages.length; i += 500) {
    const batch = messages.slice(i, i + 500);
    try {
      const response = await admin.messaging().sendAll(batch);
      sent += response.successCount;
      failed += response.failureCount;

      response.responses.forEach((r, idx) => {
        if (!r.success && r.error?.code === 'messaging/registration-token-not-registered') {
          invalidTokens.push(batch[idx].token);
        }
      });
    } catch (err) {
      logger.error('Batch push failed', { error: err.message });
      failed += batch.length;
    }
  }

  logger.info('Push notifications sent', { sent, failed, total: messages.length });

  // Return invalid tokens for cleanup by caller
  return { sent, failed, invalidTokens };
}

async function sendBookingConfirmationPush(token, booking, clubName, teeTime) {
  if (!token || !initialized) return null;
  const time = new Date(teeTime).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return sendPushNotification(
    token,
    '✅ Buchung bestätigt!',
    `${clubName} – ${time} Uhr | Code: ${booking.confirmationCode}`,
    { type: 'BOOKING_CONFIRMED', bookingId: booking.id }
  );
}

module.exports = {
  sendPushNotification,
  notifyUsersNearOffer,
  sendBookingConfirmationPush,
};
