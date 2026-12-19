/**
 * AI Service — Roadmap Generator
 * Uses Gemini AI when the API key is available, falls back to mock data.
 */

import { callGemini, parseGeminiJSON, GEMINI_AVAILABLE } from './geminiClient.js';

// ─── Gemini Implementation ───────────────────────────────────────────────────

async function geminiRoadmap(targetRole, skillGaps, userProfile) {
  const profile = userProfile?.onboardingData || userProfile || {};
  const gaps = Array.isArray(skillGaps)
    ? skillGaps.map((g) => g.name || g).join(', ')
    : 'Not specified';

  const prompt = `You are a senior software engineering career coach. Create a personalized 30-day learning roadmap.

Target role: ${targetRole || profile.targetRole || 'Software Development Engineer'}
Skill gaps to address: ${gaps}
User level: ${profile.experience || profile.currentLevel || 'Student'}

Return ONLY a JSON object with EXACTLY this structure:
{
  "title": "30-Day Career Roadmap",
  "targetRole": "<target role string>",
  "duration": 30,
  "weeks": [
    {
      "weekNumber": 1,
      "title": "<week theme>",
      "tasks": [
        {
          "title": "<specific actionable task>",
          "estimatedTime": "<e.g. 2 hours>",
          "difficulty": "<Easy|Medium|Hard>",
          "status": "pending"
        }
      ]
    }
  ]
}

Include 4 weeks, each with 4-6 specific, actionable tasks. Make them directly relevant to the skill gaps listed.`;

  const text = await callGemini(prompt, { temperature: 0.5 });
  const parsed = parseGeminiJSON(text);
  const validWeeks = Array.isArray(parsed?.weeks)
    ? parsed.weeks.filter((w) => Array.isArray(w?.tasks) && w.tasks.length > 0)
    : [];
  if (!validWeeks.length) {
    throw new Error('Gemini returned a roadmap without usable weeks');
  }
  return { ...parsed, weeks: validWeeks };
}

// ─── Mock Fallback ────────────────────────────────────────────────────────────

function mockRoadmap(targetRole, _gaps) {
  return {
    title: '30-Day Career Roadmap',
    targetRole: targetRole || 'Software Development Engineer',
    duration: 30,
    weeks: [
      {
        weekNumber: 1,
        title: 'Node.js Fundamentals',
        tasks: [
          { title: 'Install Node.js & setup environment', estimatedTime: '1 hour', difficulty: 'Easy', status: 'pending' },
          { title: 'Learn modules, file system, and events', estimatedTime: '3 hours', difficulty: 'Easy', status: 'pending' },
          { title: 'Async programming: callbacks, promises, async/await', estimatedTime: '4 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'Build a CLI tool using Node.js', estimatedTime: '3 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'NPM deep-dive: packages, scripts, versioning', estimatedTime: '2 hours', difficulty: 'Easy', status: 'pending' },
        ],
      },
      {
        weekNumber: 2,
        title: 'Express + REST APIs',
        tasks: [
          { title: 'Express.js setup and routing basics', estimatedTime: '2 hours', difficulty: 'Easy', status: 'pending' },
          { title: 'Middleware, error handling, and validation', estimatedTime: '3 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'Build a full CRUD REST API', estimatedTime: '4 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'Authentication with JWT', estimatedTime: '3 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'API testing with Postman/Thunder Client', estimatedTime: '2 hours', difficulty: 'Easy', status: 'pending' },
        ],
      },
      {
        weekNumber: 3,
        title: 'MongoDB + Authentication',
        tasks: [
          { title: 'MongoDB basics: collections, documents, queries', estimatedTime: '3 hours', difficulty: 'Easy', status: 'pending' },
          { title: 'Mongoose ODM: schemas, models, validation', estimatedTime: '3 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'Implement user registration and login', estimatedTime: '4 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'Password hashing and JWT middleware', estimatedTime: '3 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'Role-based access control', estimatedTime: '2 hours', difficulty: 'Hard', status: 'pending' },
        ],
      },
      {
        weekNumber: 4,
        title: 'Full-Stack Backend Project',
        tasks: [
          { title: 'Design database schema for project', estimatedTime: '2 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'Implement all API endpoints', estimatedTime: '5 hours', difficulty: 'Hard', status: 'pending' },
          { title: 'Add error handling and input validation', estimatedTime: '3 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'Connect React frontend to backend API', estimatedTime: '4 hours', difficulty: 'Medium', status: 'pending' },
          { title: 'Deploy to Vercel/Railway and write README', estimatedTime: '3 hours', difficulty: 'Medium', status: 'pending' },
        ],
      },
    ],
  };
}

// ─── Exported API ─────────────────────────────────────────────────────────────

export async function generateRoadmap(targetRole, skillGaps, userProfile) {
  if (GEMINI_AVAILABLE()) {
    try {
      return await geminiRoadmap(targetRole, skillGaps, userProfile);
    } catch (err) {
      console.error('[Roadmap] Gemini error, falling back to mock:', err.message);
    }
  }
  return mockRoadmap(targetRole, skillGaps);
}
