import crypto from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_ROOT = env.uploadsDir
  ? path.resolve(env.uploadsDir)
  : path.resolve(__dirname, '../../uploads');
export const RESUMES_DIR = path.join(UPLOADS_ROOT, 'resumes');
export const LOGOS_DIR = path.join(UPLOADS_ROOT, 'logos');
export const AVATARS_DIR = path.join(UPLOADS_ROOT, 'avatars');

for (const dir of [UPLOADS_ROOT, RESUMES_DIR, LOGOS_DIR, AVATARS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const RESUME_RULES = {
  '.pdf': { mimes: new Set(['application/pdf']) },
  '.doc': { mimes: new Set(['application/msword']) },
  '.docx': {
    mimes: new Set(['application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  },
};

const IMAGE_RULES = {
  '.png': { mimes: new Set(['image/png']) },
  '.jpg': { mimes: new Set(['image/jpeg']) },
  '.jpeg': { mimes: new Set(['image/jpeg']) },
  '.webp': { mimes: new Set(['image/webp']) },
};

export function sanitizeFilename(name = '', fallback = 'file') {
  const base = path.basename(String(name || '').replace(/\\/g, '/'));
  const cleaned = base
    .replace(/[\r\n\x00-\x1f\x7f"';]/g, '')
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._ -]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallback;
  }
  return cleaned;
}

export function sanitizeDownloadFilename(name = '', fallback = 'download') {
  return sanitizeFilename(name, fallback);
}

export function resolveSafeStoragePath(storagePath, allowedDir) {
  const resolvedBase = path.resolve(allowedDir);
  const resolvedTarget = path.resolve(String(storagePath || ''));
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    const err = new Error('Forbidden file path.');
    err.statusCode = 403;
    throw err;
  }
  return resolvedTarget;
}

function hasMagicPrefix(buf, bytes) {
  if (!Buffer.isBuffer(buf) || buf.length < bytes.length) return false;
  for (let i = 0; i < bytes.length; i += 1) {
    if (buf[i] !== bytes[i]) return false;
  }
  return true;
}

export function verifyResumeMagicBytes(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;

  if (ext === '.pdf') {
    return hasMagicPrefix(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d]);
  }
  if (ext === '.doc') {
    return hasMagicPrefix(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  }
  if (ext === '.docx') {
    const isZip =
      hasMagicPrefix(buffer, [0x50, 0x4b, 0x03, 0x04]) ||
      hasMagicPrefix(buffer, [0x50, 0x4b, 0x05, 0x06]) ||
      hasMagicPrefix(buffer, [0x50, 0x4b, 0x07, 0x08]);
    if (!isZip) return false;
    const latin = buffer.toString('latin1');
    return latin.includes('[Content_Types].xml') || latin.includes('word/');
  }
  return false;
}

export function verifyImageMagicBytes(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;

  if (ext === '.png') {
    return hasMagicPrefix(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return hasMagicPrefix(buffer, [0xff, 0xd8, 0xff]);
  }
  if (ext === '.webp') {
    return (
      hasMagicPrefix(buffer, [0x52, 0x49, 0x46, 0x46]) &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function createValidatedUploader({ targetDir, maxBytes, rules, magicValidator, errorMessage }) {
  const uploader = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
    fileFilter: (_req, file, cb) => {
      const safeOriginal = sanitizeFilename(file.originalname, 'upload');
      const ext = path.extname(safeOriginal).toLowerCase();
      const rule = rules[ext];
      if (!rule || !rule.mimes.has(file.mimetype)) {
        return cb(new Error(errorMessage));
      }
      cb(null, true);
    },
  });

  return {
    single(fieldName) {
      const mw = uploader.single(fieldName);
      return (req, res, next) => {
        mw(req, res, async (err) => {
          if (err) return next(err);
          if (!req.file) return next();

          try {
            const safeOriginal = sanitizeFilename(req.file.originalname, 'upload');
            const ext = path.extname(safeOriginal).toLowerCase();
            if (!magicValidator(req.file.buffer, ext)) {
              const sigErr = new Error('File content does not match its declared file type.');
              sigErr.statusCode = 400;
              return next(sigErr);
            }

            const storedFilename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
            const storedPath = resolveSafeStoragePath(path.join(targetDir, storedFilename), targetDir);
            await fsp.writeFile(storedPath, req.file.buffer);

            req.file.originalname = safeOriginal;
            req.file.filename = storedFilename;
            req.file.path = storedPath;
            delete req.file.buffer;
            next();
          } catch (writeErr) {
            next(writeErr);
          }
        });
      };
    },
  };
}

export const uploadResumeMiddleware = createValidatedUploader({
  targetDir: RESUMES_DIR,
  maxBytes: MAX_RESUME_BYTES,
  rules: RESUME_RULES,
  magicValidator: verifyResumeMagicBytes,
  errorMessage: 'Invalid resume format. Only PDF, DOC, or DOCX files up to 5MB are allowed.',
});

export const uploadImageMiddleware = (kind = 'logos') =>
  createValidatedUploader({
    targetDir: kind === 'avatars' ? AVATARS_DIR : LOGOS_DIR,
    maxBytes: MAX_IMAGE_BYTES,
    rules: IMAGE_RULES,
    magicValidator: verifyImageMagicBytes,
    errorMessage: 'Invalid image file. Only PNG, JPG, JPEG, or WEBP images up to 2MB are allowed (SVG is not permitted).',
  });
