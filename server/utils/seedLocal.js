import 'dotenv/config';
import mongoose from 'mongoose';
import { isDeployed } from '../config/runtime.js';
import { seed } from './seed.js';

if (isDeployed()) throw new Error('Demo seeding is available only in local development');
try {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai-career-copilot', {
    serverSelectionTimeoutMS: 5000,
  });
  await seed();
} finally {
  await mongoose.disconnect();
}
