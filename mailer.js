const crypto = require('crypto');

/**
 * Email dispatcher for Cadence (verification & password reset).
 * Priority:
 *  1. Resend HTTPS API (RESEND_API_KEY) — works on Render Free Tier (port 443, never blocked)
 *  2. Brevo HTTPS API (BREVO_API_KEY)   — works on Render Free Tier (port 443, never blocked)
 *  3. SMTP via nodemailer (SMTP_HOST)   — works locally & on paid hosts with outbound SMTP
 *  4. Local dev console preview fallback
 */

function isResendConfigured() {
  return Boolean((process.env.RESEND_API_KEY || '').trim());
}

function isBrevoConfigured() {
  return Boolean((process.env.BREVO_API_KEY || '').trim());
}

function isSmtpConfigured() {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!host) return false;
  if (user === 'your.email@gmail.com' || pass === 'your-16-char-app-password') return false;
  return Boolean(user && pass);
}

function createSmtpTransporter() {
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST.trim(),
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 8000,
    auth: user ? { user, pass } : undefined,
  });
}

async function verifySmtpConnection() {
  if (!isSmtpConfigured()) {
    console.error('[Cadence Mailer] SMTP is not configured yet. Update SMTP_USER and SMTP_PASS in .env first.');
    throw new Error('SMTP not configured');
  }
  const transporter = createSmtpTransporter();
  await transporter.verify();
  console.log(`[Cadence Mailer] SMTP connection verified (${process.env.SMTP_HOST}:${process.env.SMTP_PORT} as ${process.env.SMTP_USER}).`);
  return true;
}

async function sendViaResend({ toEmail, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY.trim();
  const fromAddress = (process.env.EMAIL_FROM || process.env.SMTP_FROM || 'Cadence <onboarding@resend.dev>').replace(/^"|"$/g, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [toEmail],
        subject,
        text,
        html,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Resend HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }
    return { mode: 'resend', sent: true };
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaBrevo({ toEmail, subject, text, html }) {
  const apiKey = process.env.BREVO_API_KEY.trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER || '').trim();
  const senderName = (process.env.BREVO_SENDER_NAME || 'Cadence').trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: toEmail }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Brevo HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }
    return { mode: 'brevo', sent: true };
  } finally {
    clearTimeout(timer);
  }
}

async function dispatchEmail({ toEmail, recipientLabel, subject, text, html, previewTag, previewUrl, previewExpiry }) {
  if (toEmail && isResendConfigured()) {
    try {
      return await sendViaResend({ toEmail, subject, text, html });
    } catch (err) {
      console.error('[Cadence Mailer] Resend API failed:', err.message);
    }
  }

  if (toEmail && isBrevoConfigured()) {
    try {
      return await sendViaBrevo({ toEmail, subject, text, html });
    } catch (err) {
      console.error('[Cadence Mailer] Brevo API failed:', err.message);
    }
  }

  if (toEmail && isSmtpConfigured()) {
    try {
      const transporter = createSmtpTransporter();
      const smtpUser = process.env.SMTP_USER.trim();
      const fromAddress =
        process.env.SMTP_FROM && !process.env.SMTP_FROM.includes('your.email@gmail.com')
          ? process.env.SMTP_FROM
          : `Cadence <${smtpUser}>`;

      await transporter.sendMail({
        from: fromAddress,
        replyTo: smtpUser,
        to: toEmail,
        subject,
        text,
        html,
        headers: {
          'X-Entity-Ref-ID': crypto.randomUUID(),
          'Auto-Submitted': 'auto-generated',
        },
      });

      return { mode: 'smtp', sent: true };
    } catch (err) {
      console.error('[Cadence Mailer] SMTP send failed, falling back to console log:', err.message);
    }
  }

  console.log('\n============================================================');
  console.log(`[Cadence ${previewTag} — Console Preview]`);
  console.log(`To:      ${recipientLabel}`);
  console.log(`Subject: ${subject}`);
  console.log(`Link:    ${previewUrl}`);
  console.log(`Expires: ${previewExpiry}`);
  console.log('============================================================\n');

  return { mode: 'dev_preview', sent: false };
}

