import { DurableObject } from 'cloudflare:workers';
import { emptyState, applyOp, addMember, publicState, markGone, mediaIds } from './ops.js';
import { makeEvents, prefOk } from './notes.js';
import { newVapid, sendPush } from './webpush.js';

const rand = (n, alphabet) => {
  const b = crypto.getRandomValues(new Uint8Array(n));
  let s = ''; for (let i = 0; i < n; i++) s += alphabet[b[i] % alphabet.length];
  return s;
};
const ID = 'abcdefghijklmnopqrstuvwxyz0123456789';
const CH = 1048576; // files uploaded to the first version were stored in 1 MiB pieces inside the team's database; they are still readable
// Any file type is kept as it came, of any size the storage allows. Pictures and videos are shown in the app; everything else is a
// download. One request can carry at most 100 MB on Cloudflare's plans, so bigger files go up in 32 MiB pieces (R2 multipart).
const PART = 32 * 1048576; // every piece but the last is exactly this big
const SINGLE_MAX = 90 * 1048576; // a file up to this size goes in one request
const STALE_UPLOAD_MS = 6 * 3600000; // an unfinished upload is abandoned after this
const DEFAULT_CAP_MB = 9000; // under the 10 GB of R2 storage that is free
const TYPE_OK = /^[a-z0-9][a-z0-9.+-]{0,60}\/[a-z0-9][a-z0-9.+_-]{0,100}$/;
const kindOf = (type) => (/^image\//.test(type) && type !== 'image/svg+xml' ? 'image' : /^video\//.test(type) ? 'video' : /^audio\//.test(type) ? 'audio' : 'file');
const capBytes = (env) => { const n = Number(env.MEDIA_CAP_MB); return (n > 0 ? n : DEFAULT_CAP_MB) * 1000000; };
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f\u007f\\/:*?"<>|]/g, '_').replace(/^\.+/, '').trim().slice(0, 120);
// A member can be signed in on several devices at once: tokens[uid] is one token (older data) or a list of up to 10.
const tokenOk = (tokens, uid, token) => { const t = tokens && tokens[uid]; return !!token && (Array.isArray(t) ? t.includes(token) : t === token); };
const addToken = (tokens, uid, token) => { const t = tokens[uid]; const l = Array.isArray(t) ? t.slice() : t ? [t] : []; l.push(token); tokens[uid] = l.slice(-10); };
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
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
    if (path === '/mediastart') return this.mediaStart(request, url);
    if (path === '/mediapart') return this.mediaPart(request, url);
    if (path === '/mediafinish') return this.mediaFinish(request, url);
    if (path === '/mediaabort') return this.mediaAbort(request, url);
    if (path === '/mediaget') return this.mediaGet(request, url);
    let body = {};
    if (request.method === 'POST') { try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400); } }
    await this.load();
    const now = Date.now();

    if (path === '/create') {
      if (this.data) return json({ error: 'exists' }, 409);
      const st = emptyState(); const uid = 'u' + rand(9, ID); const token = rand(32, ID);
      addMember(st, uid, body, now); st.owner = uid;
      this.data = { st, tokens: { [uid]: token }, created: now };
      await this.save();
      return json({ uid, token });
    }
    if (!this.data) return json({ error: 'No team with that code.' }, 404);
    const { st, tokens } = this.data;
    // The owner is whoever made the team; teams made before owners existed go to their earliest member.
    if (!st.owner) {
      const first = Object.values(st.members).filter((m) => !m.bot).sort((a, b) => (a.joined || 0) - (b.joined || 0))[0];
      if (first) { st.owner = first.id; await this.save(); }
    }

    if (path === '/join') {
      if (body.as) {
        const m = st.members[body.as];
        if (!m || m.bot) return json({ error: 'No such member.' }, 404);
        const token = rand(32, ID); addToken(tokens, m.id, token); await this.save();
        return json({ uid: m.id, token });
      }
      if (body.name == null) {
        return json({ members: Object.values(st.members).filter((m) => !m.bot).map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, photo: m.photo })) });
      }
      if ((this.data.banned || []).some((b) => b.name === String(body.name).trim().slice(0, 18).toLowerCase())) return json({ error: 'You cannot join this team.' }, 403);
      // The same name as a member who is already here signs in as that member (a new token; their other devices stay signed in).
      const again = Object.values(st.members).find((m) => !m.bot && sameName(m.name, String(body.name).slice(0, 18)));
      if (again) { const token = rand(32, ID); addToken(tokens, again.id, token); await this.save(); return json({ uid: again.id, token, back: true }); }
      const uid = 'u' + rand(9, ID); const token = rand(32, ID);
      addMember(st, uid, body, now); tokens[uid] = token; await this.save();
      this.broadcast();
      return json({ uid, token });
    }

    if (path === '/state') {
      if (!tokenOk(tokens, body.uid, body.token)) return json({ error: (this.data.removed || {})[body.uid] ? 'You were removed from this team.' : 'unauthorized' }, 401);
      return json(publicState(st));
    }

    if (path === '/usage') {
      if (!tokenOk(tokens, body.uid, body.token)) return json({ error: 'unauthorized' }, 401);
      const q = this.sql();
      return json({ used: this.usedBytes(), cap: capBytes(this.env), files: Number(q.exec('SELECT COUNT(*) AS n FROM files').one().n) || 0, kept: Number(q.exec('SELECT COALESCE(SUM(size), 0) AS n FROM files WHERE keep = 1').one().n) || 0 });
    }

    if (path === '/kick' || path === '/unban' || path === '/bans') {
      if (!tokenOk(tokens, body.uid, body.token)) return json({ error: 'unauthorized' }, 401);
      if (st.owner !== body.uid) return json({ error: 'Only the person who made the team can do that.' }, 403);
      const lower = (x) => String(x || '').trim().slice(0, 18).toLowerCase();
      if (!this.data.banned) this.data.banned = [];
      if (path === '/bans') return json({ banned: this.data.banned });
      if (path === '/unban') { this.data.banned = this.data.banned.filter((b) => b.name !== lower(body.name)); await this.save(); return json({ banned: this.data.banned }); }
      const t = st.members[body.target];
      if (!t || t.bot) return json({ error: 'No such member.' }, 404);
      if (t.id === st.owner) return json({ error: 'You cannot remove yourself.' }, 400);
      delete st.members[t.id]; delete tokens[t.id]; if (this.data.subs) delete this.data.subs[t.id];
      if (!this.data.removed) this.data.removed = {}; this.data.removed[t.id] = now;
      for (const it of st.items) { if (it.claimedBy === t.id) it.claimedBy = ''; if (it.votes) delete it.votes[t.id]; }
      if (body.ban && lower(t.name)) this.data.banned.push({ name: lower(t.name), shown: String(t.name).slice(0, 18), ts: now });
      st.v = (st.v || 0) + 1;
      await this.save();
      for (const ws of this.ctx.getWebSockets()) { try { const a = ws.deserializeAttachment() || {}; if (a.uid === t.id) ws.close(4001, 'removed'); } catch {} }
      this.broadcast();
      return json({ ok: true, banned: this.data.banned });
    }

    if (path === '/notes' || path === '/pushkey' || path === '/pushsub' || path === '/pushunsub') {
      if (!tokenOk(tokens, body.uid, body.token)) return json({ error: 'unauthorized' }, 401);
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
      // files: the uploaded files (the bytes are in R2). media + media_chunks: the first version stored them here.
      q.exec('CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, type TEXT, name TEXT, kind TEXT, size INTEGER, by TEXT, ts INTEGER, keep INTEGER DEFAULT 0)');
      q.exec('CREATE TABLE IF NOT EXISTS uploads(id TEXT PRIMARY KEY, upload_id TEXT, type TEXT, name TEXT, size INTEGER, by TEXT, ts INTEGER, parts TEXT)');
      q.exec('CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, type TEXT, size INTEGER, by TEXT, ts INTEGER)');
      q.exec('CREATE TABLE IF NOT EXISTS media_chunks(id TEXT, seq INTEGER, data BLOB, PRIMARY KEY(id, seq))');
      this.mediaReady = true;
    }
    return q;
  }

  // The server-wide limits (see quota.js). If the counter cannot be reached the answer is "no".
  async quota(path, body) {
    try {
      const stub = this.env.QUOTA.get(this.env.QUOTA.idFromName('all'));
      const r = await stub.fetch('https://quota' + path, { method: 'POST', body: JSON.stringify({ team: this.ctx.id.toString(), ...body }) });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  }

  syncQuota() { this.ctx.waitUntil(this.quota('/set', { bytes: this.usedBytes() })); }

  usedBytes() {
    const q = this.sql();
    return (Number(q.exec('SELECT COALESCE(SUM(size), 0) AS n FROM files').one().n) || 0) + (Number(q.exec('SELECT COALESCE(SUM(size), 0) AS n FROM media').one().n) || 0);
  }

  // Deletes files from the database and from R2.
  dropMedia(ids) {
    if (!ids || !ids.length) return;
    const q = this.sql();
    const keys = [];
    for (const id of ids) {
      q.exec('DELETE FROM media_chunks WHERE id = ?', id); q.exec('DELETE FROM media WHERE id = ?', id);
      if (q.exec('DELETE FROM files WHERE id = ? RETURNING id', id).toArray().length) keys.push(id);
    }
    for (let i = 0; i < keys.length; i += 1000) this.ctx.waitUntil(this.env.MEDIA.delete(keys.slice(i, i + 1000)).catch(() => {}));
    this.syncQuota();
  }

  // The uploaded file arrives as the raw request body.
  // Checks the caller, the file and the server-wide limits, and makes room (oldest unimportant files first) for `len` bytes.
  // Returns { err } with a ready response, or { uid, type, name, q, freed }.
  async admit(url, len) {
    await this.load();
    const uid = url.searchParams.get('uid') || ''; const token = url.searchParams.get('token') || '';
    if (!this.data || !tokenOk(this.data.tokens, uid, token)) return { err: json({ error: 'unauthorized' }, 401) };
    let type = (url.searchParams.get('type') || '').toLowerCase().trim();
    if (!TYPE_OK.test(type)) type = 'application/octet-stream';
    const name = cleanName(url.searchParams.get('name'));
    if (!len || len < 1) return { err: json({ error: 'Empty file.' }, 400) };
    // Server-wide limits first (R2's free plan): stored bytes shared by every team, and uploads per month.
    const peek = await this.quota('/peek', {});
    if (!peek) return { err: json({ error: 'The server could not check its storage limits. Try again in a moment.' }, 503) };
    const cap = Math.max(0, Math.min(capBytes(this.env), peek.cap - peek.others));
    if (len > capBytes(this.env)) return { err: json({ error: 'That file is bigger than the team storage (' + Math.round(capBytes(this.env) / 1e9) + ' GB).' }, 413) };
    const charge = await this.quota('/charge', { kind: 'a' });
    if (!charge) return { err: json({ error: 'The server could not check its storage limits. Try again in a moment.' }, 503) };
    if (!charge.ok) return { err: json({ error: 'The monthly upload limit of the free storage plan is used up. Uploads work again next month.' }, 429) };
    const q = this.sql();
    await this.dropStale();
    // Storage full: the oldest files go first, except the ones marked important. Messages and posts always stay;
    // their file cards just say the file was removed. Files still being uploaded in pieces count as used.
    let used = this.usedBytes() + this.pendingBytes(); const freed = [];
    while (used + len > cap) {
      const old = q.exec('SELECT id, size FROM files WHERE keep = 0 ORDER BY ts ASC, id ASC LIMIT 1').toArray()[0];
      if (!old) {
        if (freed.length) await this.afterFreed(freed);
        return { err: json({ error: cap < capBytes(this.env) ? 'The server storage is full of files marked important. Unmark some or delete a post to make room.' : 'The team storage is full of files marked important. Unmark some or delete a post to make room.' }, 507) };
      }
      this.dropMedia([old.id]); used -= old.size; freed.push(old.id);
    }
    return { uid, type, name, q, freed };
  }

  pendingBytes() { return Number(this.sql().exec('SELECT COALESCE(SUM(size), 0) AS n FROM uploads').one().n) || 0; }

  // Unfinished piece-by-piece uploads that nobody continued are cancelled so their pieces do not stay in R2.
  async dropStale() {
    const q = this.sql();
    const old = q.exec('SELECT id, upload_id FROM uploads WHERE ts < ?', Date.now() - STALE_UPLOAD_MS).toArray();
    for (const u of old) { try { await this.env.MEDIA.resumeMultipartUpload(u.id, u.upload_id).abort(); } catch {} q.exec('DELETE FROM uploads WHERE id = ?', u.id); }
  }

  // The uploaded file arrives as the raw request body (files up to SINGLE_MAX; bigger ones use the three calls below).
  async mediaPut(request, url) {
    const len = Number(request.headers.get('content-length') || 0);
    if (len > SINGLE_MAX) return json({ error: 'That file has to be sent in pieces. Update the app and try again.' }, 413);
    const a = await this.admit(url, len); if (a.err) return a.err;
    const { uid, type, name, q, freed } = a;
    const id = 'm' + rand(22, ID);
    let size = 0;
    try {
      const fixed = new FixedLengthStream(len);
      const piping = request.body.pipeTo(fixed.writable); piping.catch(() => {});
      await this.env.MEDIA.put(id, fixed.readable, { httpMetadata: { contentType: type } });
      await piping;
      size = len;
    } catch (e) {
      try { await this.env.MEDIA.delete(id); } catch {}
      if (freed.length) await this.afterFreed(freed);
      return json({ error: 'Upload failed. Try again.' }, 400);
    }
    const kind = kindOf(type);
    q.exec('INSERT INTO files(id, type, name, kind, size, by, ts, keep) VALUES(?, ?, ?, ?, ?, ?, ?, 0)', id, type, name, kind, size, uid, Date.now());
    await this.quota('/set', { bytes: this.usedBytes() });
    if (freed.length) await this.afterFreed(freed);
    return json({ id, kind, name, size });
  }

  // ---- big files: start, send each 32 MiB piece, finish ----
  async mediaStart(request, url) {
    const size = Math.floor(Number(url.searchParams.get('size')) || 0);
    const a = await this.admit(url, size); if (a.err) return a.err;
    const { uid, type, name, q, freed } = a;
    const id = 'm' + rand(22, ID);
    try {
      const mp = await this.env.MEDIA.createMultipartUpload(id, { httpMetadata: { contentType: type } });
      q.exec('INSERT INTO uploads(id, upload_id, type, name, size, by, ts, parts) VALUES(?, ?, ?, ?, ?, ?, ?, ?)', id, mp.uploadId, type, name, size, uid, Date.now(), '{}');
    } catch (e) {
      if (freed.length) await this.afterFreed(freed);
      return json({ error: 'Upload could not start. Try again.' }, 400);
    }
    if (freed.length) await this.afterFreed(freed);
    return json({ id, part: PART, parts: Math.ceil(size / PART) });
  }

  async mediaPart(request, url) {
    await this.load();
    const uid = url.searchParams.get('uid') || ''; const token = url.searchParams.get('token') || '';
    if (!this.data || !tokenOk(this.data.tokens, uid, token)) return json({ error: 'unauthorized' }, 401);
    const q = this.sql(); const id = url.searchParams.get('id') || ''; const n = Math.floor(Number(url.searchParams.get('n')) || 0);
    const up = q.exec('SELECT upload_id, size, by, parts FROM uploads WHERE id = ?', id).toArray()[0];
    if (!up || up.by !== uid) return json({ error: 'That upload is not open any more. Start it again.' }, 404);
    const total = Math.ceil(up.size / PART);
    if (n < 1 || n > total) return json({ error: 'bad piece' }, 400);
    const want = n < total ? PART : up.size - (total - 1) * PART;
    const len = Number(request.headers.get('content-length') || 0);
    if (len !== want) return json({ error: 'That piece has the wrong size.' }, 400);
    const charge = await this.quota('/charge', { kind: 'a' });
    if (!charge) return json({ error: 'The server could not check its storage limits. Try again in a moment.' }, 503);
    if (!charge.ok) return json({ error: 'The monthly upload limit of the free storage plan is used up. Uploads work again next month.' }, 429);
    try {
      const mp = this.env.MEDIA.resumeMultipartUpload(id, up.upload_id);
      const fixed = new FixedLengthStream(len);
      const piping = request.body.pipeTo(fixed.writable); piping.catch(() => {});
      const part = await mp.uploadPart(n, fixed.readable);
      await piping;
      const parts = JSON.parse(up.parts || '{}'); parts[n] = part.etag;
      q.exec('UPDATE uploads SET parts = ?, ts = ? WHERE id = ?', JSON.stringify(parts), Date.now(), id);
      return json({ n, done: Object.keys(parts).length, of: total });
    } catch (e) {
      return json({ error: 'That piece failed. Try again.' }, 400);
    }
  }

  async mediaFinish(request, url) {
    await this.load();
    const uid = url.searchParams.get('uid') || ''; const token = url.searchParams.get('token') || '';
    if (!this.data || !tokenOk(this.data.tokens, uid, token)) return json({ error: 'unauthorized' }, 401);
    const q = this.sql(); const id = url.searchParams.get('id') || '';
    const up = q.exec('SELECT upload_id, type, name, size, by, parts FROM uploads WHERE id = ?', id).toArray()[0];
    if (!up || up.by !== uid) return json({ error: 'That upload is not open any more. Start it again.' }, 404);
    const parts = JSON.parse(up.parts || '{}'); const total = Math.ceil(up.size / PART);
    const list = []; for (let i = 1; i <= total; i++) { if (!parts[i]) return json({ error: 'Piece ' + i + ' is missing.' }, 400); list.push({ partNumber: i, etag: parts[i] }); }
    const charge = await this.quota('/charge', { kind: 'a' });
    if (charge && !charge.ok) return json({ error: 'The monthly upload limit of the free storage plan is used up. Uploads work again next month.' }, 429);
    try {
      const obj = await this.env.MEDIA.resumeMultipartUpload(id, up.upload_id).complete(list);
      if (obj && typeof obj.size === 'number' && obj.size !== up.size) { try { await this.env.MEDIA.delete(id); } catch {} q.exec('DELETE FROM uploads WHERE id = ?', id); return json({ error: 'The file did not arrive whole. Try again.' }, 400); }
    } catch (e) {
      return json({ error: 'Could not finish the upload. Try again.' }, 400);
    }
    const kind = kindOf(up.type);
    q.exec('DELETE FROM uploads WHERE id = ?', id);
    q.exec('INSERT INTO files(id, type, name, kind, size, by, ts, keep) VALUES(?, ?, ?, ?, ?, ?, ?, 0)', id, up.type, up.name, kind, up.size, uid, Date.now());
    await this.quota('/set', { bytes: this.usedBytes() });
    return json({ id, kind, name: up.name, size: up.size });
  }

  async mediaAbort(request, url) {
    await this.load();
    const uid = url.searchParams.get('uid') || ''; const token = url.searchParams.get('token') || '';
    if (!this.data || !tokenOk(this.data.tokens, uid, token)) return json({ error: 'unauthorized' }, 401);
    const q = this.sql(); const id = url.searchParams.get('id') || '';
    const up = q.exec('SELECT upload_id, by FROM uploads WHERE id = ?', id).toArray()[0];
    if (up && up.by === uid) { try { await this.env.MEDIA.resumeMultipartUpload(id, up.upload_id).abort(); } catch {} q.exec('DELETE FROM uploads WHERE id = ?', id); }
    return json({ ok: true });
  }

  // Cards of deleted files say so, on every device.
  async afterFreed(ids) {
    if (markGone(this.data.st, ids)) { await this.save(); this.broadcast(); }
  }

  // Anyone holding the (random) file id can fetch it: it is only ever shown to members of the team.
  async mediaGet(request, url) {
    const id = url.searchParams.get('id') || '';
    const q = this.sql();
    let row = q.exec('SELECT type, name, kind, size FROM files WHERE id = ?', id).toArray()[0];
    const legacy = !row;
    if (legacy) { row = q.exec('SELECT type, size FROM media WHERE id = ?', id).toArray()[0]; if (!row) return new Response('Not found', { status: 404 }); row.kind = /^video\//.test(row.type) ? 'video' : 'image'; row.name = ''; }
    const { type, size, kind, name } = row;
    let start = 0, end = size - 1, status = 200;
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
    if (range && (range[1] !== '' || range[2] !== '')) {
      if (range[1] === '') { start = Math.max(0, size - Number(range[2])); }
      else { start = Number(range[1]); if (range[2] !== '') end = Math.min(end, Number(range[2])); }
      if (start > end || start >= size) return new Response('Range not satisfiable', { status: 416, headers: { 'content-range': 'bytes */' + size } });
      status = 206;
    }
    const headers = {
      'content-type': kind === 'file' ? type : type, 'accept-ranges': 'bytes', 'content-length': String(end - start + 1),
      'cache-control': 'private, max-age=31536000, immutable', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff', 'content-security-policy': "sandbox; default-src 'none'",
    };
    // Pictures and videos open in the page. Everything else (and SVG) is only ever downloaded, never run.
    if (kind === 'file' || type === 'image/svg+xml' || url.searchParams.get('dl') === '1') {
      const fn = name || 'file';
      headers['content-disposition'] = "attachment; filename=\"" + fn.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '_') + "\"; filename*=UTF-8''" + encodeURIComponent(fn);
    }
    if (status === 206) headers['content-range'] = 'bytes ' + start + '-' + end + '/' + size;
    if (request.method === 'HEAD') return new Response(null, { status, headers });
    if (!legacy) {
      const c = await this.quota('/charge', { kind: 'b' });
      if (!c) return new Response('Try again in a moment', { status: 503 });
      if (!c.ok) return new Response('The monthly download limit of the free storage plan is used up.', { status: 429 });
      const obj = await this.env.MEDIA.get(id, status === 206 ? { range: { offset: start, length: end - start + 1 } } : undefined);
      if (!obj) return new Response('Not found', { status: 404 });
      return new Response(obj.body, { status, headers });
    }
    let seq = Math.floor(start / CH);
    const last = Math.floor(end / CH);
    const body = new ReadableStream({
      pull(ctrl) {
        if (seq > last) { ctrl.close(); return; }
        const r = q.exec('SELECT data FROM media_chunks WHERE id = ? AND seq = ?', id, seq).toArray()[0];
        if (!r) { ctrl.error(new Error('missing')); return; }
        let b = new Uint8Array(r.data);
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
    if (!this.data || !tokenOk(this.data.tokens, uid, token)) return new Response('unauthorized', { status: 401 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ uid });
    pair[1].send(JSON.stringify({ t: 'state', state: publicState(this.data.st), acked: [] }));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  // The item an op is about, as it was before the op (so a change can be described afterwards).
  snap(op) {
    if (op && op.op === 'chatdel') { const m = this.data.st.chat.find((x) => x.id === op.id); return m ? JSON.parse(JSON.stringify(m)) : null; }
    if (!op || (op.op !== 'set' && op.op !== 'remove')) return null;
    const it = this.data.st.items.find((x) => x.id === op.id);
    return it ? JSON.parse(JSON.stringify(it)) : null;
  }

  // Uploaded files nobody can reach any more are deleted.
  cleanup(op, pre) {
    if (op.op === 'remove' && pre && pre.media) this.dropMedia(pre.media.map((x) => x.id));
    if (op.op === 'chatdel' && pre && pre.media) { const ref = mediaIds(this.data.st); this.dropMedia(pre.media.map((x) => x.id).filter((id) => !ref.has(id))); }
    if (op.op === 'clear') {
      const q = this.sql(); const ids = q.exec('SELECT id FROM files').toArray().map((r) => r.id);
      q.exec('DELETE FROM media_chunks'); q.exec('DELETE FROM media'); this.dropMedia(ids);
    }
    if (op.op === 'keep' && typeof op.id === 'string') this.sql().exec('UPDATE files SET keep = ? WHERE id = ?', op.on ? 1 : 0, op.id);
    if (op.op === 'chat' && this.data.st.chat.length >= 400) this.sweep();
  }

  // Old chat messages fall off the end; their files must not stay forever (least of all marked important).
  sweep() {
    const ref = mediaIds(this.data.st); const q = this.sql(); const hour = Date.now() - 3600000;
    const lost = q.exec('SELECT id FROM files WHERE ts < ?', hour).toArray().map((r) => r.id).filter((id) => !ref.has(id));
    if (lost.length) this.dropMedia(lost);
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
