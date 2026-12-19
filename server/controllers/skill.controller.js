import Skill from '../models/Skill.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { inferSkillCategory, normalizeSkillName } from '../utils/skills.js';

const CATEGORIES = [
  'DSA', 'Development', 'Projects', 'CS Fundamentals',
  'Resume', 'Communication', 'Other',
];
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];

function clampLevel(value, fallback = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(100, Math.round(number)));
}

const DEFAULT_SKILLS = [
  { name: 'DSA', category: 'DSA', level: 85, previousLevel: 79 },
  { name: 'Development', category: 'Development', level: 78, previousLevel: 72 },
  { name: 'Projects', category: 'Projects', level: 72, previousLevel: 68 },
  { name: 'CS Fundamentals', category: 'CS Fundamentals', level: 64, previousLevel: 58 },
  { name: 'Resume', category: 'Resume', level: 70, previousLevel: 65 },
  { name: 'Communication', category: 'Communication', level: 68, previousLevel: 62 },
];

/**
 * GET /api/skills
 */
export const getSkills = asyncHandler(async (req, res) => {
  let skills = await Skill.find({ user: req.user._id }).sort({ createdAt: 1 });

  // New users start with the skills they chose during onboarding.
  const onboardingSkills = Array.isArray(req.user?.onboardingData?.skills)
    ? req.user.onboardingData.skills
    : [];

  if (skills.length === 0 && onboardingSkills.length) {
    for (const rawName of onboardingSkills) {
      const name = normalizeSkillName(rawName);
      if (!name) continue;
      try {
        await Skill.updateOne(
          { user: req.user._id, name },
          {
            $setOnInsert: {
              category: inferSkillCategory(name),
              level: 50,
              previousLevel: 50,
              priority: 'Medium',
              isGap: false,
            },
          },
          { upsert: true }
        );
      } catch (_) {
        // Ignore duplicate races
      }
    }
    skills = await Skill.find({ user: req.user._id }).sort({ createdAt: 1 });
  }

  // Fallback for accounts that never completed onboarding.
  if (skills.length === 0) {
    skills = await Skill.insertMany(
      DEFAULT_SKILLS.map((s) => ({ ...s, user: req.user._id }))
    );
  }

  res.json({ success: true, skills });
});

/**
 * PUT /api/skills/:id
 */
export const updateSkill = asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.name !== undefined) {
    const name = normalizeSkillName(req.body.name);
    if (!name) {
      res.status(400);
      throw new Error('Skill name is required.');
    }
    updates.name = name;
  }
  if (req.body.category !== undefined) {
    updates.category = CATEGORIES.includes(req.body.category)
      ? req.body.category
      : inferSkillCategory(updates.name || '');
  }
  if (req.body.level !== undefined) updates.level = clampLevel(req.body.level);
  if (req.body.previousLevel !== undefined) {
    updates.previousLevel = clampLevel(req.body.previousLevel);
  }
  if (req.body.priority !== undefined && PRIORITIES.includes(req.body.priority)) {
    updates.priority = req.body.priority;
  }
  if (req.body.isGap !== undefined) updates.isGap = Boolean(req.body.isGap);
  if (Array.isArray(req.body.subSkills)) updates.subSkills = req.body.subSkills;

  const skill = await Skill.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    updates,
    { new: true, runValidators: true }
  );

  if (!skill) {
    res.status(404);
    throw new Error('Skill not found');
  }

  res.json({ success: true, skill });
});

/**
 * POST /api/skills
 */
export const addSkill = asyncHandler(async (req, res) => {
  const name = normalizeSkillName(req.body?.name);
  if (!name) {
    res.status(400);
    throw new Error('Skill name is required.');
  }

  const existing = await Skill.findOne({ user: req.user._id, name });
  if (existing) {
    res.status(400);
    throw new Error('This skill is already in your profile.');
  }

  const category = CATEGORIES.includes(req.body?.category)
    ? req.body.category
    : inferSkillCategory(name);

  const skill = await Skill.create({
    user: req.user._id,
    name,
    category,
    level: clampLevel(req.body?.level, 50),
    previousLevel: clampLevel(req.body?.previousLevel ?? req.body?.level, 50),
    priority: PRIORITIES.includes(req.body?.priority) ? req.body.priority : 'Medium',
    isGap: Boolean(req.body?.isGap),
  });

  // Keep onboardingData.skills in sync so AI features see the same skill list.
  const user = await User.findById(req.user._id);
  if (user) {
    const existing = Array.isArray(user.onboardingData?.skills) ? user.onboardingData.skills : [];
    if (!existing.includes(name)) {
      user.onboardingData = {
        ...(user.onboardingData && typeof user.onboardingData === 'object' ? user.onboardingData : {}),
        skills: [...existing, name],
      };
      await user.save();
    }
  }

  res.status(201).json({ success: true, skill });
});

/**
 * DELETE /api/skills/:id
 */
export const deleteSkill = asyncHandler(async (req, res) => {
  const skill = await Skill.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!skill) {
    res.status(404);
    throw new Error('Skill not found');
  }

  const user = await User.findById(req.user._id);
  if (user && Array.isArray(user.onboardingData?.skills)) {
    user.onboardingData = {
      ...user.onboardingData,
      skills: user.onboardingData.skills.filter((s) => s !== skill.name),
    };
    await user.save();
  }

  res.json({ success: true, message: 'Skill removed' });
});

/**
 * GET /api/skills/gaps
 */
export const getSkillGaps = asyncHandler(async (req, res) => {
  const skills = await Skill.find({ user: req.user._id, isGap: true });
  res.json({ success: true, gaps: skills });
});
