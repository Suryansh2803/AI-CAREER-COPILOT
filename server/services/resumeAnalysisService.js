/**
 * AI Service — Resume Analysis
 * Combines algorithmic analysis with Gemini AI insights when available.
 */

import { analyzeResumeText } from '../../shared/resumeAnalysis.js';
import { callGemini, parseGeminiJSON, GEMINI_AVAILABLE } from './geminiClient.js';

// ─── Gemini-enhanced Resume Analysis ─────────────────────────────────────────

async function geminiResumeInsights(resumeText, targetRole) {
  const prompt = `You are a professional resume reviewer and career coach for software engineering roles.

Target role: ${targetRole || 'Software Development Engineer'}

Resume text:
"""
${resumeText.slice(0, 3000)}
"""

Analyze this resume and return ONLY a JSON object with this exact structure:
{
  "aiInsights": {
    "overallImpression": "<2-3 sentence overall impression>",
    "topStrengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
    "criticalImprovements": ["<must-fix 1>", "<must-fix 2>"],
    "bulletPointSuggestions": [
      {
        "original": "<original bullet or phrase from resume>",
        "improved": "<improved version with stronger action verb and measurable impact>"
      }
    ],
    "keywords": {
      "present": ["<keyword found>"],
      "missing": ["<important keyword missing for this role>"]
    },
    "atsOptimizationScore": <integer 0-100>,
    "interviewReadiness": "<Low|Medium|High>"
  }
}

Be specific, actionable, and honest. Reference actual content from the resume.`;

  const text = await callGemini(prompt, { temperature: 0.4 });
  return parseGeminiJSON(text);
}

// ─── Exported API ─────────────────────────────────────────────────────────────

/** Analyze the supplied resume text against the user's saved target role. */
export async function analyzeResume(resumeText, userProfile) {
  const targetRole = userProfile?.onboardingData?.targetRole
    || userProfile?.onboardingData?.careerGoal
    || '';

  // Always run the fast algorithmic analysis
  const baseAnalysis = analyzeResumeText(resumeText, targetRole);

  // Enhance with Gemini AI insights if available
  if (GEMINI_AVAILABLE()) {
    try {
      const enhanced = await geminiResumeInsights(resumeText, targetRole);
      return {
        ...baseAnalysis,
        ...enhanced,
      };
    } catch (err) {
      console.error('[Resume] Gemini error, using base analysis:', err.message);
    }
  }

  return baseAnalysis;
}
