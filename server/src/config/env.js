import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const WEAK_JWT_SECRETS = new Set([
  'hiretrack_dev_secret_change_in_production_2026',
  'hiretrack-local-dev-only-jwt-key-do-not-use-in-prod-9f4c2a',
  'secret',
  'jwt_secret',
  'changeme',
  'password',
  '123456',
  'dev_secret',
  'test_secret',
]);

let ephemeralDevSecret = '';

export function validateJwtSecret(secret, nodeEnv = process.env.NODE_ENV || 'development') {
  const normalizedEnv = String(nodeEnv || 'development').trim().toLowerCase();
  const value = typeof secret === 'string' ? secret.trim() : '';

  if (normalizedEnv === 'production') {
    if (!value) {
      throw new Error('JWT_SECRET environment variable is required in production.');
    }
    if (value.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters long in production.');
    }
    if (WEAK_JWT_SECRETS.has(value.toLowerCase()) || new Set(value).size < 8) {
      throw new Error('JWT_SECRET is too weak for production use. Provide a high-entropy secret.');
    }
    return value;
  }

  if (value) {
    return value;
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

export function getJwtSecret() {
  return validateJwtSecret(process.env.JWT_SECRET, process.env.NODE_ENV || 'development');
}

export function validateDatabaseConfig(
  mongodbUri = process.env.MONGODB_URI,
  nodeEnv = process.env.NODE_ENV || 'development'
) {
  const normalizedEnv = String(nodeEnv || 'development').trim().toLowerCase();
  const uri = typeof mongodbUri === 'string' ? mongodbUri.trim() : '';

  if (normalizedEnv === 'production') {
    if (!uri) {
      throw new Error('MONGODB_URI environment variable is required in production.');
    }
    if (!/^mongodb(\+srv)?:\/\/.+/i.test(uri)) {
      throw new Error('MONGODB_URI must be a valid mongodb:// or mongodb+srv:// connection string.');
    }
  }
  return uri;
}

const initialJwtSecret = getJwtSecret();

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  jwtSecret: initialJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '1d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB !== 'false',
  uploadsDir: process.env.UPLOADS_DIR?.trim() || '',
  auditLogRetentionDays: Math.max(0, Number(process.env.AUDIT_LOG_RETENTION_DAYS) || 0),
  emailFrom: process.env.EMAIL_FROM || 'no-reply@hiretrack.local',
  smtpHost: process.env.SMTP_HOST?.trim() || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER?.trim() || '',
  smtpPass: process.env.SMTP_PASS || '',
  emailApiUrl: process.env.EMAIL_API_URL?.trim() || '',
  emailApiKey: process.env.EMAIL_API_KEY || '',
};
