import Progress from '../models/Progress.js';
import DailyTask from '../models/DailyTask.js';
import Roadmap from '../models/Roadmap.js';
import Resume from '../models/Resume.js';
import Job from '../models/Job.js';
import Interview from '../models/Interview.js';

export const BADGE_CATALOG = [
  { id: 'welcome', name: 'Welcome Aboard', description: 'Joined AI Career Copilot', icon: '🚀' },
  { id: 'first-plan', name: 'Master Planner', description: 'Completed your first daily study task', icon: '📋' },
  { id: 'planner-5', name: 'Momentum Builder', description: 'Completed 5 daily planner tasks', icon: '✅' },
  { id: 'roadmap-1', name: 'Roadmap Runner', description: 'Completed a career roadmap task', icon: '🗺️' },
  { id: 'roadmap-10', name: 'Roadmap Champion', description: 'Completed 10 career roadmap tasks', icon: '🏁' },
  { id: 'streak-3', name: 'Consistency King', description: 'Maintained a 3-day learning streak', icon: '🔥' },
  { id: 'resume-reviewed', name: 'Resume Reviewer', description: 'Analyzed a resume in the Resume Analyzer', icon: '📄' },
  { id: 'ats-80', name: 'ATS Champion', description: 'Scored 80+ on a resume analysis', icon: '🏆' },
  { id: 'job-1', name: 'Job Scout', description: 'Analyzed your first job description', icon: '🎯' },
  { id: 'job-5', name: 'Precision Hunter', description: 'Analyzed 5 job descriptions', icon: '🧭' },
  { id: 'interview-1', name: 'Interview Starter', description: 'Completed a mock interview', icon: '🎙️' },
  { id: 'interview-ace', name: 'Interview Ace', description: 'Scored 80%+ overall in a mock interview', icon: '⭐' },
];

/** Add (or subtract) XP while keeping level and non-negative totals in sync. */
export async function adjustXP(userId, delta) {
  const amount = Math.round(Number(delta) || 0);
  const progress = await Progress.findOneAndUpdate(
    { user: userId },
    { $inc: { totalXP: amount } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  const totalXP = Math.max(0, Number(progress.totalXP) || 0);
  const level = Math.floor(totalXP / 100) + 1;
  return Progress.findOneAndUpdate(
    { user: userId },
    { $set: { totalXP, level } },
    { new: true }
  );
}

/** Record activity for today and update the consecutive-day streak. */
export async function touchStreak(userId) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      let progress = await Progress.findOne({ user: userId });
      if (!progress) progress = await Progress.create({ user: userId });

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const lastActive = progress.streak?.lastActiveDate
        ? new Date(progress.streak.lastActiveDate)
        : null;

      if (lastActive) {
        lastActive.setHours(0, 0, 0, 0);
        const diffDays = Math.round((today - lastActive) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) progress.streak.current += 1;
        else if (diffDays > 1) progress.streak.current = 1;
      } else {
        progress.streak.current = 1;
      }

      progress.streak.longest = Math.max(progress.streak.longest || 0, progress.streak.current);
      progress.streak.lastActiveDate = today;
      await progress.save();
      return progress;
    } catch (error) {
      lastError = error;
      if (error?.name !== 'VersionError' && error?.name !== 'ParallelSaveError') throw error;
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }
  throw lastError;
}

function maxRoadmapProgress(roadmaps = []) {
  return roadmaps.reduce((best, r) => Math.max(best, Number(r.progress) || 0), 0);
}

/**
 * Evaluate earned badges/achievements from the user's real activity across
 * the app (planner, roadmap, resume, jobs, interviews, XP, streak).
 *
 * Two requests can sync the same Progress document at once (for example the
 * Progress page loading the summary and badge catalog in parallel). Retry on
 * a Mongoose VersionError so a concurrent save doesn't turn into a 500.
 */
const userSyncChains = new Map();

export async function syncGamification(userId) {
  // Serialize syncs per user in this process, then retry on version conflicts.
  const key = String(userId);
  const prior = userSyncChains.get(key) || Promise.resolve();
  const task = prior.then(() => syncGamificationRetry(userId));
  const guarded = task.catch(() => {});
  userSyncChains.set(key, guarded);
  try {
    return await task;
  } finally {
    if (userSyncChains.get(key) === guarded) userSyncChains.delete(key);
  }
}

