import mongoose from 'mongoose';
import { isDeployed } from './runtime.js';

let mongod;
let pending;

async function openDatabase() {
  const configuredUri = process.env.MONGODB_URI;
  if (isDeployed() && !configuredUri) {
    throw new Error('MONGODB_URI is required for deployments');
  }

  try {
    await mongoose.connect(configuredUri || 'mongodb://127.0.0.1:27017/ai-career-copilot', {
      serverSelectionTimeoutMS: isDeployed() ? 5000 : 2000,
    });
  } catch (error) {
    if (isDeployed()) throw error;
    console.warn('Development MongoDB unavailable. Starting a temporary database.');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    mongod ??= await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }

  if (!isDeployed()) {
    const User = (await import('../models/User.js')).default;
    if (!(await User.exists({}))) {
      const { seed } = await import('../utils/seed.js');
      await seed();
    }
  }
  return mongoose.connection;
}

export async function connectDB() {
  if (pending) return pending;
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  pending = openDatabase().finally(() => { pending = undefined; });
  return pending;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
    mongod = undefined;
  }
}
