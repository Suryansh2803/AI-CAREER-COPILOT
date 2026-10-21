/**
 * Gemini AI Client
 * Central wrapper for all Google Gemini API calls.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

const API_KEY = () => process.env.GEMINI_API_KEY;
export const GEMINI_AVAILABLE = () => Boolean(process.env.GEMINI_API_KEY);

let genAI = null;

function getClient() {
  const key = API_KEY();
  if (!genAI && key) {
    genAI = new GoogleGenerativeAI(key);
  }
  return genAI;
}

/**
 * Call Gemini with a text prompt.
 * @param {string} prompt
 * @param {object} [opts]
 * @param {string} [opts.model] - Gemini model name (default: gemini-1.5-flash)
 * @param {number} [opts.temperature] - Sampling temperature 0-1
 * @returns {Promise<string>} Raw text response
 */
export async function callGemini(prompt, { model = 'gemini-2.5-flash', temperature = 0.7 } = {}) {
  const client = getClient();
  if (!client) throw new Error('Gemini API key not configured');

  const generativeModel = client.getGenerativeModel({
    model,
    generationConfig: { temperature, maxOutputTokens: 2048 },
  });

  const result = await generativeModel.generateContent(prompt);
  const response = result.response;
  return response.text();
}

/**
 * Parse JSON from Gemini response, stripping markdown code fences if present.
 * @param {string} text
 * @returns {unknown}
 */
export function parseGeminiJSON(text) {
  // Strip ```json ... ``` or ``` ... ``` fences
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleaned);
}
