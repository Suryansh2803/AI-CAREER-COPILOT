import Job from '../models/Job.js';
import Profile from '../models/Profile.js';
import Skill from '../models/Skill.js';
import asyncHandler from '../utils/asyncHandler.js';
import { analyzeJobMatch } from '../services/jobMatchService.js';

/**
 * Build a full candidate profile (onboarding + profile + real skills +
 * projects) so job matching isn't run against an empty profile.
 */
async function loadCandidate(req) {
  const onboarding = req.user?.onboardingData || {};
  const [profile, skills] = await Promise.all([
    Profile.findOne({ user: req.user._id }).lean(),
    Skill.find({ user: req.user._id }).lean(),
  ]);

  const onboardingSkills = Array.isArray(onboarding.skills) ? onboarding.skills : [];
  const skillNames = [...new Set([...onboardingSkills, ...skills.map((s) => s.name)].filter(Boolean))];

  return {
    ...onboarding,
    ...(profile || {}),
    skills: skillNames,
    dsaTopics: onboarding.dsaTopics || [],
    dsaLevel: onboarding.dsaLevel || '',
    dsaProblems: onboarding.dsaProblems || '',
    certifications: onboarding.certifications || [],
    projects: onboarding.projects || profile?.projects || [],
  };
}

/**
 * POST /api/jobs/analyze
 */
export const analyzeJob = asyncHandler(async (req, res) => {
  const { jobDescription } = req.body;

  if (!jobDescription) {
    res.status(400);
    throw new Error('Job description is required.');
  }

  const candidate = await loadCandidate(req);
  const analysis = await analyzeJobMatch(jobDescription, candidate);

  const job = await Job.create({
    user: req.user._id,
    jobDescription,
    ...analysis,
  });

  res.status(201).json({ success: true, analysis: job });
});

/**
 * GET /api/jobs/history
 */
export const getJobHistory = asyncHandler(async (req, res) => {
  const jobs = await Job.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(10)
    .select('-jobDescription');

  res.json({ success: true, jobs });
});

/**
 * GET /api/jobs/:id
 */
export const getJobAnalysis = asyncHandler(async (req, res) => {
  const job = await Job.findOne({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!job) {
    res.status(404);
    throw new Error('Job analysis not found');
  }

  res.json({ success: true, analysis: job });
});
