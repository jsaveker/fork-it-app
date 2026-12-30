import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../workers/session-api.mjs';

function fixture() {
  const records = new Map();
  const reads = [];
  const writes = [];
  const env = {
    SESSIONS_KV: {
      async get(key) {
        reads.push(key);
        return records.get(key);
      },
      async put(key, value, options) {
        writes.push(options);
        records.set(key, value);
      },
      async delete(key) { records.delete(key); },
    },
  };
  function call(path, method = 'GET', body) {
    return worker.fetch(new Request('https://example.invalid' + path, {
      method, body: JSON.stringify(body),
    }), env);
  }
  return { env, records, reads, writes, call };
}

const restaurant = { id: 'a', name: 'Lunch' };
const vote = { restaurantId: restaurant.id, userId: 'voter', isUpvote: true };

test('the legacy Worker also restricts cross-origin access', async () => {
  const { env } = fixture();
  const preflight = origin => worker.fetch(new Request('https://api.example.invalid/sessions', {
    method: 'OPTIONS', headers: { origin },
  }), env);
  const allowed = await preflight('https://fork-it.cc');
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), 'https://fork-it.cc');
  assert.equal((await preflight('https://other.invalid')).status, 403);
});

test('a valid shared session supports edits, votes and deletion with bounded storage', async () => {
  const { call, writes } = fixture();
  const { id } = await (await call('/sessions', 'POST', { name: 'Group' })).json();
  const path = '/sessions/' + id;
  assert.equal((await call(path, 'PUT', { name: 'Group 2' })).status, 200);
  assert.equal((await call('/add-restaurant', 'POST', { sessionId: id, restaurant })).status, 200);
  assert.equal((await call('/vote', 'POST', { sessionId: id, ...vote })).status, 200);
  const response = await call(path);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const session = await response.json();
  assert.equal(session.name, 'Group 2');
  assert.deepEqual(session.restaurants, [restaurant]);
  assert.deepEqual(session.votes[0].upvotes, [vote.userId]);
  assert.equal(writes.length, 4);
  for (const { expiration } of writes) {
    assert.ok(expiration > Date.now() / 1000);
    assert.ok(expiration <= Math.ceil(session.expires / 1000));
  }
  assert.equal((await call(path, 'DELETE')).status, 200);
  assert.equal((await call(path)).status, 404);
});

test('no namespace listing or access to non-session keys via path or body', async () => {
  const { call, reads, records } = fixture();
  records.set('options', '[]');
  assert.equal((await call('/sessions')).status, 404);
  const id = crypto.randomUUID();
  for (const key of ['options', 'session:' + id, id + '/extra', id + '%2Fextra']) {
    const path = '/sessions/' + key;
    assert.equal((await call(path)).status, 404);
    assert.equal((await call(path, 'PUT', { name: 'change' })).status, 404);
    assert.equal((await call(path, 'DELETE')).status, 404);
  }
  for (const sessionId of ['options', 'session:' + id, [id]]) {
    assert.equal((await call('/vote', 'POST', { sessionId, ...vote })).status, 404);
    assert.equal((await call('/add-restaurant', 'POST', { sessionId, restaurant })).status, 404);
  }
  assert.deepEqual(reads, []);
  assert.equal(records.get('options'), '[]');
});

test('expired or mismatched records cannot be read, renewed, voted on or deleted', async () => {
  const { call, records, writes } = fixture();
  const sessionId = crypto.randomUUID();
  const path = '/sessions/' + sessionId;
  for (const record of [
    { id: sessionId, expires: Date.now() - 1 },
    { id: crypto.randomUUID(), expires: Date.now() + 10000 },
    { id: sessionId },
  ]) {
    records.set(sessionId, JSON.stringify({ ...record, restaurants: [], votes: [] }));
    assert.equal((await call(path)).status, 404);
    assert.equal((await call(path, 'PUT', { name: 'change' })).status, 404);
    assert.equal((await call('/vote', 'POST', { sessionId, ...vote })).status, 404);
    assert.equal((await call('/add-restaurant', 'POST', { sessionId, restaurant })).status, 404);
    assert.equal((await call(path, 'DELETE')).status, 404);
    assert.ok(records.has(sessionId));
  }
  assert.deepEqual(writes, []);
});

test('proxy routes require opt-in, encode inputs and hide upstream errors', async t => {
  const { call, env } = fixture();
  env.GOOGLE_PLACES_API_KEY = 'fixture';
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(new URL(url));
    return new Response('upstream diagnostic', { status: 500 });
  });
  const nearby = { latitude: 1, longitude: 2, radius: 100 };
  for (const path of ['/geocode?zipCode=12345', '/autocomplete?input=cafe', '/restaurants?lat=1&lng=2']) {
    assert.equal((await call(path)).status, 404);
  }
  assert.equal((await call('/places/nearby', 'POST', nearby)).status, 404);
  assert.equal(requests.length, 0);
  env.ENABLE_LEGACY_GOOGLE_PROXY = 'true';
  await call('/geocode?zipCode=12345%26other%3Dvalue');
  await call('/restaurants?lat=1&lng=2&radius=100%26other%3Dvalue');
  const response = await call('/places/nearby', 'POST', nearby);
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /upstream diagnostic/);
  assert.equal(requests[0].searchParams.get('address'), '12345&other=value');
  assert.equal(requests[1].searchParams.get('radius'), '100&other=value');
});
