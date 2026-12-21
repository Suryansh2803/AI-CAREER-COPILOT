import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { once } from 'node:events';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../server/config/database.js';

process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = 'isolated-feature-test-secret';
delete process.env.VERCEL;
delete process.env.GEMINI_API_KEY;
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.GOOGLE_CLIENT_SECRET;

let mongo, server, origin;
before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  await connectDB();
  const { default: app } = await import('../server/app.js');
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  await disconnectDB();
  await mongo?.stop();
});

function client(token) {
  return async (method, path, body, status = 200) => {
    const response = await fetch(origin + '/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, status, method + ' ' + path + ': ' + (data.error || response.status));
    return data;
  };
}

const survey = { targetRole: 'Backend Engineer', skills: ['Python', 'SQL'], studyHours: '2 hours' };
async function member(name) {
  const { token } = await client()('POST', '/auth/register', {
    name, email: name + '@example.com', password: 'test-password',
  }, 201);
  return client(token);
}

test('onboarding, profile and skill changes persist across reads', async () => {
  const api = await member('profile');
  const saved = await api('PUT', '/auth/onboarding', survey);
  assert.equal(saved.user.onboardingCompleted, true);
  assert.equal((await api('GET', '/profile')).profile.targetRole, survey.targetRole);
  await api('PUT', '/profile', { targetRole: 'Data Engineer' });
  assert.equal((await api('GET', '/auth/me')).user.onboardingData.targetRole, 'Data Engineer');
  const { skill } = await api('POST', '/skills', { name: 'Docker', level: 60, isGap: true }, 201);
  assert.ok((await api('GET', '/skills/gaps')).gaps.some(item => item._id === skill._id));
  await api('PUT', '/skills/' + skill._id, { level: 75 });
  assert.equal((await api('GET', '/skills')).skills.find(item => item._id === skill._id).level, 75);
  await api('DELETE', '/skills/' + skill._id);
  assert.ok(!(await api('GET', '/skills')).skills.some(item => item._id === skill._id));
});

test('career assessment, simulator, skill gaps and mentor', async () => {
  const api = await member('career');
  assert.equal((await api('GET', '/career/assessment')).assessment, null);
  await api('PUT', '/auth/onboarding', survey);
  const { assessment } = await api('POST', '/career/refresh', {});
  assert.equal((await api('GET', '/career/assessment')).assessment._id, assessment._id);
  const { simulation } = await api('POST', '/career/simulate', { currentScore: 50, selectedActions: ['nodejs'] });
  assert.equal(simulation.projectedScore, 54);
  assert.ok((await api('POST', '/career/skill-gaps', survey)).gaps);
  assert.ok((await api('GET', '/mentor/suggestions')).suggestions.some(text => text.includes(survey.targetRole)));
  assert.ok((await api('POST', '/mentor/chat', { message: 'What should I study today?' })).response.message.includes(survey.targetRole));
  assert.ok((await api('POST', '/mentor/chat', { message: 'Am I ready?' })).response.message.includes(assessment.readinessScore + '/100'));
  await api('POST', '/mentor/chat', { message: ' ' }, 400);
});

test('roadmap, daily plan, XP, streak and badges stay consistent after task updates', async () => {
  const api = await member('planner');
  assert.equal((await api('GET', '/planner/today')).plan, null);
  const { roadmap } = await api('POST', '/roadmap/generate', survey, 201);
  const taskPath = '/roadmap/' + roadmap._id + '/task/0/0';
  await api('PUT', taskPath, { status: 'completed' });
  assert.equal((await api('GET', '/roadmap')).roadmap.weeks[0].tasks[0].status, 'completed');
  assert.equal((await api('GET', '/roadmap/history')).roadmaps[0]._id, roadmap._id);
  const xp = async () => (await api('GET', '/progress')).progress.totalXP;
  const baseline = await xp();
  assert.ok(baseline > 0);
  await api('PUT', taskPath, { status: 'completed' });
  assert.equal(await xp(), baseline);
  const { plan } = await api('POST', '/planner/generate', { availableHours: 2 });
  assert.ok(plan.tasks.length);
  await api('PUT', '/planner/task/0');
  assert.equal((await api('GET', '/planner/today')).plan.tasks[0].completed, true);
  assert.ok(await xp() > baseline);
  await api('PUT', '/planner/task/0');
  assert.equal(await xp(), baseline);
  await api('POST', '/progress/xp', { amount: 5 });
  await api('POST', '/progress/xp', { amount: 0 });
  assert.equal(await xp(), baseline + 5);
  const streak = await api('POST', '/progress/streak', {});
  assert.equal(streak.progress.streak.current, 1);
  assert.ok((await api('GET', '/progress/badges')).badges.length);
});

test('resume and job analyses can be retrieved and exported', async () => {
  const api = await member('analysis');
  await api('PUT', '/auth/onboarding', survey);
  for (const [path, payload, historyKey, score] of [
    ['resume', { fileName: 'sample.txt', resumeText: 'Experience: Built Python and SQL pipelines that reduced processing time by 30%. Skills: Python, SQL.' }, 'resumes', 'atsScore'],
    ['jobs', { jobDescription: 'Backend Engineer. Required skills: Python, SQL and Docker. Develop APIs and maintain databases.' }, 'jobs', 'matchScore'],
  ]) {
    await api('POST', '/' + path + '/analyze', {}, 400);
    const { analysis } = await api('POST', '/' + path + '/analyze', payload, 201);
    assert.ok(Number.isFinite(analysis[score]));
    const details = await api('GET', '/' + path + '/' + analysis._id);
    assert.equal(details.analysis[score], analysis[score]);
    assert.equal((await api('GET', '/' + path + '/history'))[historyKey][0]._id, analysis._id);
    assert.equal((await api('GET', '/auth/export')).data[historyKey][0]._id, analysis._id);
  }
});

test('mock interview questions, answer feedback, results and history', async () => {
  const api = await member('interview');
  const { interview } = await api('POST', '/interview/start', { role: 'SDE', count: 3 }, 201);
  assert.equal(interview.questions.length, 3);
  const path = '/interview/' + interview._id;
  await api('POST', path + '/answer', { questionIndex: 4, answer: 'Example' }, 400);
  const { evaluation } = await api('POST', path + '/answer', { questionIndex: 0, answer: 'I would start with a small example and measure the time and space complexity.' });
  assert.ok(Number.isFinite(evaluation.score));
  const completed = await api('POST', path + '/complete', {});
  assert.equal(completed.interview.answeredCount, 1);
  assert.equal((await api('GET', '/interview/history')).interviews[0].status, 'completed');
});

test('account settings, password change, logout and deletion', async () => {
  const api = await member('settings');
  await api('PUT', '/auth/me', { name: 'Updated Member' });
  assert.equal((await api('GET', '/auth/me')).user.name, 'Updated Member');
  await api('PUT', '/auth/password', { currentPassword: 'test-password', newPassword: 'new-test-password' });
  const credentials = { email: 'settings@example.com', password: 'test-password' };
  await client()('POST', '/auth/login', credentials, 401);
  await client()('POST', '/auth/login', { ...credentials, password: 'new-test-password' });
  await api('POST', '/auth/logout');
  await api('DELETE', '/auth/me');
  await api('GET', '/auth/me', undefined, 401);
});

test('Google sign-in reports unavailable when credentials are absent', async () => {
  await client()('GET', '/auth/google', undefined, 503);
  await client()('GET', '/auth/google/callback', undefined, 503);
});
