import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { seedDatabaseIfEmpty } from './utils/seedData.js';
import { createApp } from './app.js';

let httpServer = null;
let shuttingDown = false;

export async function gracefulShutdown(signal = 'SIGTERM') {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[Shutdown] Received ${signal}. Closing HTTP server and MongoDB connection...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[Shutdown] Forced exit after timeout.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
    await disconnectDB();
    clearTimeout(forceExitTimer);
    console.log('[Shutdown] Clean shutdown complete.');
  } catch (err) {
    console.error('[Shutdown Error]', err.message);
    process.exit(1);
  }
}

async function bootstrap() {
  await connectDB();
  if (env.nodeEnv !== 'production') {
    const seedResult = await seedDatabaseIfEmpty();
    if (seedResult.seeded) {
      console.log('[Seed]', seedResult.message);
    }
  }

  const app = createApp();
  httpServer = app.listen(env.port, () => {
    console.log(`[HireTrack API] Running at http://localhost:${env.port}`);
  });

  process.on('SIGINT', async () => {
    await gracefulShutdown('SIGINT');
    process.exit(0);
  });
  process.on('SIGTERM', async () => {
    await gracefulShutdown('SIGTERM');
    process.exit(0);
  });
}

bootstrap().catch((err) => {
  console.error('[Fatal Startup Error]', err.message);
  process.exit(1);
});
