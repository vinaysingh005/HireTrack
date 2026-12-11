import crypto from 'crypto';
import express from 'express';
import { env } from '../config/env.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../config/email.js';
import { User } from '../models/User.js';
import { StudentProfile, computeProfileCompletion } from '../models/StudentProfile.js';
import { Company } from '../models/Company.js';
import { PlatformSetting } from '../models/PlatformSetting.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { authLimiter, passwordResetLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  authSettingsSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../middleware/schemas.js';
import { createNotification } from '../utils/notify.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const GENERIC_RESET_MESSAGE =
  'If an account with that email exists, password reset instructions have been sent.';

function isProductionEnv() {
  return (process.env.NODE_ENV || env.nodeEnv) === 'production';
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function createTokenPair(ttlMs = EMAIL_VERIFY_TTL_MS) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return {
    rawToken,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + ttlMs),
  };
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    privacy: user.privacy,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

router.post('/register', authLimiter, validateBody(registerSchema), async (req, res, next) => {
  try {
    const settings = await PlatformSetting.findOne({ key: 'global' });
    if (settings && !settings.allowNewRegistrations) {
      return res.status(403).json({ message: 'New registrations are currently paused by the administrator.' });
    }

    const { name, email, password, role, phone, companyName } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const { rawToken, tokenHash, expiresAt } = createTokenPair(EMAIL_VERIFY_TTL_MS);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role,
      phone: phone.trim(),
      isEmailVerified: false,
      emailVerificationToken: tokenHash,
      emailVerificationExpires: expiresAt,
      lastLoginAt: new Date(),
    });

    if (role === 'student') {
      const profile = new StudentProfile({ user: user._id });
      profile.completionPercentage = computeProfileCompletion(profile, user);
      await profile.save();
    } else if (role === 'recruiter') {
      await Company.create({
        recruiter: user._id,
        name: companyName.trim() || `${user.name}'s Company`,
        verificationStatus: 'pending',
      });
    }

    await createNotification({
      recipient: user._id,
      type: 'registration_confirmation',
      title: 'Welcome to HireTrack!',
      message: `Your ${role} account is ready. Please verify your email address to unlock full trust badges.`,
      link: role === 'student' ? '/student/settings' : '/recruiter/company',
    });

    await recordAudit({
      actor: user,
      action: 'USER_REGISTERED',
      targetType: 'User',
      targetId: user._id,
      details: `Registered as ${role}`,
      req,
    });

    const verifyUrl = `${env.clientUrl.split(',')[0].trim()}/verify-email?token=${encodeURIComponent(rawToken)}`;
    try {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        verificationToken: rawToken,
        verifyUrl,
      });
    } catch (emailErr) {
      console.error('[Email] Verification email dispatch failed:', emailErr.message);
    }

    const token = signToken(user);
    const payload = {
      token,
      user: sanitizeUser(user),
    };
    if (!isProductionEnv()) {
      payload.demoVerificationToken = rawToken;
    }
    res.status(201).json(payload);
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (user.status === 'blocked') {
      return res.status(403).json({ message: 'Your account is blocked. Contact platform support.' });
    }

    const ok = await user.comparePassword(password);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    await recordAudit({
      actor: user,
      action: 'USER_LOGIN',
      targetType: 'User',
      targetId: user._id,
      details: 'Successful sign-in',
      req,
    });

    const token = signToken(user);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

/**
 * Logout revokes ALL active JWT sessions for the authenticated user across all
 * devices/browsers by incrementing User.tokenVersion (stateless logout-all semantics).
 */
