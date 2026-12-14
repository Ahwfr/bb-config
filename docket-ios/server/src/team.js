import { DurableObject } from 'cloudflare:workers';
import { emptyState, applyOp, addMember, publicState } from './ops.js';
import { makeEvents, prefOk } from './notes.js';
import { newVapid, sendPush } from './webpush.js';

const rand = (n, alphabet) => {
  const b = crypto.getRandomValues(new Uint8Array(n));
  let s = ''; for (let i = 0; i < n; i++) s += alphabet[b[i] % alphabet.length];
  return s;
};
const ID = 'abcdefghijklmnopqrstuvwxyz0123456789';
const CH = 1048576; // media is stored in exactly 1 MiB pieces (the last one may be shorter)
// Any picture or video type is kept as it came. SVG is refused because it can carry scripts.
const mediaMax = (type) => (/^image\/[a-z0-9][a-z0-9.+-]{0,60}$/.test(type) && type !== 'image/svg+xml' ? 20 : /^video\/[a-z0-9][a-z0-9.+-]{0,60}$/.test(type) ? 50 : 0); // max MB
const TEAM_MEDIA_MB = 1000;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });

// One Durable Object per team. It owns the team's data and every connected device.
export class Team extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.data = null; // { st, tokens: {uid: token} }
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async load() {
    if (this.data === null) this.data = (await this.ctx.storage.get('team')) || false;
    return this.data;
  }
  async save() { await this.ctx.storage.put('team', this.data); }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === '/ws') return this.upgrade(request, url);
    if (path === '/mediaput') return this.mediaPut(request, url);
    if (path === '/mediaget') return this.mediaGet(request, url);
    let body = {};
    if (request.method === 'POST') { try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400); } }
    await this.load();
    const now = Date.now();

    if (path === '/create') {
      if (this.data) return json({ error: 'exists' }, 409);
      const st = emptyState(); const uid = 'u' + rand(9, ID); const token = rand(32, ID);
      addMember(st, uid, body, now);
      this.data = { st, tokens: { [uid]: token }, created: now };
      await this.save();
      return json({ uid, token });
    }
    if (!this.data) return json({ error: 'No team with that code.' }, 404);
    const { st, tokens } = this.data;

    if (path === '/join') {
      if (body.as) {
        const m = st.members[body.as];
        if (!m || m.bot) return json({ error: 'No such member.' }, 404);
        const token = rand(32, ID); tokens[m.id] = token; await this.save();
        return json({ uid: m.id, token });
      }
      if (body.name == null) {
        return json({ members: Object.values(st.members).filter((m) => !m.bot).map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, photo: m.photo })) });
      }
      const uid = 'u' + rand(9, ID); const token = rand(32, ID);
      addMember(st, uid, body, now); tokens[uid] = token; await this.save();
      this.broadcast();
      return json({ uid, token });
    }

    if (path === '/state') {
      if (!tokens[body.uid] || tokens[body.uid] !== body.token) return json({ error: 'unauthorized' }, 401);
      return json(publicState(st));
    }

    if (path === '/notes' || path === '/pushkey' || path === '/pushsub' || path === '/pushunsub') {
      if (!tokens[body.uid] || tokens[body.uid] !== body.token) return json({ error: 'unauthorized' }, 401);
      const uid = body.uid;
      if (path === '/notes') {
        const last = this.data.en || 0;
        if (body.since == null) return json({ last, events: [] });
        const since = Number(body.since) || 0; const me = st.members[uid];
        const events = (this.data.events || []).filter((e) => e.n > since && e.to.indexOf(uid) >= 0 && prefOk(me, e.t)).slice(-50)
          .map((e) => ({ n: e.n, t: e.t, title: e.title, body: e.body, ts: e.ts }));
        return json({ last, events });
      }
      if (path === '/pushkey') {
        if (!this.data.vapid) { this.data.vapid = await newVapid(); await this.save(); }
        if (body.origin) this.data.origin = String(body.origin).slice(0, 200);
        return json({ key: this.data.vapid.pub });
      }
      const sub = body.sub || {};
      const okSub = typeof sub.endpoint === 'string' && /^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost)[:\/])/.test(sub.endpoint) && sub.endpoint.length < 1000 && sub.keys && typeof sub.keys.p256dh === 'string' && typeof sub.keys.auth === 'string';
      if (!this.data.subs) this.data.subs = {};
      const list = (this.data.subs[uid] || []).filter((x) => x.endpoint !== sub.endpoint);
      if (path === '/pushsub') {
        if (!okSub) return json({ error: 'bad subscription' }, 400);
        list.push({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
        this.data.subs[uid] = list.slice(-5);
      } else this.data.subs[uid] = list;
      await this.save();
      return json({ ok: true });
    }

    if (path === '/bridge') {
      // Used by the Discord bot. The Worker has already checked the shared bridge key.
      if (!st.members.bot) addMember(st, 'bot', { name: 'Discord bot', avatar: 4, bot: true }, now);
      let changed = false; const evs = [];
      if (Array.isArray(body.ops)) for (const op of body.ops.slice(0, 500)) {
        const pre = this.snap(op);
        if (applyOp(st, 'bot', op, now)) { changed = true; evs.push(...makeEvents(st, 'bot', op, pre, now)); this.cleanup(op, pre); }
      }
      const fresh = this.record(evs);
      if (changed || !this.data.botSeen) { this.data.botSeen = true; await this.save(); }
      if (changed) this.broadcast(null, null, fresh);
      return json(publicState(st));
    }
    return json({ error: 'not found' }, 404);
  }

  sql() {
    const q = this.ctx.storage.sql;
    if (!this.mediaReady) {
      q.exec('CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, type TEXT, size INTEGER, by TEXT, ts INTEGER)');
      q.exec('CREATE TABLE IF NOT EXISTS media_chunks(id TEXT, seq INTEGER, data BLOB, PRIMARY KEY(id, seq))');
      this.mediaReady = true;
    }
    return q;
  }

  dropMedia(ids) {
    if (!ids || !ids.length) return;
    const q = this.sql();
    for (const id of ids) { q.exec('DELETE FROM media_chunks WHERE id = ?', id); q.exec('DELETE FROM media WHERE id = ?', id); }
  }

  // The uploaded file arrives as the raw request body.
  async mediaPut(request, url) {
    await this.load();
    const uid = url.searchParams.get('uid') || ''; const token = url.searchParams.get('token') || '';
    if (!this.data || !this.data.tokens[uid] || this.data.tokens[uid] !== token) return json({ error: 'unauthorized' }, 401);
    const type = (url.searchParams.get('type') || '').toLowerCase();
    const maxMb = mediaMax(type);
    if (!maxMb) return json({ error: 'That file type is not supported. Pick a picture or a video.' }, 415);
    const len = Number(request.headers.get('content-length') || 0);
    if (!len) return json({ error: 'Empty file.' }, 400);
    if (len > maxMb * 1048576) return json({ error: 'That file is too big (up to ' + maxMb + ' MB).' }, 413);
    const q = this.sql();
    const used = Number(q.exec('SELECT COALESCE(SUM(size), 0) AS n FROM media').one().n) || 0;
    if (used + len > TEAM_MEDIA_MB * 1048576) return json({ error: 'The team has used all its picture and video space.' }, 507);
    const id = 'm' + rand(22, ID);
    let seq = 0, size = 0, parts = [], have = 0;
    const put = (bytes) => { q.exec('INSERT INTO media_chunks(id, seq, data) VALUES(?, ?, ?)', id, seq++, bytes); };
    const take = (n) => {
      const out = new Uint8Array(n); let p = 0;
      while (p < n) {
        const a = parts[0]; const k = Math.min(a.length, n - p);
        out.set(a.subarray(0, k), p); p += k;
        if (k === a.length) parts.shift(); else parts[0] = a.subarray(k);
      }
      have -= n; return out;
    };
    try {
      const reader = request.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > maxMb * 1048576) throw new Error('big');
        parts.push(value); have += value.length;
        while (have >= CH) put(take(CH));
      }
      if (have > 0) put(take(have));
      if (!size) throw new Error('empty');
    } catch (e) {
      this.dropMedia([id]);
      return json({ error: e.message === 'big' ? 'That file is too big.' : 'Upload failed. Try again.' }, e.message === 'big' ? 413 : 400);
    }
    q.exec('INSERT INTO media(id, type, size, by, ts) VALUES(?, ?, ?, ?, ?)', id, type, size, uid, Date.now());
    return json({ id, kind: type.indexOf('video/') === 0 ? 'video' : 'image', size });
  }

  // Anyone holding the (random) file id can fetch it: it is only ever shown to members of the team.
  async mediaGet(request, url) {
    const id = url.searchParams.get('id') || '';
    const q = this.sql();
    const rows = q.exec('SELECT type, size FROM media WHERE id = ?', id).toArray();
    if (!rows.length) return new Response('Not found', { status: 404 });
    const { type, size } = rows[0];
    let start = 0, end = size - 1, status = 200;
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
    if (range && (range[1] !== '' || range[2] !== '')) {
      if (range[1] === '') { start = Math.max(0, size - Number(range[2])); }
      else { start = Number(range[1]); if (range[2] !== '') end = Math.min(end, Number(range[2])); }
      if (start > end || start >= size) return new Response('Range not satisfiable', { status: 416, headers: { 'content-range': 'bytes */' + size } });
      status = 206;
    }
    const headers = {
      'content-type': type, 'accept-ranges': 'bytes', 'content-length': String(end - start + 1),
      'cache-control': 'private, max-age=31536000, immutable', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff', 'content-security-policy': "sandbox; default-src 'none'",
    };
    if (status === 206) headers['content-range'] = 'bytes ' + start + '-' + end + '/' + size;
    if (request.method === 'HEAD') return new Response(null, { status, headers });
    let seq = Math.floor(start / CH);
    const last = Math.floor(end / CH);
    const body = new ReadableStream({
      pull(ctrl) {
        if (seq > last) { ctrl.close(); return; }
        const row = q.exec('SELECT data FROM media_chunks WHERE id = ? AND seq = ?', id, seq).toArray()[0];
        if (!row) { ctrl.error(new Error('missing')); return; }
        let b = new Uint8Array(row.data);
        const from = seq === Math.floor(start / CH) ? start - seq * CH : 0;
        const to = seq === last ? end - seq * CH + 1 : b.length;
        ctrl.enqueue(b.subarray(from, to)); seq++;
      },
    });
    return new Response(body, { status, headers });
  }

  async upgrade(request, url) {
    if (request.headers.get('upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    await this.load();
    const uid = url.searchParams.get('uid') || ''; const token = url.searchParams.get('token') || '';
    if (!this.data || !this.data.tokens[uid] || this.data.tokens[uid] !== token) return new Response('unauthorized', { status: 401 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ uid });
    pair[1].send(JSON.stringify({ t: 'state', state: publicState(this.data.st), acked: [] }));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  // The item an op is about, as it was before the op (so a change can be described afterwards).
  snap(op) {
    if (!op || (op.op !== 'set' && op.op !== 'remove')) return null;
    const it = this.data.st.items.find((x) => x.id === op.id);
    return it ? JSON.parse(JSON.stringify(it)) : null;
  }

  // Uploaded files nobody can reach any more are deleted.
  cleanup(op, pre) {
    if (op.op === 'remove' && pre && pre.media) this.dropMedia(pre.media.map((x) => x.id));
    if (op.op === 'clear') { const q = this.sql(); q.exec('DELETE FROM media_chunks'); q.exec('DELETE FROM media'); }
  }

  // Numbers the events, keeps the last 200, and sends web pushes to devices that asked for them.
  record(evs) {
    if (!evs.length) return [];
    const d = this.data; d.events = d.events || []; d.en = d.en || 0;
    for (const e of evs) { e.n = ++d.en; d.events.push(e); }
    if (d.events.length > 200) d.events = d.events.slice(-200);
    this.pushOut(evs);
    return evs;
  }

  pushOut(evs) {
    const d = this.data; if (!d.subs || !d.vapid) return;
    const subject = d.origin || 'https://docket.invalid';
    const jobs = [];
    for (const e of evs) for (const uid of e.to) {
      const list = d.subs[uid]; if (!list || !list.length || !prefOk(d.st.members[uid], e.t)) continue;
      const payload = JSON.stringify({ n: e.n, t: e.t, title: e.title, body: e.body, tag: 'docket-' + e.n });
      for (const sub of list) {
        jobs.push(sendPush(sub, payload, d.vapid, subject).then((code) => {
          if (code === 404 || code === 410) { d.subs[uid] = (d.subs[uid] || []).filter((x) => x.endpoint !== sub.endpoint); return true; }
          return false;
        }).catch(() => false));
      }
    }
    if (!jobs.length) return;
    this.ctx.waitUntil(Promise.all(jobs).then(async (gone) => { if (gone.some(Boolean)) await this.save(); }));
  }

  broadcast(only, acked, events) {
    const d = this.data;
    for (const ws of this.ctx.getWebSockets()) {
      try {
        const msg = { t: 'state', state: publicState(d.st), acked: ws === only ? (acked || []) : [] };
        if (events && events.length) {
          const a = ws.deserializeAttachment() || {}; const me = d.st.members[a.uid];
          const mine = events.filter((e) => e.to.indexOf(a.uid) >= 0 && prefOk(me, e.t)).map((e) => ({ n: e.n, t: e.t, title: e.title, body: e.body, ts: e.ts }));
          if (mine.length) msg.notes = mine;
        }
        ws.send(JSON.stringify(msg));
      } catch {}
    }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string') return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || m.t !== 'op') return;
    await this.load();
    if (!this.data) return;
    const a = ws.deserializeAttachment() || {};
    if (!this.data.tokens[a.uid]) { ws.close(4001, 'unauthorized'); return; }
    const now = Date.now();
    const pre = this.snap(m.op);
    const changed = applyOp(this.data.st, a.uid, m.op, now);
    const fresh = changed ? this.record(makeEvents(this.data.st, a.uid, m.op, pre, now)) : [];
    if (changed) this.cleanup(m.op, pre);
    if (changed) await this.save();
    if (changed) this.broadcast(ws, [m.id], fresh);
    else { try { ws.send(JSON.stringify({ t: 'state', state: publicState(this.data.st), acked: [m.id] })); } catch {} }
  }

  async webSocketClose(ws, code) { try { ws.close(code, 'bye'); } catch {} }
  async webSocketError() {}
}
