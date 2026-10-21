import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '../../.env') });

import { callGemini, parseGeminiJSON, GEMINI_AVAILABLE } from '../services/geminiClient.js';

console.log('\n🧪 Testing Gemini AI integration...');
console.log('   Key available:', GEMINI_AVAILABLE());
console.log('   Key prefix:', process.env.GEMINI_API_KEY?.slice(0, 10));

if (!GEMINI_AVAILABLE()) {
  console.error('❌ GEMINI_API_KEY not found in environment');
  process.exit(1);
}

console.log('\n1️⃣  Mentor Chat...');
const mentorResp = await callGemini(
  'You are a career mentor. In 2 sentences, give motivational advice to a CS student.',
  { temperature: 0.8 }
);
console.log('   ✅', mentorResp.trim().slice(0, 140));

console.log('\n2️⃣  Career Analysis (JSON)...');
const careerJson = await callGemini(
  'Return ONLY valid JSON (no markdown): { "readinessScore": 75, "status": "On Track", "strengths": ["DSA"] }',
  { temperature: 0.1 }
);
const career = parseGeminiJSON(careerJson);
console.log('   ✅ Parsed:', JSON.stringify(career));

console.log('\n3️⃣  Daily Planner (JSON array)...');
const planJson = await callGemini(
  'Return ONLY a JSON array (no markdown) with exactly 2 tasks: [{"title":"Solve DSA","category":"DSA","duration":"1 hour","xpReward":20,"completed":false},{"title":"Read docs","category":"CS Fundamentals","duration":"30 min","xpReward":10,"completed":false}]',
  { temperature: 0.1 }
);
const plan = parseGeminiJSON(planJson);
console.log('   ✅ Tasks count:', plan.length, '| First:', plan[0]?.title);

console.log('\n4️⃣  Interview Evaluation (JSON)...');
const evalJson = await callGemini(
  'Return ONLY this JSON object exactly as-is (no changes, no markdown): {"score":82,"scores":{"technicalAccuracy":85,"communication":78,"clarity":84,"overall":82},"strengths":["Good LIFO definition"],"weaknesses":[],"improvements":["Add push/pop example"],"feedback":"Solid concise answer.","modelAnswer":"Stack is LIFO."}',
  { temperature: 0.0 }
);
const evalResult = parseGeminiJSON(evalJson);
console.log('   ✅ Score:', evalResult.score, '| Feedback:', evalResult.feedback);

console.log('\n🎉 ALL TESTS PASSED — Gemini 2.5 Flash is fully operational!\n');