router.post('/logout', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists.' });
    }

    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await recordAudit({
      actor: user,
      action: 'USER_LOGOUT_ALL',
      targetType: 'User',
      targetId: user._id,
      details: 'Logged out and invalidated all active JWT sessions via tokenVersion',
      req,
    });

    res.json({
      message: 'Logged out from all active sessions.',
      scope: 'all_sessions',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/verify-email', authLimiter, validateBody(verifyEmailSchema), async (req, res, next) => {
  try {
    const rawToken = req.body.token;

    const tokenHash = hashToken(rawToken);
    const user = await User.findOne({
      emailVerificationToken: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    }).select('+emailVerificationToken +emailVerificationExpires');

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired verification token.' });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    await createNotification({
      recipient: user._id,
      type: 'email_verification',
      title: 'Email Verified',
      message: 'Your email address has been verified successfully.',
    });

    await recordAudit({
      actor: user,
      action: 'EMAIL_VERIFIED',
      targetType: 'User',
      targetId: user._id,
      details: 'Email verified with valid token',
      req,
    });

    res.json({ message: 'Email verified successfully.', user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/resend-verification', authenticate, authLimiter, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+emailVerificationToken +emailVerificationExpires');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (user.isEmailVerified) {
      return res.status(400).json({ message: 'Email is already verified.' });
    }

    const { rawToken, tokenHash, expiresAt } = createTokenPair(EMAIL_VERIFY_TTL_MS);
    user.emailVerificationToken = tokenHash;
    user.emailVerificationExpires = expiresAt;
    await user.save();

    const verifyUrl = `${env.clientUrl.split(',')[0].trim()}/verify-email?token=${encodeURIComponent(rawToken)}`;
    try {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        verificationToken: rawToken,
        verifyUrl,
      });
    } catch (emailErr) {
      console.error('[Email] Resend verification failed:', emailErr.message);
    }

    const payload = {
      message: 'Verification instructions have been sent.',
    };
    if (!isProductionEnv()) {
      payload.demoVerificationToken = rawToken;
    }
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', passwordResetLimiter, validateBody(forgotPasswordSchema), async (req, res, next) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email }).select('+resetPasswordToken +resetPasswordExpires');
    if (user && user.status !== 'blocked') {
      const { rawToken, tokenHash, expiresAt } = createTokenPair(PASSWORD_RESET_TTL_MS);
      user.resetPasswordToken = tokenHash;
      user.resetPasswordExpires = expiresAt;
      await user.save();

      const primaryClientUrl = String(env.clientUrl || 'http://localhost:5173').split(',')[0].trim();
      const resetUrl = `${primaryClientUrl}/forgot-password?token=${encodeURIComponent(rawToken)}`;
      try {
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          resetToken: rawToken,
          resetUrl,
        });
      } catch (emailErr) {
        console.error('[Email] Password reset email dispatch failed:', emailErr.message);
      }

      await recordAudit({
        actor: user,
        action: 'PASSWORD_RESET_REQUESTED',
        targetType: 'User',
        targetId: user._id,
        details: 'Password reset token generated and queued for delivery',
        req,
      });
    }

    res.json({ message: GENERIC_RESET_MESSAGE });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', passwordResetLimiter, validateBody(resetPasswordSchema), async (req, res, next) => {
  try {
    const { token: rawToken, newPassword } = req.body;

    const tokenHash = hashToken(rawToken);
    const user = await User.findOne({
      resetPasswordToken: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpires +password');

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token.' });
    }
    if (user.status === 'blocked') {
      return res.status(403).json({ message: 'Your account is blocked. Contact platform support.' });
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await recordAudit({
      actor: user,
      action: 'PASSWORD_RESET',
      targetType: 'User',
      targetId: user._id,
      details: 'Password reset completed and active sessions invalidated',
      req,
    });

    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    let extra = {};
    if (req.user.role === 'student') {
      extra.profile = await StudentProfile.findOne({ user: req.user._id });
    } else if (req.user.role === 'recruiter') {
      extra.company = await Company.findOne({ recruiter: req.user._id });
    }
    res.json({ user: sanitizeUser(req.user), ...extra });
  } catch (err) {
    next(err);
  }
});

router.patch('/settings', authenticate, validateBody(authSettingsSchema), async (req, res, next) => {
  try {
    const { name, phone, privacy, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (name !== undefined) user.name = String(name).trim() || user.name;
    if (phone !== undefined) user.phone = String(phone).trim();
    if (privacy && typeof privacy === 'object') {
      user.privacy = { ...user.privacy.toObject(), ...privacy };
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password.' });
      }
      const match = await user.comparePassword(currentPassword);
      if (!match) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters.' });
      }
      user.password = newPassword;
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }

    await user.save();
    if (user.role === 'student') {
      const profile = await StudentProfile.findOne({ user: user._id });
      if (profile) {
        profile.completionPercentage = computeProfileCompletion(profile, user);
        await profile.save();
      }
    }

    const response = { message: 'Account settings updated.', user: sanitizeUser(user) };
    if (newPassword) {
      response.token = signToken(user);
    }
    res.json(response);
  } catch (err) {
    next(err);
  }
});

export default router;
