/**
 * AI Service — Career Analysis
 * Uses Gemini AI when the API key is available, falls back to mock data.
 */

import { callGemini, parseGeminiJSON, GEMINI_AVAILABLE } from './geminiClient.js';

// ─── Gemini Implementations ──────────────────────────────────────────────────

async function geminiCareerAnalysis(userProfile, skills) {
  const profile = userProfile?.onboardingData || userProfile || {};
  const skillList = skills?.length ? skills.map((s) => s.name || s).join(', ') : 'Not specified';

  const prompt = `You are an expert career counselor for software engineering students.

Analyze this user's career readiness profile:
- Target role: ${profile.targetRole || profile.careerGoal || 'Software Development Engineer'}
- Current skills: ${skillList}
- Experience level: ${profile.experience || profile.currentLevel || 'Student'}
- Education: ${profile.education || 'Not specified'}

Return a JSON object with EXACTLY this structure (no extra keys, no markdown):
{
  "readinessScore": <integer 0-100>,
  "previousScore": <integer 0-100, slightly less than readinessScore>,
  "status": "<one of: 'On Track', 'Behind Schedule', 'Ahead of Target', 'Just Starting'>",
  "skillRadar": {
    "dsa": <integer 0-100>,
    "development": <integer 0-100>,
    "projects": <integer 0-100>,
    "csFundamentals": <integer 0-100>,
    "resume": <integer 0-100>,
    "communication": <integer 0-100>
  },
  "strengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
  "weaknesses": ["<weakness 1>", "<weakness 2>", "<weakness 3>"],
  "careerGaps": [
    { "name": "<gap name>", "priority": "<Critical|High|Medium|Low>", "description": "<1 sentence>" }
  ],
  "recommendations": ["<recommendation 1>", "<recommendation 2>", "<recommendation 3>", "<recommendation 4>"]
}`;

  const text = await callGemini(prompt, { temperature: 0.4 });
  return parseGeminiJSON(text);
}

async function geminiSkillGaps(userSkills, targetRole) {
  const skillList = userSkills?.length ? userSkills.map((s) => s.name || s).join(', ') : 'None listed';
  const prompt = `You are a technical recruiter evaluating a candidate for a ${targetRole || 'Software Development Engineer'} role.

Candidate's current skills: ${skillList}

Return ONLY a JSON object with EXACTLY this structure:
{
  "matched": [{ "name": "<skill>", "level": <integer 0-100> }],
  "missing": [{ "name": "<skill>", "priority": "<Critical|High|Medium|Low>" }],
  "priorities": {
    "critical": ["<skill>"],
    "high": ["<skill>"],
    "medium": ["<skill>"],
    "low": ["<skill>"]
  }
}`;

  const text = await callGemini(prompt, { temperature: 0.3 });
  return parseGeminiJSON(text);
}

// ─── Mock Fallbacks ───────────────────────────────────────────────────────────

function mockCareerAnalysis(_profile, _skills) {
  return {
    readinessScore: 78,
    previousScore: 72,
    status: 'On Track',
    skillRadar: { dsa: 85, development: 78, projects: 72, csFundamentals: 64, resume: 70, communication: 68 },
    strengths: ['DSA', 'Problem Solving', 'Frontend Development'],
    weaknesses: ['Backend Development', 'System Design', 'Cloud Services'],
    careerGaps: [
      { name: 'Backend Development', priority: 'Critical', description: 'Need to learn Node.js, Express, and REST API design' },
      { name: 'System Design', priority: 'High', description: 'Study scalability patterns and distributed systems basics' },
      { name: 'Advanced DSA', priority: 'Medium', description: 'Practice graph algorithms and dynamic programming' },
      { name: 'Cloud & DevOps', priority: 'Medium', description: 'Learn AWS/GCP basics and CI/CD pipelines' },
    ],
    recommendations: [
      'Focus on backend development — this is your biggest gap',
      'Build 2 full-stack projects to demonstrate competency',
      'Practice system design problems weekly',
      'Start learning cloud fundamentals (AWS)',
    ],
  };
}

function mockSimulation(currentScore, selectedActions) {
  const improvements = {
    'Complete Graph + DP': 3,
    'Learn Node.js': 4,
    'Build Backend Project': 3,
    'Improve SQL': 2,
    'Learn System Design': 4,
    'Complete 3 Mock Interviews': 2,
  };
  let totalBoost = 0;
  selectedActions.forEach((action) => { totalBoost += improvements[action] || 2; });
  const projectedScore = Math.min(100, currentScore + totalBoost);
  return {
    currentScore,
    projectedScore,
    improvement: totalBoost,
    selectedActions,
    breakdown: selectedActions.map((action) => ({ action, boost: improvements[action] || 2 })),
  };
}

function mockSkillGaps(_userSkills, _targetRole) {
  return {
    matched: [
      { name: 'DSA', level: 85 }, { name: 'C++', level: 80 }, { name: 'SQL', level: 72 },
      { name: 'Git', level: 75 }, { name: 'React', level: 70 },
    ],
    missing: [
      { name: 'Backend Development', priority: 'Critical' }, { name: 'System Design', priority: 'High' },
      { name: 'AWS', priority: 'Medium' }, { name: 'Docker', priority: 'Low' },
    ],
    priorities: {
      critical: ['Backend Development'],
      high: ['System Design'],
      medium: ['AWS', 'Testing'],
      low: ['Docker', 'Kubernetes'],
    },
  };
}

// ─── Exported API ─────────────────────────────────────────────────────────────

export async function analyzeCareer(userProfile, skills) {
  if (GEMINI_AVAILABLE()) {
    try {
      return await geminiCareerAnalysis(userProfile, skills);
    } catch (err) {
      console.error('[Career] Gemini error, falling back to mock:', err.message);
    }
  }
  return mockCareerAnalysis(userProfile, skills);
}

export async function simulateCareer(currentScore, selectedActions) {
  return mockSimulation(currentScore, selectedActions);
}

export async function analyzeSkillGaps(userSkills, targetRole) {
  if (GEMINI_AVAILABLE()) {
    try {
      return await geminiSkillGaps(userSkills, targetRole);
    } catch (err) {
      console.error('[SkillGaps] Gemini error, falling back to mock:', err.message);
    }
  }
  return mockSkillGaps(userSkills, targetRole);
}
