/**
 * AI Service — Daily Planner
 * Uses Gemini AI when the API key is available, falls back to templated mock data.
 */

import { callGemini, parseGeminiJSON, GEMINI_AVAILABLE } from './geminiClient.js';

// ─── Gemini Implementation ───────────────────────────────────────────────────

async function geminiDailyPlan(availableHours, userProfile) {
  const profile = userProfile?.onboardingData || userProfile || {};

  const prompt = `You are a productivity and career coach for software engineering students.

Create a daily study plan for a student with:
- Available study time: ${availableHours} hours today
- Target role: ${profile.targetRole || profile.careerGoal || 'Software Development Engineer'}
- Current skills/focus areas: ${JSON.stringify(profile.skills || [])}
- Experience level: ${profile.experience || profile.currentLevel || 'Student'}

Return ONLY a JSON array of task objects with EXACTLY this structure (no markdown, no preamble):
[
  {
    "title": "<specific, actionable task title>",
    "category": "<one of: DSA, CS Fundamentals, Backend, Frontend, System Design, Interview, Project, Revision>",
    "duration": "<e.g. 45 min>",
    "xpReward": <integer 5-30>,
    "completed": false
  }
]

Rules:
- Total duration should add up to approximately ${availableHours} hours
- Include 2-5 tasks depending on available hours
- Make tasks specific and relevant to the student's goals
- Mix different categories for a balanced day
- Higher xpReward for harder or more important tasks`;

  const text = await callGemini(prompt, { temperature: 0.6 });
  const tasks = parseGeminiJSON(text);
  return Array.isArray(tasks) ? tasks : [];
}

// ─── Mock Fallback ────────────────────────────────────────────────────────────

const taskTemplates = {
  1: [
    { title: 'Solve 2 DSA problems (Arrays/Strings)', category: 'DSA', duration: '30 min', xpReward: 15 },
    { title: 'Read 1 chapter of system design primer', category: 'CS Fundamentals', duration: '30 min', xpReward: 10 },
  ],
  2: [
    { title: 'Solve 3 DSA problems (Trees/Graphs)', category: 'DSA', duration: '45 min', xpReward: 20 },
    { title: 'Study DBMS normalization concepts', category: 'CS Fundamentals', duration: '30 min', xpReward: 10 },
    { title: 'Build a small Express.js route', category: 'Backend', duration: '30 min', xpReward: 15 },
    { title: 'Review and revise yesterday\'s topics', category: 'Revision', duration: '15 min', xpReward: 5 },
  ],
  3: [
    { title: 'Solve 4 DSA problems (DP/Greedy)', category: 'DSA', duration: '1 hour', xpReward: 25 },
    { title: 'Study OS concepts: processes and threads', category: 'CS Fundamentals', duration: '45 min', xpReward: 15 },
    { title: 'Build REST API endpoints', category: 'Backend', duration: '45 min', xpReward: 20 },
    { title: 'Review weak areas from this week', category: 'Revision', duration: '30 min', xpReward: 10 },
  ],
  4: [
    { title: 'Solve 5 DSA problems (Mixed difficulty)', category: 'DSA', duration: '1.5 hours', xpReward: 30 },
    { title: 'Study networking: TCP/IP, HTTP, DNS', category: 'CS Fundamentals', duration: '45 min', xpReward: 15 },
    { title: 'Work on backend project feature', category: 'Backend', duration: '1 hour', xpReward: 25 },
    { title: 'Practice mock interview question', category: 'Interview', duration: '30 min', xpReward: 15 },
    { title: 'Revise all topics from the week', category: 'Revision', duration: '15 min', xpReward: 5 },
  ],
};

function mockDailyPlan(hours) {
  const key = Math.min(4, Math.max(1, hours));
  const tasks = taskTemplates[key] || taskTemplates[2];
  return tasks.map((t) => ({ ...t, completed: false }));
}

// ─── Exported API ─────────────────────────────────────────────────────────────

export async function generateDailyPlan(availableHours, userProfile) {
  if (GEMINI_AVAILABLE()) {
    try {
      const tasks = await geminiDailyPlan(availableHours, userProfile);
      if (tasks.length > 0) return tasks;
    } catch (err) {
      console.error('[Planner] Gemini error, falling back to mock:', err.message);
    }
  }
  return mockDailyPlan(availableHours);
}
