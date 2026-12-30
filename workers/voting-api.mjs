import { handleRoom } from './rooms.mjs';
export { GameRoom } from './rooms.mjs';

const DAY = 24 * 60 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const isId = value => typeof value === 'string' && UUID.test(value);
const isName = value => typeof value === 'string' && value.trim() && value.length <= 100;

// Bound streamed requests as well as those with a Content-Length header.
async function readBody(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return null;
  }
  if (!request.body) return null;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    for await (const chunk of request.body) {
      size += chunk.byteLength;
      if (size > 32768) return null;
      text += decoder.decode(chunk, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return null;
  }
}

async function readPoll(kv, id) {
  const raw = await kv.get(`session:${id}`);
  if (!raw) return null;
  const poll = JSON.parse(raw);
  if (poll.id !== id) return null;

  // Pre-upgrade links used a global list. It is now read-only. Discard
  // malformed legacy choices, unknown counters and individual vote selections.
  if (poll.options === undefined && poll.expires === undefined) {
    const options = JSON.parse(await kv.get('options') || '[]');
    poll.options = options.filter(o => isId(o?.id) && isName(o.name))
      .map(({ id, name }) => ({ id, name }));
    poll.voters = Object.fromEntries(Object.keys(poll.voters).filter(isId).map(key => [key, true]));
    poll.votes = Object.fromEntries(poll.options
      .filter(o => Number.isSafeInteger(poll.votes[o.id]) && poll.votes[o.id] > 0)
      .map(o => [o.id, poll.votes[o.id]]));
    poll.expires = Math.ceil(Date.now() / 1000) + DAY;
  }
  if (!Number.isSafeInteger(poll.expires) || poll.expires <= Date.now() / 1000) return null;
  return poll;
}

async function savePoll(kv, poll) {
  // KV requires at least 60 seconds until expiry, even for a last-minute vote.
  const expiration = Math.max(poll.expires, Math.ceil(Date.now() / 1000) + 61);
  await kv.put(`session:${poll.id}`, JSON.stringify(poll), { expiration });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
    const json = (data, status = 200) => Response.json(data, { status, headers });
    const isRoom = url.pathname === '/sessions/rooms' || url.pathname.startsWith('/sessions/rooms/');
    if (origin) {
      if (origin !== url.origin && (isRoom || origin !== (env.APP_ORIGIN || 'https://fork-it.cc'))) {
        return json({ error: 'Origin not allowed' }, 403);
      }
      headers['Access-Control-Allow-Origin'] = origin;
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: {
        ...headers,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      } });
    }

    const kv = env.SESSIONS_KV;
    const missing = () => json({ error: 'Poll not found' }, 404);
    try {
      if (isRoom) {
        const body = request.method === 'POST' ? await readBody(request) : null;
        return await handleRoom(request, url.pathname, body, env.ROOMS);
      }

      if (url.pathname === '/sessions' && request.method === 'POST') {
        const names = (await readBody(request))?.options;
        if (!Array.isArray(names) || names.length < 1 || names.length > 50 || !names.every(isName)) {
          return json({ error: 'Provide 1–50 options of 1–100 characters each' }, 400);
        }
        const id = crypto.randomUUID();
        const options = names.map(name => ({ id: crypto.randomUUID(), name: name.trim() }));
        await savePoll(kv, { id, options, votes: {}, voters: {}, expires: Math.ceil(Date.now() / 1000) + DAY });
        return json({ id }, 201);
      }

      const match = url.pathname.match(/^\/sessions\/([^/]+)\/(options|results|vote)$/);
      if (!match || !isId(match[1])) return missing();
      const [, id, action] = match;
      if (request.method !== (action === 'vote' ? 'POST' : 'GET')) return missing();

      const ballot = action === 'vote' ? await readBody(request) : null;
      const poll = await readPoll(kv, id);
      if (!poll) return missing();
      if (action === 'options') return json(poll.options);
      if (action === 'results') return json(poll.votes);

      const { optionId, userId } = ballot || {};
      if (!isId(userId) || !isId(optionId) || !poll.options.some(o => o.id === optionId)) {
        return json({ error: 'Invalid ballot' }, 400);
      }
      if (Object.hasOwn(poll.voters, userId)) return json({ error: 'Already voted' }, 409);
      poll.voters[userId] = true;
      poll.votes[optionId] = (poll.votes[optionId] || 0) + 1;
      await savePoll(kv, poll);
      return json({ votes: poll.votes });
    } catch {
      return json({ error: isRoom ? 'Room unavailable. Please try again.' : 'Unable to process poll' }, 500);
    }
  }
};
