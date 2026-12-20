import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import session from 'express-session';
import passport from 'passport';

import { connectDB } from './config/database.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { configurePassport } from './config/passport.js';
import { getClientUrl } from './utils/urls.js';

// Route imports
import authRoutes, { googleCallbackHandlers } from './routes/auth.routes.js';
import profileRoutes from './routes/profile.routes.js';
import skillRoutes from './routes/skill.routes.js';
import resumeRoutes from './routes/resume.routes.js';
import careerRoutes from './routes/career.routes.js';
import roadmapRoutes from './routes/roadmap.routes.js';
import jobRoutes from './routes/job.routes.js';
import interviewRoutes from './routes/interview.routes.js';
import mentorRoutes from './routes/mentor.routes.js';
import plannerRoutes from './routes/planner.routes.js';
import progressRoutes from './routes/progress.routes.js';

const app = express();

// Behind Vercel / reverse proxies (needed for secure cookies & rate limiting)
app.set('trust proxy', 1);

// ─── Security ───
app.use(helmet());

const allowedOrigins = new Set(
  [
    getClientUrl(),
    process.env.CLIENT_URL,
    'http://localhost:5180',
    'http://localhost:5173',
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  ]
    .filter(Boolean)
    .map((origin) => origin.replace(/\/+$/, ''))
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server requests (no Origin header)
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (
        allowedOrigins.has(normalized) ||
        /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized) ||
        /^http:\/\/localhost:\d+$/.test(normalized)
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

// ─── Rate Limiting ───
// Generous limit in development for SPA navigation + AI calls; stricter in prod.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 600 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// ─── Body Parsing ───
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ─── Logging ───
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// ─── Health Check (before DB gate so deployment issues are easy to diagnose) ───
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    databaseConfigured: Boolean(process.env.MONGODB_URI || !process.env.VERCEL),
    googleConfigured: Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ),
  });
});

// ─── Serverless DB connection gate ───
// On Vercel, each cold start must establish (or reuse) the MongoDB connection
// before hitting any route.
if (process.env.VERCEL) {
  app.use(async (_req, res, next) => {
    try {
      await connectDB();
      next();
    } catch (err) {
      console.error('Database connection failed:', err.message);
      res.status(503).json({
        error: 'Database unavailable',
        message:
          'Set MONGODB_URI in your Vercel project environment variables (e.g. a MongoDB Atlas connection string) and redeploy.',
      });
    }
  });
}

// ─── Session & Passport (for Google OAuth) ───
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'ai-career-copilot-session-secret',
    resave: false,
    saveUninitialized: false,
    proxy: true,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000, // 15 minutes
    },
  })
);
app.use(passport.initialize());
app.use(passport.session());

// Configure Passport strategies before routes
configurePassport();

// ─── API Routes ───
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/career', careerRoutes);
app.use('/api/roadmap', roadmapRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/interview', interviewRoutes);
app.use('/api/mentor', mentorRoutes);
app.use('/api/planner', plannerRoutes);
app.use('/api/progress', progressRoutes);

// Google redirects to <CLIENT_URL>/auth/google/callback. Locally Vite proxies
// this to the backend; on Vercel it is rewritten to the serverless function.
// Handle the path directly so both setups work identically.
app.get('/auth/google/callback', ...googleCallbackHandlers);

// ─── Error Handling ───
app.use(notFound);
app.use(errorHandler);

export default app;
