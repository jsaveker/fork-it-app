// Room state lives apart from the legacy polls in the same namespace. Each
// round, ballot and reveal gets its own key so concurrent friends don't have
// to read, increment and rewrite the same counters.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROUNDS = 999;
const MAX_PLAYERS = 64;
const PLAYER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function randomCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => ALPHABET[byte % 32]).join('');
}

function readRound({ question, choices, state = '' }) {
  if (typeof question !== 'string' || question.length > 140 || !question.trim()
    || !Array.isArray(choices) || choices.length !== 2
    || !choices.every(c => typeof c === 'string' && c.trim() && c.length <= 64)
    || choices[0].trim().toLowerCase() === choices[1].trim().toLowerCase()
    || typeof state !== 'string' || state.length > 4096) return null;
  return { question: question.trim(), choices: choices.map(c => c.trim()), state };
}

function deadline(expires) {
  // KV requires at least a minute of remaining life. The room itself always
  // becomes inaccessible at the original deadline, including for late votes.
  return Math.max(expires, Math.ceil(Date.now() / 1000) + 61);
}

async function startRound(kv, room) {
  // KV lists lexically. Reverse numbering brings the newest round to the
  // front, followed by its reveal and ballots, without a mutable index key.
  const key = `play:${room.code}:${String(MAX_ROUNDS - room.round).padStart(3, '0')}`;
  await kv.put(key, JSON.stringify(room), { expiration: deadline(room.expires) });
}

async function currentRound(kv, code) {
  const prefix = `play:${code}:`;
  // Leave room for the descriptor, reveal and concurrent votes at capacity.
  const { keys: [head, ...entries] } = await kv.list({ prefix, limit: 2 * MAX_PLAYERS + 2 });
  if (!head || head.name.length !== prefix.length + 3) return null;
  const record = JSON.parse(await kv.get(head.name));
  if (!record || record.expires <= Date.now() / 1000) return null;

  const key = head.name + ':';
  const results = entries.find(e => e.name === key + 'results')?.metadata.results ?? null;
  const ballots = entries.filter(e => e.name.startsWith(key + 'vote:'));
  return { key, record, results, ballots };
}

export async function handleRoom(request, path, body, kv, json) {
  const fail = (error, status = 400) => json({ error }, status);
  const missing = () => fail('Room not found. Check the code or start a new game.', 404);
  const post = request.method === 'POST';
  if (post && !body) return fail('A JSON request is required.');

  if (path === '/sessions/rooms' && post) {
    const input = readRound(body);
    if (!input || !['hot', 'battle'].includes(body.mode)) return fail('Enter a question and two different choices.');
    const code = randomCode();
    const existing = await kv.list({ prefix: `play:${code}:`, limit: 1 });
    if (existing.keys.length) return fail('Please try creating the room again.', 409);
    const hostKey = crypto.randomUUID();
    const expires = Math.floor(Date.now() / 1000) + 86400;
    await startRound(kv, { code, hostKey, expires, mode: body.mode, round: 1, ...input });
    return json({ code, hostKey }, 201);
  }

  const route = path.match(/^\/sessions\/rooms\/([A-Z2-9]{8})(?:\/(vote|reveal|next))?$/);
  if (!route || request.method !== (route[2] ? 'POST' : 'GET')) return missing();
  const [, code, action] = route;
  const snapshot = await currentRound(kv, code);
  if (!snapshot) return missing();
  const { key, record, results, ballots } = snapshot;
  const { hostKey, expires, ...room } = record;
  const player = request.headers.get('X-Fork-Player');
  const ballot = key + 'vote:' + player;
  const voted = ballots.some(e => e.name === ballot);
  const count = results ? results[0] + results[1] : ballots.length;
  const visible = { ...room, count, results, voted };
  if (!action) return json(visible);
  if (body.round !== room.round) return fail('The round has changed. Refresh to catch up.', 409);

  const expiration = deadline(expires);
  if (action === 'vote') {
    if (!PLAYER_ID.test(player) || ![0, 1].includes(body.choice)) return fail('Invalid vote.');
    if (results) return fail('Voting has closed for this round.', 409);
    if (voted) return fail('Your vote is already locked in.', 409);
    if (count >= MAX_PLAYERS) return fail('This round is full.', 409);
    await kv.put(ballot, '1', { expiration, metadata: { choice: body.choice } });
    return json({ ...visible, count: count + 1, voted: true });
  }

  if (body.hostKey !== hostKey) return fail('Only the host can do this.', 403);
  if (action === 'reveal') {
    if (results) return json(visible);
    if (!count) return fail('Wait for at least one vote.', 409);
    const totals = [0, 0];
    for (const { metadata } of ballots) totals[metadata.choice]++;
    // A late vote reaching another location cannot alter this snapshot.
    await kv.put(key + 'results', '1', { expiration, metadata: { results: totals } });
    return json({ ...visible, results: totals });
  }

  if (!results) return fail('Reveal the votes first.', 409);
  if (room.round >= MAX_ROUNDS) return fail('Start a new room to keep playing.', 409);
  const input = readRound(body);
  if (!input) return fail('Enter a question and two different choices.');
  const next = { ...room, ...input, round: room.round + 1 };
  await startRound(kv, { ...next, hostKey, expires });
  return json({ ...next, count: 0, results: null, voted: false });
}
