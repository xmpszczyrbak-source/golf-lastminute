const nodemailer = require('nodemailer');
const config = require('../config');
const logger = require('../utils/logger');

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    });
  }
  return transporter;
}

async function sendMail(to, subject, html) {
  try {
    const info = await getTransporter().sendMail({
      from: config.smtp.from,
      to,
      subject,
      html,
    });
    logger.info('Email sent', { to, subject, messageId: info.messageId });
    return info;
  } catch (err) {
    logger.error('Email send failed', { to, subject, error: err.message });
    throw err;
  }
}

// ── Email templates ────────────────────────────────────────────────────────
async function sendWelcomeEmail(user) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
      <div style="background:#1F4E79;padding:24px;text-align:center">
        <h1 style="color:#fff;margin:0">⛳ Golf Last-Minute</h1>
      </div>
      <div style="padding:32px">
        <h2>Willkommen, ${user.firstName}!</h2>
        <p>Dein Account wurde erfolgreich erstellt. Du kannst ab sofort Last-Minute-Angebote 
        von Golfclubs in deiner Nähe buchen.</p>
        <p>Aktiviere Push-Benachrichtigungen in der App, um sofort informiert zu werden, 
        wenn ein neues Angebot in deiner Nähe verfügbar ist.</p>
        <div style="background:#f5f5f5;border-radius:8px;padding:16px;margin:24px 0">
          <strong>Dein Account:</strong><br>
          E-Mail: ${user.email}
        </div>
        <p>Viel Spaß auf dem Platz! 🏌️</p>
      </div>
      <div style="background:#f0f0f0;padding:16px;text-align:center;font-size:12px;color:#666">
        Golf Last-Minute | <a href="#">Datenschutz</a> | <a href="#">Impressum</a>
      </div>
    </div>`;
  return sendMail(user.email, 'Willkommen bei Golf Last-Minute!', html);
}

async function sendBookingConfirmationEmail(user, booking, offer, club) {
  const teeDate = new Date(offer.teeTime).toLocaleDateString('de-DE', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  const teeTime = new Date(offer.teeTime).toLocaleTimeString('de-DE', {
    hour: '2-digit', minute: '2-digit',
  });
  const price = (booking.totalPriceCents / 100).toFixed(2);

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
      <div style="background:#1F4E79;padding:24px;text-align:center">
        <h1 style="color:#fff;margin:0">⛳ Buchungsbestätigung</h1>
      </div>
      <div style="padding:32px">
        <h2>Deine Buchung ist bestätigt! ✅</h2>
        <div style="background:#e8f5e9;border-left:4px solid #4CAF50;padding:16px;margin:16px 0;border-radius:4px">
          <strong style="font-size:20px">Buchungscode: ${booking.confirmationCode}</strong>
        </div>
        <table style="width:100%;border-collapse:collapse">
          <tr><td style="padding:8px 0;color:#666">Club</td><td style="padding:8px 0"><strong>${club.name}</strong></td></tr>
          <tr><td style="padding:8px 0;color:#666">Datum</td><td style="padding:8px 0">${teeDate}</td></tr>
          <tr><td style="padding:8px 0;color:#666">Startzeit</td><td style="padding:8px 0">${teeTime} Uhr</td></tr>
          <tr><td style="padding:8px 0;color:#666">Plätze</td><td style="padding:8px 0">${booking.slotsBooked}</td></tr>
          <tr><td style="padding:8px 0;color:#666">Betrag</td><td style="padding:8px 0"><strong>${price} €</strong></td></tr>
          <tr><td style="padding:8px 0;color:#666">Adresse</td><td style="padding:8px 0">${club.address}, ${club.city}</td></tr>
        </table>
        <p style="margin-top:24px">Bitte zeige deinen Buchungscode beim Club vor.</p>
      </div>
      <div style="background:#f0f0f0;padding:16px;text-align:center;font-size:12px;color:#666">
        Golf Last-Minute | <a href="#">Datenschutz</a> | <a href="#">Impressum</a>
      </div>
    </div>`;
  return sendMail(user.email, `Buchungsbestätigung – ${club.name} am ${teeDate}`, html);
}

async function sendClubBookingNotification(club, booking, offer, user) {
  const teeTime = new Date(offer.teeTime).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const teeDate = new Date(offer.teeTime).toLocaleDateString('de-DE');
  const price = (booking.totalPriceCents / 100).toFixed(2);

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
      <div style="background:#1F4E79;padding:24px;text-align:center">
        <h1 style="color:#fff;margin:0">⛳ Neue Last-Minute-Buchung</h1>
      </div>
      <div style="padding:32px">
        <h2>Neue Buchung für ${club.name}</h2>
        <table style="width:100%;border-collapse:collapse">
          <tr><td style="padding:8px 0;color:#666">Buchungscode</td><td><strong>${booking.confirmationCode}</strong></td></tr>
          <tr><td style="padding:8px 0;color:#666">Datum/Zeit</td><td>${teeDate} um ${teeTime} Uhr</td></tr>
          <tr><td style="padding:8px 0;color:#666">Spieler</td><td>${user.firstName} ${user.lastName}</td></tr>
          <tr><td style="padding:8px 0;color:#666">Kontakt</td><td>${user.email}${user.phone ? ' | ' + user.phone : ''}</td></tr>
          <tr><td style="padding:8px 0;color:#666">Plätze</td><td>${booking.slotsBooked}</td></tr>
          <tr><td style="padding:8px 0;color:#666">Betrag</td><td>${price} €</td></tr>
        </table>
      </div>
    </div>`;
  return sendMail(club.contactEmail, `Neue Buchung: ${user.firstName} ${user.lastName} – ${teeDate} ${teeTime}`, html);
}

async function sendPasswordResetEmail(user, resetToken) {
  const resetUrl = `${config.frontendUrl}/reset-password?token=${resetToken}`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
      <div style="background:#1F4E79;padding:24px;text-align:center">
        <h1 style="color:#fff;margin:0">⛳ Passwort zurücksetzen</h1>
      </div>
      <div style="padding:32px">
        <h2>Passwort zurücksetzen</h2>
        <p>Du hast eine Anfrage zum Zurücksetzen deines Passworts gestellt.</p>
        <p>Klicke auf den folgenden Button (gültig für 1 Stunde):</p>
        <div style="text-align:center;margin:32px 0">
          <a href="${resetUrl}" style="background:#1F4E79;color:#fff;padding:14px 28px;border-radius:6px;text-decoration:none;font-size:16px">
            Passwort zurücksetzen
          </a>
        </div>
        <p style="color:#666;font-size:13px">Falls du keine Anfrage gestellt hast, ignoriere diese E-Mail.</p>
      </div>
    </div>`;
  return sendMail(user.email, 'Passwort zurücksetzen – Golf Last-Minute', html);
}

module.exports = {
  sendMail,
  sendWelcomeEmail,
  sendBookingConfirmationEmail,
  sendClubBookingNotification,
  sendPasswordResetEmail,
};