async function syncGamificationRetry(userId) {
  let lastError;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await syncGamificationOnce(userId);
    } catch (error) {
      lastError = error;
      if (error?.name !== 'VersionError' && error?.name !== 'ParallelSaveError') throw error;
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function syncGamificationOnce(userId) {
  let progress = await Progress.findOne({ user: userId });
  if (!progress) progress = await Progress.create({ user: userId });

  const [plans, roadmaps, resumes, jobs, interviews] = await Promise.all([
    DailyTask.find({ user: userId }).lean(),
    Roadmap.find({ user: userId }).lean(),
    Resume.find({ user: userId }).select('atsScore createdAt').lean(),
    Job.find({ user: userId }).select('_id createdAt').lean(),
    Interview.find({ user: userId }).select('status results createdAt').lean(),
  ]);

  const completedPlannerTasks = plans.reduce(
    (sum, plan) => sum + (plan.tasks || []).filter((t) => t.completed).length,
    0
  );

  const completedRoadmapTasks = roadmaps.reduce(
    (sum, roadmap) =>
      sum +
      (roadmap.weeks || []).reduce(
        (weekSum, week) =>
          weekSum + (week.tasks || []).filter((t) => t.status === 'completed').length,
        0
      ),
    0
  );

  const bestAts = resumes.reduce((best, r) => Math.max(best, Number(r.atsScore) || 0), 0);
  const completedInterviews = interviews.filter((i) => i.status === 'completed');
  const bestInterviewScore = completedInterviews.reduce(
    (best, i) => Math.max(best, Number(i.results?.overall) || 0),
    0
  );
  const streakBest = Math.max(progress.streak?.current || 0, progress.streak?.longest || 0);

  const metrics = {
    welcome: { unlocked: true, progress: 100 },
    'first-plan': { unlocked: completedPlannerTasks >= 1, progress: Math.min(completedPlannerTasks, 1) * 100 },
    'planner-5': { unlocked: completedPlannerTasks >= 5, progress: Math.min(completedPlannerTasks / 5, 1) * 100 },
    'roadmap-1': { unlocked: completedRoadmapTasks >= 1, progress: Math.min(completedRoadmapTasks, 1) * 100 },
    'roadmap-10': { unlocked: completedRoadmapTasks >= 10, progress: Math.min(completedRoadmapTasks / 10, 1) * 100 },
    'streak-3': { unlocked: streakBest >= 3, progress: Math.min(streakBest / 3, 1) * 100 },
    'resume-reviewed': { unlocked: resumes.length >= 1, progress: Math.min(resumes.length, 1) * 100 },
    'ats-80': { unlocked: bestAts >= 80, progress: Math.min(bestAts, 100) },
    'job-1': { unlocked: jobs.length >= 1, progress: Math.min(jobs.length, 1) * 100 },
    'job-5': { unlocked: jobs.length >= 5, progress: Math.min(jobs.length / 5, 1) * 100 },
    'interview-1': { unlocked: completedInterviews.length >= 1, progress: Math.min(completedInterviews.length, 1) * 100 },
    'interview-ace': { unlocked: bestInterviewScore >= 80, progress: Math.min(bestInterviewScore, 100) },
  };

  const existingIds = new Set((progress.badges || []).map((b) => b.id));
  for (const badge of BADGE_CATALOG) {
    if (metrics[badge.id]?.unlocked && !existingIds.has(badge.id)) {
      progress.badges.push({ ...badge, earnedAt: new Date() });
      existingIds.add(badge.id);
    }
  }

  const previousAchievements = new Map(
    (progress.achievements || []).map((a) => [a.id, a])
  );

  const achievementDefs = [
    {
      id: 'planner-tasks',
      title: 'Complete 10 daily planner tasks',
      description: 'Stay consistent with your daily study plan',
      progress: Math.min(completedPlannerTasks, 10),
      target: 10,
    },
    {
      id: 'roadmap-tasks',
      title: 'Finish 15 roadmap tasks',
      description: 'Make steady progress on your personalized roadmap',
      progress: Math.min(completedRoadmapTasks, 15),
      target: 15,
    },
    {
      id: 'resume-ats',
      title: 'Reach an ATS score of 80+',
      description: 'Optimize your resume content and keywords',
      progress: Math.min(bestAts, 80),
      target: 80,
    },
    {
      id: 'mock-interviews',
      title: 'Complete 3 mock interviews',
      description: 'Practice technical and behavioral interviews',
      progress: Math.min(completedInterviews.length, 3),
      target: 3,
    },
    {
      id: 'job-analyses',
      title: 'Analyze 5 job descriptions',
      description: 'Compare your profile with real roles',
      progress: Math.min(jobs.length, 5),
      target: 5,
    },
    {
      id: 'xp-1000',
      title: 'Earn 1,000 career XP',
      description: 'Level up through consistent learning activity',
      progress: Math.min(progress.totalXP, 1000),
      target: 1000,
    },
  ];

  progress.achievements = achievementDefs.map((def) => {
    const previous = previousAchievements.get(def.id);
    const completed = def.progress >= def.target;
    return {
      ...def,
      completed,
      completedAt: completed ? (previous?.completedAt || new Date()) : undefined,
    };
  });

  progress.level = Math.floor((progress.totalXP || 0) / 100) + 1;
  progress.markModified('badges');
  progress.markModified('achievements');
  await progress.save();

  const earnedMap = new Map((progress.badges || []).map((b) => [b.id, b]));
  const catalog = BADGE_CATALOG.map((badge) => {
    const earned = earnedMap.get(badge.id);
    return {
      ...badge,
      unlocked: Boolean(earned),
      earnedAt: earned?.earnedAt || null,
      progress: Math.round(metrics[badge.id]?.progress || 0),
    };
  });

  // Keep roadmapMaxProgress available to callers that want it.
  const roadmapProgress = maxRoadmapProgress(roadmaps);
  return { progress, catalog, metrics: { completedPlannerTasks, completedRoadmapTasks, roadmapProgress } };
}

/** Last 7 days of planner XP, used for the Progress page activity chart. */
export async function getWeeklyActivity(userId) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);

  const plans = await DailyTask.find({
    user: userId,
    date: { $gte: start },
  }).lean();

  const byDate = new Map(
    plans.map((plan) => [new Date(plan.date).toISOString().slice(0, 10), plan])
  );

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const plan = byDate.get(key);
    const xp = plan
      ? plan.xpEarned ||
        (plan.tasks || [])
          .filter((t) => t.completed)
          .reduce((sum, t) => sum + (t.xpReward || 10), 0)
      : 0;
    days.push({
      date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      day: dayNames[d.getDay()],
      xp,
      active: xp > 0,
    });
  }
  return days;
}
