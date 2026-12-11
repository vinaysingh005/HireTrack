import mongoose from 'mongoose';
import { env, validateDatabaseConfig } from './env.js';

let memoryServer = null;
let listenersRegistered = false;

export function redactMongoUri(uri = '') {
  return String(uri).replace(/(mongodb(?:\+srv)?:\/\/)([^:@/]+)(?::([^@/]*))?@/i, '$1***:***@');
}

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('error', (err) => {
    console.error('[DB] MongoDB connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[DB] MongoDB disconnected');
    }
  });
}

export async function connectDB({ forceMemory = false, uriOverride = '' } = {}) {
  const runtimeEnv = (process.env.NODE_ENV || env.nodeEnv || 'development').toLowerCase();
  const isProd = runtimeEnv === 'production';

  if (isProd && forceMemory) {
    throw new Error('In-memory MongoDB fallback is forbidden in production.');
  }

  if (mongoose.connection.readyState === 1) {
    return { mode: memoryServer ? 'memory' : 'external', uri: mongoose.connection.host };
  }

  registerConnectionListeners();

  const configuredUri = uriOverride || validateDatabaseConfig(process.env.MONGODB_URI || env.mongodbUri, runtimeEnv);

  if (!forceMemory && configuredUri) {
    await mongoose.connect(configuredUri, {
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 20,
    });
    console.log(`[DB] Connected to external MongoDB (${redactMongoUri(configuredUri)})`);
    return { mode: 'external', uri: redactMongoUri(configuredUri) };
  }

  if (isProd) {
    throw new Error('MONGODB_URI environment variable is required in production.');
  }

  if (!forceMemory) {
    try {
      await mongoose.connect('mongodb://127.0.0.1:27017/hiretrack', {
        serverSelectionTimeoutMS: 2000,
        maxPoolSize: 20,
      });
      console.log('[DB] Connected to local MongoDB at 127.0.0.1:27017');
      return { mode: 'local', uri: 'mongodb://127.0.0.1:27017/hiretrack' };
    } catch {
      if (!env.useInMemoryDb) {
        throw new Error('Could not connect to MongoDB and USE_IN_MEMORY_DB=false');
      }
    }
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create({
    instance: { dbName: 'hiretrack' },
  });
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri, { maxPoolSize: 10 });
  console.log(`[DB] Connected to MongoMemoryServer (${memUri})`);
  return { mode: 'memory', uri: memUri };
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
