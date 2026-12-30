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

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}
const fail = (error, status = 400) => json({ error }, status);
const missing = () => fail('Room not found. Check the code or start a new game.', 404);

// Only the outer Worker can invoke a room. Forward a bounded message once
// method, origin, payload size and path have been checked.
export function handleRoom(request, path, body, namespace) {
  const post = request.method === 'POST';
  if (post && !body) return fail('A JSON request is required.');
  const create = path === '/sessions/rooms' && post;
  const route = path.match(/^\/sessions\/rooms\/([A-Z2-9]{8})(?:\/(vote|reveal|next))?$/);
  if (!create && (!route || request.method !== (route[2] ? 'POST' : 'GET'))) return missing();
  if (create && (!readRound(body) || !['hot', 'battle'].includes(body.mode))) {
    return fail('Enter a question and two different choices.');
  }
  const code = create ? randomCode() : route[1];
  const action = create ? 'create' : route[2];
  const player = request.headers.get('X-Fork-Player');
  const room = namespace.get(namespace.idFromName(code));
  return room.fetch(new Request(request.url, {
    method: 'POST',
    body: JSON.stringify({ code, action, player, body }),
  }));
}

// One SQLite-backed Durable Object per room. The storage input gate serializes
// a read followed by a write. Never await external I/O between the two.
export class GameRoom {
  constructor(ctx) {
    this.storage = ctx.storage;
  }

  async alarm() {
    await this.storage.deleteAll();
  }

  async fetch(request) {
    const { code, action, player, body } = await request.json();
    const current = await this.storage.get('room');
    if (action === 'create') {
      if (current) return fail('Please try creating the room again.', 409);
      const hostKey = crypto.randomUUID();
      const expires = Date.now() + 86400000;
      await this.storage.setAlarm(expires);
      await this.storage.put('room', {
        code, hostKey, expires, mode: body.mode, round: 1, ...readRound(body),
        voters: [], totals: [0, 0], revealed: false,
      });
      return json({ code, hostKey }, 201);
    }

    if (!current || current.expires <= Date.now()) return missing();
    const { hostKey, expires, voters, totals, revealed, ...room } = current;
    const voted = voters.includes(player);
    const count = voters.length;
    const visible = { ...room, count, results: revealed ? totals : null, voted };
    if (!action) return json(visible);
    if (body.round !== room.round) return fail('The round has changed. Refresh to catch up.', 409);

    if (action === 'vote') {
      if (!PLAYER_ID.test(player) || ![0, 1].includes(body.choice)) return fail('Invalid vote.');
      if (revealed) return fail('Voting has closed for this round.', 409);
      if (voted) return fail('Your vote is already locked in.', 409);
      if (count >= MAX_PLAYERS) return fail('This round is full.', 409);
      // Retain aggregate counts and participation, never a person's selection.
      totals[body.choice]++;
      voters.push(player);
      await this.storage.put('room', current);
      return json({ ...visible, count: count + 1, voted: true });
    }

    if (body.hostKey !== hostKey) return fail('Only the host can do this.', 403);
    if (action === 'reveal') {
      if (revealed) return json(visible);
      if (!count) return fail('Wait for at least one vote.', 409);
      await this.storage.put('room', { ...current, revealed: true });
      return json({ ...visible, results: totals });
    }

    if (!revealed) return fail('Reveal the votes first.', 409);
    if (room.round >= MAX_ROUNDS) return fail('Start a new room to keep playing.', 409);
    const input = readRound(body);
    if (!input) return fail('Enter a question and two different choices.');
    const next = { ...room, ...input, round: room.round + 1 };
    await this.storage.put('room', { ...next, hostKey, expires, voters: [], totals: [0, 0], revealed: false });
    return json({ ...next, count: 0, results: null, voted: false });
  }
}
