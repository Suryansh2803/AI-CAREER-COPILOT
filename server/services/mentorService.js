/**
 * AI Service — Career Mentor Chat
 * Uses Gemini AI when the API key is available, falls back to mock data.
 */

import { callGemini, GEMINI_AVAILABLE } from './geminiClient.js';

// ─── Gemini Implementation ───────────────────────────────────────────────────

async function geminiMentorResponse(message, userContext = {}) {
  const profile = userContext?.onboardingData || userContext || {};
  const skills = (userContext?.skills?.length ? userContext.skills : profile.skills || [])
    .map((s) => (typeof s === 'string' ? s : `${s.name}${Number.isFinite(Number(s.level)) ? ` (${s.level}/100)` : ''}`))
    .join(', ');
  const projects = (Array.isArray(profile.projects) ? profile.projects : [])
    .filter((p) => p && (p.name || p.description))
    .slice(0, 4)
    .map((p) => `${p.name || 'Project'}: ${String(p.description || '').slice(0, 120)}`)
    .join('; ');
  const assessment = userContext?.assessment;
  const gaps = assessment?.careerGaps?.length
    ? assessment.careerGaps.join(', ')
    : (profile.weaknesses || []).join(', ');

  const prompt = `You are an expert career mentor and coach for students preparing for software engineering roles.

User profile:
- Name: ${userContext?.name || 'Student'}
- Target role: ${profile.targetRole || profile.careerGoal || 'Software Development Engineer'}
- Target company: ${profile.targetCompany || 'Not specified'}
- Education: ${[profile.college, profile.branch, profile.currentYear || profile.year].filter(Boolean).join(', ') || 'Not specified'}
- Current skills: ${skills || 'Not specified'}
- DSA preparation: ${[profile.dsaLevel, profile.dsaProblems ? `${profile.dsaProblems} problems` : ''].filter(Boolean).join(', ') || 'Not specified'}
- Projects: ${projects || 'None listed'}
- Readiness score: ${assessment?.readinessScore ?? userContext?.careerReadiness?.score ?? 'Not assessed'}/100
- Strengths: ${(assessment?.strengths || []).join(', ') || 'Not provided'}
- Weaknesses / gaps: ${gaps || 'Not provided'}

The user sent this message: "${message}"

Respond as a knowledgeable, supportive career mentor. Be specific and reference the user's real profile where relevant. Be actionable and encouraging.
Use markdown formatting (bold, lists) to make the response clear and scannable.
Keep the response focused and under 300 words.
Return ONLY the mentor's response text — no JSON, no preamble.`;

  const text = await callGemini(prompt, { temperature: 0.8 });
  return { message: text.trim(), type: 'ai' };
}

function offlineMentorResponse(message, context) {
  const role = context?.onboardingData?.targetRole || 'your target role';
  const assessment = context?.assessment;
  const gap = assessment?.careerGaps?.[0];
  const focus = gap || context?.skills?.[0]?.name || 'a skill listed in a job description';
  const topic = message.toLowerCase();
  let advice = `For ${role}, practice ${focus} with one small project. Write down what you built, how you tested it, and what you would improve.`;
  if (/resume/.test(topic)) {
    advice = 'Upload your resume in Resume Analyzer to see its score and feedback. Start by rewriting one project bullet to describe the outcome.';
  } else if (/ready|readiness|internship/.test(topic)) {
    advice = assessment
      ? `Your latest career assessment scored ${assessment.readinessScore}/100. Review the gaps in Career Twin and pick one task for ${role}.`
      : 'Complete your onboarding and open Career Twin to get a readiness assessment.';
  } else if (/study|today|next|skill/.test(topic)) {
    advice = `For ${role}, spend 20 minutes practicing ${focus}, then explain your solution in your own words. Use the daily planner to track your progress.`;
  }
  return { message: `Offline guidance: ${advice}`, type: 'general' };
}

// ─── Exported API ─────────────────────────────────────────────────────────────

export async function getMentorResponse(message, userContext) {
  if (GEMINI_AVAILABLE()) {
    try {
      return await geminiMentorResponse(message, userContext);
    } catch (err) {
      console.error('[Mentor] Gemini error, falling back to mock:', err.message);
    }
  }
  return offlineMentorResponse(message, userContext);
}
