import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../workers/voting-api.mjs';

const origin = 'https://play.example.invalid';
const first = { mode: 'hot', question: ' Give up coffee or cheese? ', choices: ['Coffee', 'Cheese'] };
const next = { question: ' Cats or dogs? ', choices: [' Cats ', 'Dogs'] };

function fixture() {
  const records = new Map();
  const env = { SESSIONS_KV: {
    async list({ prefix, limit }) {
      const keys = [...records.keys()].filter(k => k.startsWith(prefix)).sort().slice(0, limit);
      return { keys: keys.map(name => ({ name, metadata: records.get(name).metadata })) };
    },
    async put(key, value, options) {
      assert.ok(!records.has(key), 'each change should have its own key');
      records.set(key, { value, ...options });
    },
    async get(key) { return records.get(key)?.value ?? null; },
  } };
  async function request(path = '', body, player, headers = {}) {
    return worker.fetch(new Request(origin + '/sessions/rooms' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { origin, 'Content-Type': 'application/json', ...(player && { 'X-Fork-Player': player }), ...headers },
      body: JSON.stringify(body),
    }), env);
  }
  async function create(data = first) {
    const created = await request('', data);
    assert.equal(created.status, 201);
    const { code, hostKey } = await created.json();
    assert.match(code, /^[A-Z2-9]{8}$/);
    assert.ok(hostKey);
    const path = '/' + code;
    const get = player => request(path, undefined, player);
    const vote = (player, choice, round = 1) => request(path + '/vote', { round, choice }, player);
    const reveal = (round = 1) => request(path + '/reveal', { round, hostKey });
    const advance = (input = next, round = 1) => request(path + '/next', { ...input, round, hostKey });
    return { path, code, hostKey, get, vote, reveal, advance };
  }
  return { request, create, records, env };
}

test('secret votes are isolated by room and hidden until the host reveals totals', async () => {
  const { create, request } = fixture();
  const { code, vote, get, reveal, advance, path } = await create();
  const other = await create();
  const players = Array.from({ length: 4 }, () => crypto.randomUUID());
  assert.equal((await reveal()).status, 409);
  const votes = await Promise.all(players.map((id, i) => vote(id, i === 3 ? 1 : 0)));
  for (const vote of votes) {
    assert.equal(vote.status, 200);
    assert.equal((await vote.json()).results, null);
  }
  assert.equal((await vote(players[0], 1)).status, 409);
  assert.equal((await (await get(players[0])).json()).voted, true);
  const visible = await get();
  assert.equal(visible.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await visible.json(), {
    mode: 'hot', code, question: first.question.trim(), choices: first.choices,
    count: 4, round: 1, results: null, voted: false, state: '',
  });
  assert.equal((await (await other.get()).json()).count, 0);
  assert.equal((await advance()).status, 409);
  assert.equal((await request(path + '/reveal', { round: 1, hostKey: other.hostKey })).status, 403);
  const totals = await (await reveal()).json();
  assert.deepEqual(totals.results, [3, 1]);
  assert.equal((await vote(crypto.randomUUID(), 1)).status, 409);
  assert.deepEqual(await (await reveal()).json(), totals);
  assert.deepEqual(await (await get()).json(), totals);
});

test('advancing preserves the room and mode, rejects stale votes and resets each round', async () => {
  const { create, request, records } = fixture();
  const state = JSON.stringify({ title: 'Friday night', choices: ['A', 'B', 'C', 'D'] });
  const { code, path, vote, get, reveal, advance } = await create({ ...first, mode: 'battle', state });
  assert.equal((await (await get()).json()).state, state);
  const id = crypto.randomUUID();
  await vote(id, 1);
  await reveal();
  assert.equal((await request(path + '/next', { ...next, round: 1 })).status, 403);
  assert.equal((await advance({ ...next, state: { invalid: true } })).status, 400);
  const advanced = await advance({ ...next, mode: 'hot', state: 'updated', code: 'INVALID1' });
  assert.deepEqual(await advanced.json(), {
    mode: 'battle', code, state: 'updated', round: 2, count: 0, choices: ['Cats', 'Dogs'],
    question: 'Cats or dogs?', results: null, voted: false,
  });
  assert.equal((await vote(id, 1)).status, 409);
  assert.equal((await reveal()).status, 409);
  assert.equal((await advance()).status, 409);
  for (let round = 2; round <= 11; round++) {
    const open = await (await get(id)).json();
    assert.equal(open.round, round);
    assert.equal(open.voted, false);
    assert.equal((await vote(id, 0, round)).status, 200);
    assert.deepEqual((await (await reveal(round)).json()).results, [1, 0]);
    assert.equal((await advance(next, round)).status, 200);
  }
  assert.equal(new Set([...records.values()].map(r => r.expiration)).size, 1);
});

test('input validation, same-origin requests and bounded ballots', async () => {
  const { create, records, request } = fixture();
  for (const input of [
    { mode: 'other' }, { question: '' }, { question: 'x'.repeat(141) }, { choices: ['a', ' A '] },
    { choices: ['a', ' '] }, { choices: ['a', 1] }, { choices: ['a', 'b', 'c'] },
    { choices: ['a', 'x'.repeat(65)] }, { state: 'x'.repeat(4097) },
  ]) assert.equal((await request('', { ...first, ...input })).status, 400);
  assert.equal((await request('', first, null, { 'Content-Type': 'text/plain' })).status, 400);
  assert.equal((await request('', first, null, { origin: 'https://fork-it.cc' })).status, 403);
  assert.equal((await request('', first, null, { origin: 'https://outside.invalid' })).status, 403);
  assert.equal(records.size, 0);
  const { vote, path } = await create();
  assert.equal((await request('/INVALID!')).status, 404);
  assert.equal((await request(path + '/reveal')).status, 404);
  assert.equal((await vote('__proto__', 0)).status, 400);
  for (const invalid of [undefined, false, 2, '1', [1]]) {
    assert.equal((await vote(crypto.randomUUID(), invalid)).status, 400);
  }
  for (let i = 0; i < 64; i++) assert.equal((await vote(crypto.randomUUID(), 1)).status, 200);
  assert.equal((await vote(crypto.randomUUID(), 1)).status, 409);
});

test('rooms expire even if KV retains records, and errors do not expose storage details', async () => {
  const { create, records, env } = fixture();
  const { get, vote, reveal, advance } = await create();
  const head = [...records.values()][0];
  const room = JSON.parse(head.value);
  const now = Math.floor(Date.now() / 1000);
  assert.ok(room.expires > now && room.expires <= now + 86400);
  assert.equal(head.expiration, room.expires);
  head.value = JSON.stringify({ ...room, expires: now - 1 });
  assert.equal((await get()).status, 404);
  assert.equal((await vote(crypto.randomUUID(), 1)).status, 404);
  assert.equal((await reveal()).status, 404);
  assert.equal((await advance()).status, 404);
  env.SESSIONS_KV.list = async () => { throw new Error('internal data'); };
  const failed = await get();
  assert.equal(failed.status, 500);
  assert.doesNotMatch(await failed.text(), /internal data/);
});
