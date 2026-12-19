/**
 * AI Service — Career Analysis
 * Uses Gemini AI when the API key is available, falls back to mock data.
 */

import { callGemini, parseGeminiJSON, GEMINI_AVAILABLE } from './geminiClient.js';

// ─── Gemini Implementations ──────────────────────────────────────────────────

async function geminiCareerAnalysis(userProfile, skills) {
  const profile = userProfile?.onboardingData || userProfile || {};
  const skillList = skills?.length
    ? skills
        .map((s) =>
          typeof s === 'string'
            ? s
            : `${s.name || s}${Number.isFinite(Number(s.level)) ? ` (${s.level}/100)` : ''}`
        )
        .join(', ')
    : 'Not specified';
  const education =
    [profile.college, profile.branch, profile.currentYear || profile.year]
      .filter(Boolean)
      .join(', ') || 'Not specified';
  const projects = (Array.isArray(profile.projects) ? profile.projects : [])
    .filter((p) => p && (p.name || p.description))
    .slice(0, 5)
    .map((p) => `${p.name || 'Project'}: ${String(p.description || '').slice(0, 140)}`)
    .join('; ') || 'None listed';
  const dsa = [
    profile.dsaLevel ? `Level: ${profile.dsaLevel}` : '',
    profile.dsaProblems ? `Problems solved: ${profile.dsaProblems}` : '',
    Array.isArray(profile.dsaTopics) && profile.dsaTopics.length
      ? `Topics: ${profile.dsaTopics.join(', ')}`
      : '',
  ]
    .filter(Boolean)
    .join('; ') || 'Not specified';
  const resumeInfo = profile.resumeFileName
    ? `Resume uploaded (${profile.resumeFileName})`
    : 'No resume uploaded yet';

  const prompt = `You are an expert career counselor for software engineering students.

Analyze this user's career readiness profile:
- Target role: ${profile.targetRole || profile.careerGoal || 'Software Development Engineer'}
- Target company: ${profile.targetCompany || 'Not specified'}
- Current skills: ${skillList}
- Experience level: ${profile.experience || profile.currentLevel || 'Student'}
- Education: ${education}
- DSA preparation: ${dsa}
- Projects: ${projects}
- Certifications: ${(Array.isArray(profile.certifications) ? profile.certifications : []).map((c) => (typeof c === 'string' ? c : c?.name)).filter(Boolean).join(', ') || 'None listed'}
- Resume: ${resumeInfo}
- Goals: ${(Array.isArray(profile.goals) ? profile.goals : []).join(', ') || 'Not specified'}

Base the scores on THIS data (do not return generic numbers if the profile is strong or weak). Return a JSON object with EXACTLY this structure (no extra keys, no markdown):
{
  "readinessScore": <integer 0-100>,
  "previousScore": <integer 0-100, slightly less than readinessScore>,
  "status": "<one of: 'On Track', 'Needs Work', 'Excellent', 'Getting Started'>",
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
  // Known boost per milestone. Accept both human titles AND the ids the
  // frontend sends ('graph-dp', 'nodejs', ...) so a match isn't missed.
  const improvements = {
    'Complete Graph + DP': 3,
    'Learn Node.js': 4,
    'Build Backend Project': 3,
    'Improve SQL': 2,
    'Learn System Design': 4,
    'Complete 3 Mock Interviews': 2,
  };
  // alias id -> canonical title
  const aliases = {
    'graph-dp': 'Complete Graph + DP',
    'nodejs': 'Learn Node.js',
    'backend-proj': 'Build Backend Project',
    'sql': 'Improve SQL',
    'system-design': 'Learn System Design',
    'mock-interviews': 'Complete 3 Mock Interviews',
  };
  const norm = (s) => String(s || '').trim().toLowerCase();
  const boostFor = (action) => {
    const key = norm(action);
    // exact title match, alias match, or normalized-title match
    for (const [title, boost] of Object.entries(improvements)) {
      if (norm(title) === key) return boost;
    }
    const aliased = aliases[key];
    if (aliased && improvements[aliased] !== undefined) return improvements[aliased];
    return 2; // unknown action gets a conservative default boost
  };

  const score = Number.isFinite(Number(currentScore)) ? Number(currentScore) : 0;
  let totalBoost = 0;
  selectedActions.forEach((action) => { totalBoost += boostFor(action); });
  const projectedScore = Math.min(100, score + totalBoost);
  return {
    currentScore: score,
    projectedScore,
    improvement: totalBoost,
    selectedActions,
    breakdown: selectedActions.map((action) => ({ action, boost: boostFor(action) })),
  };
}

function mockSkillGaps(userSkills, _targetRole) {
  // Offline fallback still reflects the user's REAL skills instead of a
  // hardcoded persona, so output isn't identical for everyone.
  const names = (userSkills || [])
    .map((s) => (typeof s === 'string' ? s : s?.name))
    .filter(Boolean);
  const has = (n) => names.some((x) => x.toLowerCase() === n.toLowerCase());

  const matched = names.map((name) => ({ name, level: 75 }));
  const missing = [
    { name: 'Backend Development', priority: 'Critical' },
    { name: 'System Design', priority: 'High' },
    { name: 'AWS', priority: 'Medium' },
    { name: 'Docker', priority: 'Low' },
  ].filter((m) => !has(m.name));

  return {
    matched,
    missing,
    priorities: {
      critical: missing.filter((m) => m.priority === 'Critical').map((m) => m.name),
      high: missing.filter((m) => m.priority === 'High').map((m) => m.name),
      medium: missing.filter((m) => m.priority === 'Medium').map((m) => m.name),
      low: missing.filter((m) => m.priority === 'Low').map((m) => m.name),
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
