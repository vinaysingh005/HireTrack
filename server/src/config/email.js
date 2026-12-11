import nodemailer from 'nodemailer';
import { env } from './env.js';

let customEmailSender = null;
let customSmtpTransportFactory = null;

export function setEmailSender(senderFn) {
  customEmailSender = typeof senderFn === 'function' ? senderFn : null;
}

export function setSmtpTransportFactory(factoryFn) {
  customSmtpTransportFactory = typeof factoryFn === 'function' ? factoryFn : null;
}

export function resetEmailSender() {
  customEmailSender = null;
  customSmtpTransportFactory = null;
}

export function getEmailConfig(override = {}) {
  return {
    emailFrom: override.emailFrom ?? (process.env.EMAIL_FROM || env.emailFrom),
    emailApiUrl: (override.emailApiUrl ?? (process.env.EMAIL_API_URL ?? env.emailApiUrl) ?? '').trim(),
    emailApiKey: override.emailApiKey ?? (process.env.EMAIL_API_KEY ?? env.emailApiKey) ?? '',
    smtpHost: (override.smtpHost ?? (process.env.SMTP_HOST ?? env.smtpHost) ?? '').trim(),
    smtpPort: Number(override.smtpPort ?? (process.env.SMTP_PORT || env.smtpPort)) || 587,
    smtpSecure:
      override.smtpSecure !== undefined
        ? Boolean(override.smtpSecure)
        : (process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : env.smtpSecure),
    smtpUser: (override.smtpUser ?? (process.env.SMTP_USER ?? env.smtpUser) ?? '').trim(),
    smtpPass: override.smtpPass ?? (process.env.SMTP_PASS ?? env.smtpPass) ?? '',
  };
}

export function isEmailConfigured(override = {}) {
  const cfg = getEmailConfig(override);
  return Boolean(
    (cfg.emailApiKey && cfg.emailApiUrl) ||
      (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass)
  );
}

export async function sendEmail({ to, subject, text, html, configOverride } = {}) {
  if (!to || !subject) {
    throw new Error('Recipient email and subject are required.');
  }

  const cfg = getEmailConfig(configOverride);
  const message = {
    from: cfg.emailFrom,
    to: String(to).trim(),
    subject,
    text,
    html,
  };

  if (customEmailSender) {
    return customEmailSender(message);
  }

  if (cfg.emailApiKey && cfg.emailApiUrl) {
    const res = await fetch(cfg.emailApiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.emailApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      throw new Error(`Email provider responded with status ${res.status}`);
    }
    return { delivered: true, provider: 'api' };
  }

  if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
    try {
      const transportFactory =
        customSmtpTransportFactory || ((opts) => nodemailer.createTransport(opts));
      const transporter = transportFactory({
        host: cfg.smtpHost,
        port: cfg.smtpPort,
        secure: cfg.smtpSecure,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 10000,
        auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
      });
      await transporter.sendMail(message);
      return { delivered: true, provider: 'smtp' };
    } catch (err) {
      throw new Error(`SMTP email delivery unavailable: ${err.message}`);
    }
  }

  // Safe fallback when no email credentials are configured (never logs tokens or secrets)
  if ((process.env.NODE_ENV || env.nodeEnv) !== 'test') {
    console.warn(`[Email] Provider not configured; skipped delivery of "${subject}"`);
  }
  return { delivered: false, provider: 'unconfigured' };
}

export async function sendPasswordResetEmail({ to, name, resetToken, resetUrl }) {
  const safeName = name || 'User';
  const subject = 'HireTrack Password Reset Request';
  const text = [
    `Hi ${safeName},`,
    '',
    'We received a request to reset your HireTrack password.',
    `Use this link within 15 minutes to choose a new password: ${resetUrl}`,
    `Reset token: ${resetToken}`,
    '',
    'If you did not request this, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <p>Hi ${safeName},</p>
    <p>We received a request to reset your HireTrack password.</p>
    <p><a href="${resetUrl}">Reset your password</a> (valid for 15 minutes).</p>
    <p>If you did not request a password reset, you can safely ignore this email.</p>
  `;

  return sendEmail({ to, subject, text, html });
}

export async function sendVerificationEmail({ to, name, verificationToken, verifyUrl }) {
  const safeName = name || 'User';
  const subject = 'Verify Your HireTrack Email Address';
  const text = [
    `Hi ${safeName},`,
    '',
    'Welcome to HireTrack! Verify your email address using the link below within 24 hours:',
    verifyUrl,
    `Verification token: ${verificationToken}`,
  ].join('\n');

  const html = `
    <p>Hi ${safeName},</p>
    <p>Welcome to HireTrack! Click below within 24 hours to verify your email address:</p>
    <p><a href="${verifyUrl}">Verify email address</a></p>
  `;

  return sendEmail({ to, subject, text, html });
}
