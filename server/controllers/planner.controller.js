import DailyTask from '../models/DailyTask.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateDailyPlan } from '../services/plannerService.js';
import { adjustXP, touchStreak } from '../utils/gamification.js';

function todayStart() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function defaultHoursFor(user) {
  const raw = String(user?.onboardingData?.studyHours || '');
  const match = raw.match(/\d+/);
  const hours = match ? Number(match[0]) : 2;
  return Math.max(1, Math.min(6, hours || 2));
}

/**
 * GET /api/planner/today
 */
export const getTodayPlan = asyncHandler(async (req, res) => {
  const today = todayStart();

  let plan = await DailyTask.findOne({
    user: req.user._id,
    date: today,
  });

  if (!plan) {
    // New accounts start with an empty planner until onboarding is complete.
    if (!req.user.onboardingCompleted) {
      return res.json({ success: true, plan: null });
    }

    const hours = defaultHoursFor(req.user);
    const tasks = await generateDailyPlan(hours, req.user);
    plan = await DailyTask.create({
      user: req.user._id,
      date: today,
      availableHours: hours,
      tasks,
    });
  }

  res.json({ success: true, plan });
});

/**
 * POST /api/planner/generate
 */
export const generatePlan = asyncHandler(async (req, res) => {
  const raw = Number(req.body?.availableHours);
  const availableHours = Number.isFinite(raw)
    ? Math.max(1, Math.min(12, raw))
    : defaultHoursFor(req.user);
  const today = todayStart();

  const existing = await DailyTask.findOne({ user: req.user._id, date: today });
  if (existing?.xpEarned) {
    // Regenerating a plan resets its completion, so remove the XP it granted.
    await adjustXP(req.user._id, -existing.xpEarned);
  }

  const tasks = await generateDailyPlan(availableHours, req.user);

  const plan = await DailyTask.findOneAndUpdate(
    { user: req.user._id, date: today },
    { availableHours, tasks, progress: 0, xpEarned: 0 },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.json({ success: true, plan });
});

/**
 * PUT /api/planner/task/:taskIndex
 */
export const toggleTask = asyncHandler(async (req, res) => {
  const index = Number(req.params.taskIndex);
  const today = todayStart();

  if (!Number.isInteger(index) || index < 0) {
    res.status(400);
    throw new Error('Invalid task index');
  }

  const plan = await DailyTask.findOne({
    user: req.user._id,
    date: today,
  });

  if (!plan) {
    res.status(404);
    throw new Error('No plan found for today');
  }

  const task = plan.tasks[index];
  if (!task) {
    res.status(400);
    throw new Error('Task not found');
  }

  const wasCompleted = task.completed;
  task.completed = !wasCompleted;

  // Recalculate progress and XP
  const completed = plan.tasks.filter((t) => t.completed).length;
  plan.progress = plan.tasks.length
    ? Math.round((completed / plan.tasks.length) * 100)
    : 0;
  plan.xpEarned = plan.tasks
    .filter((t) => t.completed)
    .reduce((sum, t) => sum + (t.xpReward || 10), 0);

  await plan.save();

  // Update global progress/XP and streak
  const xpDelta = (task.completed ? 1 : -1) * (task.xpReward || 10);
  const progress = await adjustXP(req.user._id, xpDelta);
  if (task.completed && !wasCompleted) {
    await touchStreak(req.user._id);
  }

  res.json({ success: true, plan, progress });
});
