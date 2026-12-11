import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { optionalAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { rejectNoSqlOperators } from './middleware/validate.js';
import { UPLOADS_ROOT } from './middleware/upload.js';
import { PlatformSetting } from './models/PlatformSetting.js';

import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import studentRoutes from './routes/student.js';
import recruiterRoutes from './routes/recruiter.js';
import adminRoutes from './routes/admin.js';
import aiRoutes from './routes/ai.js';
import notificationRoutes from './routes/notifications.js';
import reportRoutes from './routes/reports.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp({ serveClient = env.nodeEnv === 'production' } = {}) {
  const app = express();

  if (env.nodeEnv === 'production') {
    app.set('trust proxy', 1);
  }

  const allowedOrigins = String(env.clientUrl || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (env.nodeEnv === 'development' || !origin || allowedOrigins.includes(origin)) {
          return cb(null, true);
        }
        return cb(new Error('CORS origin not allowed'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(rejectNoSqlOperators);

  const staticUploadOptions = {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
    },
  };

  app.use('/uploads/logos', express.static(path.join(UPLOADS_ROOT, 'logos'), staticUploadOptions));
  app.use('/uploads/avatars', express.static(path.join(UPLOADS_ROOT, 'avatars'), staticUploadOptions));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'hiretrack-api', timestamp: new Date().toISOString() });
  });

  app.use('/api', apiLimiter);
  app.use('/api', async (req, res, next) => {
    try {
      const openPaths = new Set(['/health', '/public/home', '/auth/login', '/auth/logout', '/auth/me']);
      if (openPaths.has(req.path) || req.path.startsWith('/admin')) {
        return next();
      }
      const settings = await PlatformSetting.findOne({ key: 'global' }).select('maintenanceMode').lean();
      if (!settings?.maintenanceMode) {
        return next();
      }
      return optionalAuth(req, res, () => {
        if (req.user?.role === 'admin') return next();
        return res.status(503).json({
          message: 'HireTrack is temporarily under scheduled maintenance. Please try again shortly.',
          maintenanceMode: true,
        });
      });
    } catch (err) {
      return next(err);
    }
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/student', studentRoutes);
  app.use('/api/recruiter', recruiterRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/reports', reportRoutes);

  if (serveClient) {
    const clientDist = path.resolve(__dirname, '../../client/dist');
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