async function sendPasswordResetEmail({ toEmail, username, displayName, resetUrl }) {
  const recipient = toEmail || `${username} (no email set)`;
  const subject = 'Reset your Cadence password';
  const greeting = displayName || username || 'there';

  const text = [
    `Hi ${greeting},`,
    '',
    'We received a request to reset your Cadence password.',
    'Open the link below within 30 minutes to set a new password:',
    '',
    resetUrl,
    '',
    "If you didn't request this, you can safely ignore this message.",
    '',
    '— Cadence',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f6f5f1;font-family:Inter,'Segoe UI',Arial,sans-serif;color:#1c1b18;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#ffffff;border:1px solid #e5e2d9;border-radius:16px;">
    <tr>
      <td style="padding:28px 28px 24px;">
        <h2 style="margin:0 0 12px;font-family:Georgia,serif;font-size:22px;color:#0f766e;">Cadence</h2>
        <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1c1b18;">Hi ${escapeHtml(greeting)},</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#4a4740;">We received a request to reset the password for your Cadence account. Use the button below within 30 minutes to choose a new password:</p>
        <p style="margin:0 0 22px;">
          <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:12px 22px;background-color:#0f766e;color:#ffffff;text-decoration:none;border-radius:999px;font-weight:600;font-size:14px;">Reset Password</a>
        </p>
        <p style="margin:0 0 6px;font-size:13px;color:#656158;">If the button does not work, copy and paste this link into your browser:</p>
        <p style="margin:0 0 20px;font-size:12px;color:#0f766e;word-break:break-all;">${escapeHtml(resetUrl)}</p>
        <hr style="border:none;border-top:1px solid #e5e2d9;margin:0 0 16px;" />
        <p style="margin:0;font-size:12px;line-height:1.5;color:#8e897e;">If you did not request a password reset, you can safely ignore this email — your password will remain unchanged.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return dispatchEmail({
    toEmail,
    recipientLabel: recipient,
    subject,
    text,
    html,
    previewTag: 'Password Reset',
    previewUrl: resetUrl,
    previewExpiry: '30 minutes',
  });
}

async function sendVerificationEmail({ toEmail, username, displayName, verifyUrl }) {
  const recipient = toEmail || `${username} (no email set)`;
  const subject = 'Verify your Cadence email address';
  const greeting = displayName || username || 'there';

  const text = [
    `Hi ${greeting},`,
    '',
    'Welcome to Cadence! Please verify your email address to activate your account:',
    '',
    verifyUrl,
    '',
    'This link expires in 24 hours.',
    "If you didn't create a Cadence account, you can safely ignore this email.",
    '',
    '— Cadence',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f6f5f1;font-family:Inter,'Segoe UI',Arial,sans-serif;color:#1c1b18;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#ffffff;border:1px solid #e5e2d9;border-radius:16px;">
    <tr>
      <td style="padding:28px 28px 24px;">
        <h2 style="margin:0 0 12px;font-family:Georgia,serif;font-size:22px;color:#0f766e;">Cadence</h2>
        <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1c1b18;">Hi ${escapeHtml(greeting)},</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#4a4740;">Welcome to Cadence! Confirm your email address below within 24 hours to activate your account and start tracking your daily habits:</p>
        <p style="margin:0 0 22px;">
          <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;padding:12px 22px;background-color:#0f766e;color:#ffffff;text-decoration:none;border-radius:999px;font-weight:600;font-size:14px;">Verify Email Address</a>
        </p>
        <p style="margin:0 0 6px;font-size:13px;color:#656158;">If the button does not work, copy and paste this link into your browser:</p>
        <p style="margin:0 0 20px;font-size:12px;color:#0f766e;word-break:break-all;">${escapeHtml(verifyUrl)}</p>
        <hr style="border:none;border-top:1px solid #e5e2d9;margin:0 0 16px;" />
        <p style="margin:0;font-size:12px;line-height:1.5;color:#8e897e;">If you did not create a Cadence account, you can safely ignore this email.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return dispatchEmail({
    toEmail,
    recipientLabel: recipient,
    subject,
    text,
    html,
    previewTag: 'Email Verification',
    previewUrl: verifyUrl,
    previewExpiry: '24 hours',
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = {
  isSmtpConfigured,
  verifySmtpConnection,
  sendPasswordResetEmail,
  sendVerificationEmail,
};
