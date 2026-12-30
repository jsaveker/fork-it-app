import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../workers/voting-api.mjs';

function fixture() {
  const records = new Map();
  const deadlines = new Map();
  const env = {
    SESSIONS_KV: {
      async get(key) { return records.get(key) ?? null; },
      async put(key, value, { expiration }) {
        records.set(key, value);
        deadlines.set(key, expiration);
      },
    },
  };
  const call = (path, body, init) => worker.fetch(new Request('https://api.example.invalid' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    ...init,
  }), env);
  async function create(options) {
    const response = await call('/sessions', { options });
    assert.equal(response.status, 201);
    const { id } = await response.json();
    const path = '/sessions/' + id;
    const choices = await (await call(path + '/options')).json();
    return { path, key: 'session:' + id, choices };
  }
  return { call, create, records, deadlines, env };
}

test('each poll freezes its own options and rejects choices from another poll', async () => {
  const { create, call, records } = fixture();
  const first = await create([' Sushi ', 'Tacos']);
  const second = await create(['Soup']);
  assert.deepEqual(first.choices.map(o => o.name), ['Sushi', 'Tacos']);
  const ballot = { userId: crypto.randomUUID(), optionId: second.choices[0].id };
  assert.equal((await call(first.path + '/vote', ballot)).status, 400);
  assert.deepEqual(await (await call(first.path + '/results')).json(), {});
  const path = '/options/' + first.choices[0].id;
  assert.equal((await call('/options', { name: 'Other' })).status, 404);
  assert.equal((await call(path, { name: 'Other' }, { method: 'PUT' })).status, 404);
  assert.equal((await call(path, undefined, { method: 'DELETE' })).status, 404);
  assert.ok(!records.has('options'));
  assert.deepEqual(await (await call(first.path + '/options')).json(), first.choices);
});

test('ballots return totals only and reject duplicate or malformed identities', async () => {
  const { create, call, records } = fixture();
  const { choices, path, key } = await create(['A', 'B']);
  const optionId = choices[0].id;
  const userId = crypto.randomUUID();
  const vote = body => call(path + '/vote', body);
  for (const invalid of [null, 'constructor', '__proto__', [userId]]) {
    assert.equal((await vote({ userId: invalid, optionId })).status, 400);
    assert.equal((await vote({ userId, optionId: invalid })).status, 400);
  }
  const result = await vote({ userId, optionId });
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { votes: { [optionId]: 1 } });
  assert.equal((await vote({ userId, optionId: choices[1].id })).status, 409);
  const other = await vote({ userId: crypto.randomUUID(), optionId });
  assert.deepEqual(await other.json(), { votes: { [optionId]: 2 } });
  const totals = await call(path + '/results');
  assert.equal(totals.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await totals.json(), { [optionId]: 2 });
  assert.deepEqual(Object.values(JSON.parse(records.get(key)).voters), [true, true]);
});

test('old poll links retain valid choices, totals and duplicate checks only', async () => {
  const { records, call } = fixture();
  const id = crypto.randomUUID();
  const optionId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const path = '/sessions/' + id;
  records.set('options', JSON.stringify([
    { id: optionId, name: 'Cafe', privateField: 'hidden' },
    { id: crypto.randomUUID(), name: {} }, { id: 'invalid', name: 'Other' }, null,
  ]));
  records.set('session:' + id, JSON.stringify({
    id, votes: { [optionId]: 1, [crypto.randomUUID()]: 3 }, voters: { [userId]: optionId },
  }));
  assert.deepEqual(await (await call(path + '/options')).json(), [{ id: optionId, name: 'Cafe' }]);
  assert.deepEqual(await (await call(path + '/results')).json(), { [optionId]: 1 });
  assert.equal((await call(path + '/vote', { userId, optionId })).status, 409);
  const result = await call(path + '/vote', { userId: crypto.randomUUID(), optionId });
  assert.deepEqual(await result.json(), { votes: { [optionId]: 2 } });
  assert.equal(JSON.parse(records.get('session:' + id)).voters[userId], true);
});

test('late votes preserve the deadline and expired records stay inaccessible', async () => {
  const { create, call, records, deadlines } = fixture();
  const { path, key, choices } = await create(['Cafe']);
  const poll = JSON.parse(records.get(key));
  assert.equal(deadlines.get(key), poll.expires);
  const now = Math.floor(Date.now() / 1000);
  assert.ok(poll.expires > now && poll.expires <= now + 86401);
  const vote = () => call(path + '/vote', { userId: crypto.randomUUID(), optionId: choices[0].id });
  records.set(key, JSON.stringify({ ...poll, expires: now + 30 }));
  assert.equal((await vote()).status, 200);
  assert.equal(JSON.parse(records.get(key)).expires, now + 30);
  assert.ok(deadlines.get(key) >= now + 60);
  records.set(key, JSON.stringify({ ...poll, expires: now - 1 }));
  assert.equal((await call(path + '/options')).status, 404);
  assert.equal((await call(path + '/results')).status, 404);
  assert.equal((await vote()).status, 404);
});

test('rejects malformed, oversized and non-JSON requests before storage', async () => {
  const { call, create, records } = fixture();
  for (const options of [[], [' '], [null], [{}], ['x'.repeat(101)], Array(51).fill('A')]) {
    assert.equal((await call('/sessions', { options })).status, 400);
  }
  for (const body of ['{', new Uint8Array([255]), ' '.repeat(32768) + '{"options":["A"]}']) {
    assert.equal((await call('/sessions', {}, { body })).status, 400);
  }
  assert.equal((await call('/sessions', { options: ['A'] }, { headers: {} })).status, 400);
  assert.equal(records.size, 0);
  assert.equal((await create(Array(50).fill('x'.repeat(100)))).choices.length, 50);
});

test('CORS allows the app and same-origin requests while rejecting other browser origins', async () => {
  const { call, env } = fixture();
  const preflight = origin => call('/sessions', undefined, { method: 'OPTIONS', headers: { origin } });
  assert.equal((await preflight('https://fork-it.cc')).status, 403);
  const sameOrigin = await preflight('https://api.example.invalid');
  assert.equal(sameOrigin.status, 204);
  assert.equal(sameOrigin.headers.get('access-control-allow-origin'), 'https://api.example.invalid');
  assert.equal(sameOrigin.headers.get('vary'), 'Origin');
  env.APP_ORIGIN = 'https://app.example.invalid';
  assert.equal((await preflight(env.APP_ORIGIN)).status, 204);
  assert.equal((await preflight('https://fork-it.cc')).status, 403);
  const headers = { origin: 'https://outside.invalid', 'content-type': 'application/json' };
  const response = await call('/sessions', { options: ['Cafe'] }, { headers });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('unknown routes and storage failures reveal no internal data', async () => {
  const { call, env } = fixture();
  const path = '/sessions/' + crypto.randomUUID();
  assert.equal((await call(path + '/results')).status, 404);
  env.SESSIONS_KV.get = async () => { throw new Error('internal diagnostic'); };
  assert.equal((await call('/sessions/options/results')).status, 404);
  assert.equal((await call(path + '/results/extra')).status, 404);
  const response = await call(path + '/results');
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /internal diagnostic/);
});
