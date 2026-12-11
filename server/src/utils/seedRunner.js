import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabaseIfEmpty } from './seedData.js';

async function run() {
  await connectDB();
  const res = await seedDatabaseIfEmpty();
  console.log('[Seed]', res.message);
  await disconnectDB();
}

run().catch((err) => {
  console.error('[Seed Error]', err);
  process.exit(1);
});
