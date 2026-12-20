import mongoose from 'mongoose';
import { seed } from '../utils/seed.js';

let mongod = null;

const isVercel = Boolean(process.env.VERCEL);

/**
 * Connect to MongoDB.
 *
 * - On Vercel (serverless), MONGODB_URI must be configured (e.g. MongoDB Atlas).
 *   The connection promise is cached across invocations on the same instance.
 * - Locally, falls back to an embedded in-memory MongoDB when the configured
 *   instance is unreachable so development works out of the box.
 */
export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  // Reuse an in-flight/complete connection attempt on warm serverless instances.
  if (globalThis.__accDbPromise) {
    return globalThis.__accDbPromise;
  }

  const attempt = (async () => {
    const configuredUri = process.env.MONGODB_URI;

    if (isVercel && !configuredUri) {
      throw new Error(
        'MONGODB_URI is not configured. Add a MongoDB Atlas connection string in your Vercel project environment variables.'
      );
    }

    const uri = configuredUri || 'mongodb://127.0.0.1:27017/ai-career-copilot';

    try {
      // Attempt connecting to configured MongoDB with a short timeout
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: isVercel ? 10000 : 2000,
      });
      console.log(`✅ MongoDB connected: ${conn.connection.host}`);

      // Auto-seed if empty
      const User = (await import('../models/User.js')).default;
      const userCount = await User.countDocuments();
      if (userCount === 0) {
        console.log('📦 Database is empty. Seeding initial data...');
        await seed(false);
      }
      return conn;
    } catch (err) {
      if (isVercel) {
        // Never fall back to an in-memory database in production: data would
        // be lost and every cold start would start from scratch.
        throw new Error(`Could not connect to MongoDB: ${err.message}`);
      }

      console.warn(`⚠️ Could not connect to local MongoDB (${err.message})`);
      console.log('🔄 Starting embedded In-Memory MongoDB server...');

      try {
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        mongod = await MongoMemoryServer.create();
        const memUri = mongod.getUri();

        const conn = await mongoose.connect(memUri);
        console.log(`✅ Embedded In-Memory MongoDB connected at ${memUri}`);

        // Seed initial data into memory database
        await seed(false);
        return conn;
      } catch (memErr) {
        console.error(`❌ Failed to start In-Memory MongoDB: ${memErr.message}`);
        throw memErr;
      }
    }
  })();

  globalThis.__accDbPromise = attempt.catch((err) => {
    // Allow a later request to retry if the connection failed.
    globalThis.__accDbPromise = null;
    throw err;
  });

  return globalThis.__accDbPromise;
};

export const disconnectDB = async () => {
  try {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
    globalThis.__accDbPromise = null;
  } catch (err) {
    console.error('Error disconnecting database:', err);
  }
};

process.on('SIGINT', async () => {
  await disconnectDB();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await disconnectDB();
  process.exit(0);
});
