import Roadmap from '../models/Roadmap.js';
import Profile from '../models/Profile.js';
import Skill from '../models/Skill.js';
import CareerAssessment from '../models/CareerAssessment.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateRoadmap } from '../services/roadmapService.js';
import { adjustXP, touchStreak } from '../utils/gamification.js';

const TASK_XP = { Easy: 10, Medium: 15, Hard: 20 };
const ALLOWED_STATUSES = ['pending', 'in-progress', 'completed'];

function normalizeGenerated(generated, fallbackRole) {
  const weeks = (Array.isArray(generated?.weeks) ? generated.weeks : [])
    .map((week, weekIndex) => ({
      weekNumber: Number(week?.weekNumber) || weekIndex + 1,
      title: week?.title || `Week ${weekIndex + 1}`,
      tasks: (Array.isArray(week?.tasks) ? week.tasks : [])
        .map((task) => ({
          title: String(task?.title || 'Study task').trim(),
          description: task?.description || '',
          estimatedTime: task?.estimatedTime || '',
          difficulty: ['Easy', 'Medium', 'Hard'].includes(task?.difficulty)
            ? task.difficulty
            : 'Medium',
          status: ALLOWED_STATUSES.includes(task?.status) ? task.status : 'pending',
        }))
        .filter((task) => task.title),
    }))
    .filter((week) => week.tasks.length);

  return {
    title: generated?.title || `${fallbackRole} Roadmap`,
    targetRole: generated?.targetRole || fallbackRole,
    duration: Number(generated?.duration) || 30,
    weeks,
    startDate: new Date(),
    endDate: new Date(Date.now() + (Number(generated?.duration) || 30) * 24 * 60 * 60 * 1000),
    progress: 0,
    status: 'active',
  };
}

async function buildRoadmapContext(req) {
  const onboarding =
    req.user.onboardingData && typeof req.user.onboardingData === 'object'
      ? req.user.onboardingData
      : {};

  const [profile, gapSkills, latestAssessment] = await Promise.all([
    Profile.findOne({ user: req.user._id }).lean(),
    Skill.find({ user: req.user._id, isGap: true }).lean(),
    CareerAssessment.findOne({ user: req.user._id }).sort({ createdAt: -1 }).lean(),
  ]);

  const targetRole =
    profile?.targetRole || onboarding.targetRole || 'Software Development Engineer';

  let skillGaps = gapSkills.map((s) => s.name).filter(Boolean);
  if (!skillGaps.length && latestAssessment?.careerGaps?.length) {
    skillGaps = latestAssessment.careerGaps.map((g) => g.name || g).filter(Boolean);
  }

  return {
    targetRole,
    skillGaps,
    userProfile: {
      ...req.user.toObject(),
      onboardingData: {
        ...onboarding,
        ...(profile || {}),
        skills: Array.isArray(onboarding.skills) ? onboarding.skills : [],
      },
    },
  };
}

/**
 * GET /api/roadmap
 */
export const getRoadmap = asyncHandler(async (req, res) => {
  let roadmap = await Roadmap.findOne({
    user: req.user._id,
    status: 'active',
  });

  if (!roadmap) {
    // New accounts start empty: only generate a roadmap once the user has
    // completed onboarding so it reflects their real target role and skills.
    if (!req.user.onboardingCompleted) {
      return res.json({ success: true, roadmap: null });
    }

    const ctx = await buildRoadmapContext(req);
    const generated = await generateRoadmap(ctx.targetRole, ctx.skillGaps, ctx.userProfile);
    roadmap = await Roadmap.create({
      user: req.user._id,
      ...normalizeGenerated(generated, ctx.targetRole),
    });
  }

  res.json({ success: true, roadmap });
});

/**
 * POST /api/roadmap/generate
 */
export const createRoadmap = asyncHandler(async (req, res) => {
  const ctx = await buildRoadmapContext(req);

  const targetRole =
    String(req.body?.targetRole || '').trim() || ctx.targetRole;

  const requestedGaps = Array.isArray(req.body?.skillGaps)
    ? req.body.skillGaps
        .map((g) => (typeof g === 'string' ? g : g?.name))
        .map((g) => String(g || '').trim())
        .filter(Boolean)
    : [];

  const skillGaps = requestedGaps.length ? requestedGaps : ctx.skillGaps;

  // Mark existing roadmaps as paused
  await Roadmap.updateMany(
    { user: req.user._id, status: 'active' },
    { status: 'paused' }
  );

  const generated = await generateRoadmap(targetRole, skillGaps, ctx.userProfile);
  const roadmap = await Roadmap.create({
    user: req.user._id,
    ...normalizeGenerated(generated, targetRole),
  });

  res.status(201).json({ success: true, roadmap });
});

/**
 * PUT /api/roadmap/:id/task/:weekIndex/:taskIndex
 */
export const updateTask = asyncHandler(async (req, res) => {
  const { id, weekIndex, taskIndex } = req.params;
  const { status } = req.body;

  if (!ALLOWED_STATUSES.includes(status)) {
    res.status(400);
    throw new Error('Status must be pending, in-progress, or completed.');
  }

  const roadmap = await Roadmap.findOne({
    _id: id,
    user: req.user._id,
  });

  if (!roadmap) {
    res.status(404);
    throw new Error('Roadmap not found');
  }

  const week = roadmap.weeks[Number(weekIndex)];
  if (!week) {
    res.status(404);
    throw new Error('Week not found');
  }

  const task = week.tasks[Number(taskIndex)];
  if (!task) {
    res.status(404);
    throw new Error('Task not found');
  }

  const previousStatus = task.status;
  task.status = status;
  if (status === 'completed') {
    task.completedAt = new Date();
  } else {
    task.completedAt = undefined;
  }

  // Recalculate progress
  const totalTasks = roadmap.weeks.reduce((sum, w) => sum + w.tasks.length, 0);
  const completedTasks = roadmap.weeks.reduce(
    (sum, w) => sum + w.tasks.filter((t) => t.status === 'completed').length,
    0
  );
  roadmap.progress = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

  await roadmap.save();

  // Award or remove XP when a task's completion state changes.
  const xp = TASK_XP[task.difficulty] || 15;
  if (status === 'completed' && previousStatus !== 'completed') {
    await adjustXP(req.user._id, xp);
    await touchStreak(req.user._id);
  } else if (status !== 'completed' && previousStatus === 'completed') {
    await adjustXP(req.user._id, -xp);
  }

  res.json({ success: true, roadmap });
});

/**
 * GET /api/roadmap/history
 */
export const getRoadmapHistory = asyncHandler(async (req, res) => {
  const roadmaps = await Roadmap.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .select('title progress status startDate createdAt targetRole duration');

  res.json({ success: true, roadmaps });
});
