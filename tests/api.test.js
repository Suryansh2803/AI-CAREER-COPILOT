import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { once } from 'node:events';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../server/config/database.js';
import User from '../server/models/User.js';
import { seed } from '../server/utils/seed.js';

process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = 'integration-test-key-used-in-this-process-only';
process.env.CLIENT_URL = 'https://copilot.example';
delete process.env.VERCEL;
delete process.env.MONGODB_URI;

let server;
let origin;
let mongo;

before(async () => {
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

test('liveness works during a database outage and readiness returns 503', async () => {
  assert.equal((await fetch(origin + '/api/health')).status, 200);
  assert.equal((await fetch(origin + '/api/ready')).status, 503);
  await assert.rejects(connectDB(), /MONGODB_URI/);
  await assert.rejects(seed(), /local development/);
});

test('credentialed CORS accepts the configured production origin', async () => {
  for (const [requestOrigin, expected] of [
    [process.env.CLIENT_URL, process.env.CLIENT_URL],
    ['https://unrelated.vercel.app', null],
    ['http://localhost:5180', null],
  ]) {
    const response = await fetch(origin + '/api/health', { headers: { Origin: requestOrigin } });
    assert.equal(response.headers.get('access-control-allow-origin'), expected);
  }
});

test('malformed JSON receives a usable client error', async () => {
  const response = await fetch(origin + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Invalid JSON body' });
});

test('readiness recovers and a new user can register, sign in and load their account', async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  assert.equal((await fetch(origin + '/api/ready')).status, 200);
  assert.equal(await User.countDocuments(), 0);
  const credentials = { email: 'member@example.com', password: 'example-password' };
  const post = (path, body) => fetch(origin + '/api/auth/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  assert.equal((await post('register', { ...credentials, name: 'Test Member' })).status, 201);
  const login = await post('login', credentials);
  assert.equal(login.status, 200);
  const { token } = await login.json();
  assert.equal((await fetch(origin + '/api/auth/me')).status, 401);
  const response = await fetch(origin + '/api/auth/me', { headers: { Authorization: 'Bearer ' + token } });
  assert.equal(response.status, 200);
  const { user } = await response.json();
  assert.equal(user.email, credentials.email);
  assert.equal(user.password, undefined);

  process.env.NODE_ENV = 'development';
  try {
    const demo = await seed();
    assert.equal(String((await seed())._id), String(demo._id));
    assert.equal(await User.countDocuments(), 2);
    assert.ok(await User.exists({ email: credentials.email }));
  } finally {
    process.env.NODE_ENV = 'production';
  }
});
