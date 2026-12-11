import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cacheDir = path.resolve(__dirname, '../server/node_modules/.cache/mongodb-memory-server');
if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(cacheDir)) {
  const cachedBin = fs.readdirSync(cacheDir).find((f) => f.startsWith('mongod-') && f.endsWith('.exe'));
  if (cachedBin) {
    process.env.MONGOMS_SYSTEM_BINARY = path.join(cacheDir, cachedBin);
  }
}

const { connectDB, disconnectDB } = await import('../server/src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../server/src/utils/seedData.js');
const { createApp } = await import('../server/src/app.js');

export async function startE2eServer(port = Number(process.env.E2E_PORT || 5055)) {
  await connectDB({ forceMemory: true });
  await seedDatabaseIfEmpty();

  const app = createApp({ serveClient: true });
  const server = await new Promise((resolve) => {
    const s = app.listen(port, '127.0.0.1', () => resolve(s));
  });

  return {
    port,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      await disconnectDB();
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const handle = await startE2eServer();
  console.log(`[E2E Server] Listening on http://127.0.0.1:${handle.port}`);
  const shutdown = async () => {
    await handle.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
