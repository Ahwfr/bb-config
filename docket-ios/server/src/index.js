import { Team } from './team.js';
import { Quota } from './quota.js';
export { Team, Quota };

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(8));
  let s = ''; for (let i = 0; i < 8; i++) s += ALPHABET[b[i] % ALPHABET.length];
  return s;
}
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const validCode = (c) => c.length === 8 && [...c].every((ch) => ALPHABET.indexOf(ch) >= 0);

function teamStub(env, code) { return env.TEAM.get(env.TEAM.idFromName('team:' + code)); }
const inner = (path, body) => new Request('https://team' + path, { method: 'POST', body: JSON.stringify(body || {}) });

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, GET, HEAD, OPTIONS', 'access-control-max-age': '86400' };

export default {
  // The phone apps carry their own copy of the page, so the API answers other origins too.
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/') && request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const r = await route(request, env);
    if (!url.pathname.startsWith('/api/') || r.status === 101 || r.webSocket) return r;
    const h = new Headers(r.headers); for (const k in CORS) h.set(k, CORS[k]);
    return new Response(r.body, { status: r.status, headers: h });
  },
};

const route = (async (request, env) => {
    const url = new URL(request.url);
    const p = url.pathname;
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(request);

    if (p === '/api/ping') return json({ ok: true });

    if (p === '/api/ws') {
      const code = normCode(url.searchParams.get('code'));
      if (!validCode(code)) return new Response('bad code', { status: 400 });
      const u = new URL('https://team/ws'); u.search = url.search;
      return teamStub(env, code).fetch(new Request(u, request));
    }

    // Uploaded pictures and videos (the raw file is the body; the Worker never holds it in memory).
    if (p.indexOf('/api/media/') === 0 && (request.method === 'GET' || request.method === 'HEAD')) {
      const parts = p.split('/'); // '', 'api', 'media', code, id
      const code = normCode(parts[3]); const id = String(parts[4] || '');
      if (!validCode(code) || !/^m[a-z0-9]{10,40}$/.test(id)) return new Response('Not found', { status: 404 });
      const u = new URL('https://team/mediaget'); u.searchParams.set('id', id); if (new URL(request.url).searchParams.get('dl') === '1') u.searchParams.set('dl', '1');
      return teamStub(env, code).fetch(new Request(u, { method: request.method, headers: request.headers }));
    }
    if ((p === '/api/media/start' || p === '/api/media/part' || p === '/api/media/finish' || p === '/api/media/abort') && request.method === 'POST') {
      const code = normCode(url.searchParams.get('code'));
      if (!validCode(code)) return json({ error: 'That code does not look right.' }, 400);
      const u = new URL('https://team/media' + p.slice('/api/media/'.length));
      for (const k of ['uid', 'token', 'type', 'name', 'size', 'id', 'n']) u.searchParams.set(k, url.searchParams.get(k) || '');
      return teamStub(env, code).fetch(new Request(u, { method: 'POST', headers: { 'content-length': request.headers.get('content-length') || '0' }, body: p === '/api/media/part' ? request.body : null }));
    }
    if (p === '/api/media' && request.method === 'POST') {
      const code = normCode(url.searchParams.get('code'));
      if (!validCode(code)) return json({ error: 'That code does not look right.' }, 400);
      const u = new URL('https://team/mediaput');
      for (const k of ['uid', 'token', 'type', 'name']) u.searchParams.set(k, url.searchParams.get(k) || '');
      return teamStub(env, code).fetch(new Request(u, { method: 'POST', headers: { 'content-length': request.headers.get('content-length') || '0' }, body: request.body }));
    }

    if (request.method !== 'POST') return json({ error: 'POST only' }, 405);
    let body; try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400); }

    if (p === '/api/team') {
      for (let i = 0; i < 5; i++) {
        const code = newCode();
        const r = await teamStub(env, code).fetch(inner('/create', body));
        if (r.status === 409) continue;
        const out = await r.json();
        return json(r.ok ? { code, ...out } : out, r.status);
      }
      return json({ error: 'Could not make a code, try again.' }, 500);
    }

    const code = normCode(body.code);
    if (!validCode(code)) return json({ error: 'That code does not look right.' }, 400);

    if (p === '/api/join') {
      const r = await teamStub(env, code).fetch(inner('/join', body));
      const out = await r.json();
      return json(r.ok ? { code, ...out } : out, r.status);
    }
    if (p === '/api/kick' || p === '/api/unban' || p === '/api/bans') {
      const r = await teamStub(env, code).fetch(inner(p.slice(4), body));
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    if (p === '/api/usage') {
      const r = await teamStub(env, code).fetch(inner('/usage', body));
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    if (p === '/api/notes' || p === '/api/push/key' || p === '/api/push/sub' || p === '/api/push/unsub') {
      const inn = { '/api/notes': '/notes', '/api/push/key': '/pushkey', '/api/push/sub': '/pushsub', '/api/push/unsub': '/pushunsub' }[p];
      const r = await teamStub(env, code).fetch(inner(inn, { ...body, origin: url.origin }));
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    if (p === '/api/state') {
      const r = await teamStub(env, code).fetch(inner('/state', body));
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    if (p === '/api/bridge') {
      // For the Discord bot only: needs the shared key.
      if (!env.BRIDGE_KEY || !safeEqual(request.headers.get('x-bridge-key') || '', env.BRIDGE_KEY)) return json({ error: 'unauthorized' }, 401);
      const r = await teamStub(env, code).fetch(inner('/bridge', body));
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    return json({ error: 'not found' }, 404);
});
