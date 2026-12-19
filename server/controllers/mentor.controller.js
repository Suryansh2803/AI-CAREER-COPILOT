import asyncHandler from '../utils/asyncHandler.js';
import { getMentorResponse } from '../services/mentorService.js';
import Profile from '../models/Profile.js';
import Skill from '../models/Skill.js';
import CareerAssessment from '../models/CareerAssessment.js';

/**
 * POST /api/mentor/chat
 */
export const chat = asyncHandler(async (req, res) => {
  const { message } = req.body;

  if (!message || !String(message).trim()) {
    res.status(400);
    throw new Error('Message is required.');
  }

  // Fetch the full profile, real skills, and latest assessment so the mentor
  // answers with the user's actual context.
  const [profile, skills, assessment] = await Promise.all([
    Profile.findOne({ user: req.user._id }).lean(),
    Skill.find({ user: req.user._id }).lean(),
    CareerAssessment.findOne({ user: req.user._id }).sort({ createdAt: -1 }).lean(),
  ]);

  const onboarding =
    req.user.onboardingData && typeof req.user.onboardingData === 'object'
      ? req.user.onboardingData
      : {};
  const onboardingSkills = Array.isArray(onboarding.skills) ? onboarding.skills : [];
  const mergedSkills = [
    ...new Set([...onboardingSkills, ...skills.map((s) => s.name)].filter(Boolean)),
  ];

  const userContext = {
    userId: req.user._id,
    name: req.user.name,
    onboardingData: {
      ...onboarding,
      ...(profile || {}),
      skills: mergedSkills,
      currentYear: profile?.currentYear || onboarding.currentYear || onboarding.year || '',
    },
    skills: skills.map((s) => ({ name: s.name, level: s.level, category: s.category })),
    careerReadiness: profile?.careerReadiness || {
      score: assessment?.readinessScore ?? 0,
      status: assessment?.status || 'Getting Started',
    },
    assessment: assessment
      ? {
          readinessScore: assessment.readinessScore,
          status: assessment.status,
          strengths: assessment.strengths || [],
          weaknesses: assessment.weaknesses || [],
          careerGaps: (assessment.careerGaps || []).map((g) => g.name || g),
        }
      : null,
  };

  const response = await getMentorResponse(String(message).trim(), userContext);

  res.json({
    success: true,
    response: {
      message: response.message,
      type: response.type,
      timestamp: new Date().toISOString(),
    },
  });
});

/**
 * GET /api/mentor/suggestions
 */
export const getSuggestions = asyncHandler(async (req, res) => {
  const onboarding = req.user.onboardingData || {};
  const role = onboarding.targetRole || 'your target role';
  res.json({
    success: true,
    suggestions: [
      'What should I study today?',
      `Am I ready for a ${role} role?`,
      'What skill should I learn next?',
      'Review my project.',
      'How can I improve my resume?',
    ],
  });
});
