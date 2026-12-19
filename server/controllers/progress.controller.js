import asyncHandler from '../utils/asyncHandler.js';
import {
  adjustXP,
  touchStreak,
  syncGamification,
  getWeeklyActivity,
} from '../utils/gamification.js';

/**
 * GET /api/progress
 */
export const getProgress = asyncHandler(async (req, res) => {
  const { progress, catalog } = await syncGamification(req.user._id);
  const weeklyActivity = await getWeeklyActivity(req.user._id);
  res.json({ success: true, progress, badgeCatalog: catalog, weeklyActivity });
});

/**
 * POST /api/progress/xp
 */
export const addXP = asyncHandler(async (req, res) => {
  const raw = Number(req.body?.amount);
  const amount = Number.isFinite(raw) ? Math.max(-1000, Math.min(1000, Math.round(raw))) : 10;
  const progress = await adjustXP(req.user._id, amount || 10);
  res.json({ success: true, progress });
});

/**
 * POST /api/progress/streak
 */
export const updateStreak = asyncHandler(async (req, res) => {
  const progress = await touchStreak(req.user._id);
  res.json({ success: true, progress });
});

/**
 * GET /api/progress/badges
 */
export const getBadges = asyncHandler(async (req, res) => {
  const { progress, catalog } = await syncGamification(req.user._id);
  res.json({
    success: true,
    badges: catalog,
    earnedBadges: progress.badges || [],
    achievements: progress.achievements || [],
  });
});
