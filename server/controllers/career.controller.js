import CareerAssessment from '../models/CareerAssessment.js';
import Profile from '../models/Profile.js';
import Skill from '../models/Skill.js';
import asyncHandler from '../utils/asyncHandler.js';
import { analyzeCareer, simulateCareer, analyzeSkillGaps } from '../services/careerAnalysisService.js';

const ALLOWED_STATUSES = ['On Track', 'Needs Work', 'Excellent', 'Getting Started'];
const ALLOWED_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];

/**
 * Load the signed-in user's full profile + skills so AI output is
 * personalized to their actual data instead of constant placeholders.
 */
async function loadUserContext(req) {
  const [profile, skills] = await Promise.all([
    Profile.findOne({ user: req.user._id }).lean(),
    Skill.find({ user: req.user._id }).lean(),
  ]);

  const onboarding =
    req.user?.onboardingData && typeof req.user.onboardingData === 'object'
      ? req.user.onboardingData
      : {};
  const onboardingSkills = Array.isArray(onboarding.skills) ? onboarding.skills : [];

  // Structured skill records (name + level) for richer matching.
  // Merge real Skill-collection entries with onboarding-only skill names.
  const skillRecords = skills.map((s) => ({
    name: s.name,
    level: s.level,
    category: s.category,
    priority: s.priority,
    isGap: s.isGap,
  }));
  for (const name of onboardingSkills) {
    if (name && !skillRecords.some((s) => s.name === name)) {
      skillRecords.push({ name, level: 50 });
    }
  }

  const mergedProfile = {
    ...onboarding,
    ...(profile || {}),
    // onboardingData can hold its own skills list; merge, don't overwrite
    skills: [...new Set([...onboardingSkills, ...skills.map((s) => s.name)].filter(Boolean))],
    currentYear: profile?.currentYear || onboarding.currentYear || onboarding.year || '',
  };

  return { profile: mergedProfile, skills, skillRecords };
}

function clampScore(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function toStringList(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object') {
        return String(item.name || item.title || item.description || '').trim();
      }
      return '';
    })
    .filter(Boolean)
    .slice(0, 8);
}

/** Normalize Gemini output into the exact shape the CareerAssessment model expects. */
function normalizeAssessment(raw, previousScoreFallback) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const readinessScore = clampScore(data.readinessScore, 60);

  let status = String(data.status || '').trim();
  if (!ALLOWED_STATUSES.includes(status)) {
    const lower = status.toLowerCase();
    if (/excellent|ahead|strong/.test(lower)) status = 'Excellent';
    else if (/track|good|on track/.test(lower)) status = 'On Track';
    else if (/needs|behind|work/.test(lower)) status = 'Needs Work';
    else status = readinessScore >= 80 ? 'Excellent' : readinessScore >= 55 ? 'On Track' : readinessScore >= 35 ? 'Needs Work' : 'Getting Started';
  }

  const radarSource = data.skillRadar && typeof data.skillRadar === 'object' ? data.skillRadar : {};
  const skillRadar = {
    dsa: clampScore(radarSource.dsa, 50),
    development: clampScore(radarSource.development, 50),
    projects: clampScore(radarSource.projects, 50),
    csFundamentals: clampScore(radarSource.csFundamentals, 50),
    resume: clampScore(radarSource.resume, 50),
    communication: clampScore(radarSource.communication, 50),
  };

  const careerGaps = (Array.isArray(data.careerGaps) ? data.careerGaps : [])
    .map((gap) => {
      if (typeof gap === 'string') {
        return { name: gap.trim(), priority: 'Medium', description: '' };
      }
      if (!gap || typeof gap !== 'object') return null;
      const name = String(gap.name || gap.title || '').trim();
      if (!name) return null;
      const priority = ALLOWED_PRIORITIES.includes(gap.priority) ? gap.priority : 'Medium';
      return {
        name,
        priority,
        description: String(gap.description || '').slice(0, 400),
      };
    })
    .filter(Boolean)
    .slice(0, 8);

  const rawPrev = Number(data.previousScore);
  const previousScore = Number.isFinite(previousScoreFallback)
    ? previousScoreFallback
    : clampScore(rawPrev, Math.max(0, readinessScore - 4));

  return {
    readinessScore,
    previousScore,
    status,
    skillRadar,
    strengths: toStringList(data.strengths),
    weaknesses: toStringList(data.weaknesses),
    careerGaps,
    recommendations: toStringList(data.recommendations),
  };
}

async function generateAndStoreAssessment(req) {
  const { profile, skillRecords } = await loadUserContext(req);

  const latest = await CareerAssessment.findOne({ user: req.user._id })
    .sort({ createdAt: -1 })
    .select('readinessScore')
    .lean();

  const rawAnalysis = await analyzeCareer(profile, skillRecords);
  const analysis = normalizeAssessment(rawAnalysis, latest?.readinessScore);

  const assessment = await CareerAssessment.create({
    user: req.user._id,
    ...analysis,
  });

  await Profile.findOneAndUpdate(
    { user: req.user._id },
    {
      careerReadiness: {
        score: analysis.readinessScore,
        previousScore: analysis.previousScore,
        status: analysis.status,
        lastUpdated: new Date(),
      },
      strengths: analysis.strengths,
      weaknesses: analysis.weaknesses,
    },
    { upsert: true, setDefaultsOnInsert: true }
  );

  return assessment;
}

/**
 * GET /api/career/assessment
 *
 * Returns the latest stored assessment (fast, no AI call). Use
 * POST /api/career/refresh or ?refresh=1 to recalculate from current data.
 */
export const getAssessment = asyncHandler(async (req, res) => {
  // New accounts start with no assessment until onboarding gives us real data.
  if (!req.user.onboardingCompleted) {
    return res.json({ success: true, assessment: null });
  }

  if (req.query.refresh !== '1') {
    const existing = await CareerAssessment.findOne({ user: req.user._id }).sort({
      createdAt: -1,
    });
    if (existing) {
      return res.json({ success: true, assessment: existing, cached: true });
    }
  }

  const assessment = await generateAndStoreAssessment(req);
  res.json({ success: true, assessment });
});

/**
 * POST /api/career/refresh
 */
export const refreshAssessment = asyncHandler(async (req, res) => {
  if (!req.user.onboardingCompleted) {
    return res.json({ success: true, assessment: null });
  }

  const assessment = await generateAndStoreAssessment(req);
  res.json({ success: true, assessment });
});

/**
 * POST /api/career/simulate
 */
export const simulate = asyncHandler(async (req, res) => {
  const { currentScore, selectedActions } = req.body;

  // Use ?? so an explicit 0 score isn't silently replaced with 78
  const result = await simulateCareer(currentScore ?? 78, selectedActions || []);

  // Save simulation to latest assessment
  await CareerAssessment.findOneAndUpdate(
    { user: req.user._id },
    {
      $push: {
        simulationResults: {
          selectedActions,
          projectedScore: result.projectedScore,
        },
      },
    },
    { sort: { createdAt: -1 } }
  );

  res.json({ success: true, simulation: result });
});

/**
 * POST /api/career/skill-gaps
 *
 * Compares the user's real skills against the target role — no longer
 * evaluates an empty skill list.
 */
export const getSkillGaps = asyncHandler(async (req, res) => {
  const { targetRole } = req.body;
  const { profile, skillRecords } = await loadUserContext(req);

  const userSkills = skillRecords;

  const role = targetRole
    || profile.targetRole
    || profile.careerGoal
    || 'Software Development Engineer';

  const result = await analyzeSkillGaps(userSkills, role);
  res.json({ success: true, gaps: result });
});
