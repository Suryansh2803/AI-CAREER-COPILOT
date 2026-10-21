/**
 * AI Service — Interview Engine
 * Uses Gemini AI for answer evaluation when available, falls back to algorithmic scoring.
 */

import {
  evaluateInterviewAnswer as algorithmicEvaluate,
  getInterviewQuestionSet,
  summarizeInterview,
} from '../../shared/interviewEngine.js';
import { callGemini, parseGeminiJSON, GEMINI_AVAILABLE } from './geminiClient.js';

// ─── Gemini-enhanced Answer Evaluation ──────────────────────────────────────

async function geminiEvaluateAnswer(question, answer) {
  const text = String(answer || '').trim();
  if (!text) return algorithmicEvaluate(question, answer);

  const prompt = `You are an expert technical interviewer evaluating a candidate's answer.

Question: "${question.question}"
Topic: ${question.topic || 'General'}
Difficulty: ${question.difficulty || 'Medium'}
Key concepts expected: ${JSON.stringify(question.keyPoints || [])}

Candidate's answer: "${text}"

Evaluate the answer and return ONLY a JSON object with this exact structure:
{
  "score": <integer 0-100>,
  "scores": {
    "technicalAccuracy": <integer 0-100>,
    "communication": <integer 0-100>,
    "clarity": <integer 0-100>,
    "overall": <integer 0-100>
  },
  "matchedPoints": ["<concept covered>"],
  "strengths": ["<specific strength 1>", "<specific strength 2>"],
  "weaknesses": ["<specific weakness 1>"],
  "improvements": ["<specific improvement suggestion>"],
  "feedback": "<1-2 sentence overall feedback>",
  "modelAnswer": "<brief model answer or key points the ideal answer should include>"
}

Be specific and constructive. Base technical accuracy on factual correctness, not just keyword matching.`;

  const responseText = await callGemini(prompt, { temperature: 0.3 });
  const result = parseGeminiJSON(responseText);

  // Ensure model answer falls back to stored sample answer if Gemini doesn't provide one
  if (!result.modelAnswer && question.sampleAnswer) {
    result.modelAnswer = question.sampleAnswer;
  }

  return result;
}

// ─── Exported API ─────────────────────────────────────────────────────────────

export function getInterviewQuestions(type, difficulty, count = 10, role = 'SDE') {
  return getInterviewQuestionSet(role, type, difficulty, count);
}

export async function evaluateAnswer(question, answer) {
  if (GEMINI_AVAILABLE()) {
    try {
      return await geminiEvaluateAnswer(question, answer);
    } catch (err) {
      console.error('[Interview] Gemini evaluation error, falling back:', err.message);
    }
  }
  return algorithmicEvaluate(question, answer);
}

export async function generateInterviewFeedback(interviewQuestions) {
  return summarizeInterview(interviewQuestions);
}
