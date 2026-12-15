// The rules of a Docket team, shared by the server and by every app.
// One state object per team: { v, members, items, chat }. Every change is an "op" applied by applyOp.
// Plain JS, no imports, so the apps can inline this file.

export const MAX_CHAT = 400;
export const MAX_ITEMS = 2000;
const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
const SIZES = ['S', 'M', 'L'];

export function emptyState() {
  return { v: 1, members: {}, items: [], chat: [] };
}

export function teamSize(st) {
  return Math.max(1, Object.values(st.members).filter((m) => !m.bot).length);
}

// Attachments: up to 6 uploaded files, each { id, kind: 'image' | 'video' | 'audio' | 'file', name?, size? }.
// The files themselves live in the team's media store. `keep` (marked important) and `gone` (removed to
// free space) are set only by the server and by the keep op, never taken from what a device sends.
export function cleanMedia(a) {
  if (!Array.isArray(a)) return [];
  const out = [];
  for (const m of a.slice(0, 6)) {
    if (m && typeof m.id === 'string' && /^m[a-z0-9]{10,40}$/.test(m.id) && (m.kind === 'image' || m.kind === 'video' || m.kind === 'audio' || m.kind === 'file')) {
      const r = { id: m.id, kind: m.kind };
      const name = clip(m.name, 120).replace(/[\u0000-\u001f\u007f]/g, '').trim(); if (name) r.name = name;
      if (typeof m.size === 'number' && m.size > 0 && m.size < 1e10) r.size = Math.floor(m.size);
      out.push(r);
    }
  }
  return out;
}

function eachMedia(st, fn) {
  for (const it of st.items) if (it.media) for (const m of it.media) fn(m);
  for (const c of st.chat) if (c.media) for (const m of c.media) fn(m);
}

// Every media id the team's items and chat still point at.
export function mediaIds(st) {
  const s = new Set(); eachMedia(st, (m) => s.add(m.id)); return s;
}

// Server only: the files were deleted to make room, so their cards say so.
export function markGone(st, ids) {
  const set = new Set(ids); let ch = false;
  eachMedia(st, (m) => { if (set.has(m.id) && !m.gone) { m.gone = true; delete m.keep; ch = true; } });
  return ch;
}

function cleanPhoto(p) {
  return typeof p === 'string' && p.indexOf('data:image/') === 0 && p.length <= 30000 ? p : '';
}

export function addMember(st, id, info, now) {
  st.members[id] = {
    id,
    name: clip(info.name, 18).trim() || 'Someone',
    avatar: Math.max(-1, Math.min(7, (info.avatar | 0))),
    photo: cleanPhoto(info.photo),
    bot: !!info.bot,
    joined: now,
  };
}

function find(st, id) {
  for (let i = 0; i < st.items.length; i++) if (st.items[i].id === id) return st.items[i];
  return null;
}

// Applies one op made by member `uid`. Returns true if the state changed.
export function applyOp(st, uid, op, now) {
  if (!op || typeof op !== 'object') return false;
  switch (op.op) {
    case 'add': {
      const s = op.item || {};
      if ((typeof s.id !== 'number' && typeof s.id !== 'string') || find(st, s.id)) return false;
      const title = clip(s.title, 200).trim();
      if (!title || st.items.length >= MAX_ITEMS) return false;
      const kind = s.kind === 'feature' ? 'feature' : 'fix';
      const item = {
        id: s.id, kind, title, note: clip(s.note, 1000).trim(),
        size: SIZES.indexOf(s.size) >= 0 ? s.size : 'M', area: clip(s.area, 40) || 'Other',
        by: uid, claimedBy: '', done: false, stage: kind === 'feature' ? 'voting' : '', votes: {}, created: now,
      };
      if (typeof s.g === 'number' && s.g >= 0 && s.g < 20) item.g = s.g | 0;
      const media = cleanMedia(s.media); if (media.length) item.media = media;
      st.items.push(item);
      return true;
    }
    case 'set': {
      const it = find(st, op.id); if (!it || !op.set || typeof op.set !== 'object') return false;
      let ch = false; const f = op.set;
      if ('title' in f) { const t = clip(f.title, 200).trim(); if (t && t !== it.title) { it.title = t; ch = true; } }
      if ('note' in f) { const t = clip(f.note, 1000).trim(); if (t !== it.note) { it.note = t; ch = true; } }
      if ('size' in f && SIZES.indexOf(f.size) >= 0 && f.size !== it.size) { it.size = f.size; ch = true; }
      if ('area' in f) { const t = clip(f.area, 40); if (t && t !== it.area) { it.area = t; ch = true; } }
      if ('done' in f && !!f.done !== it.done) { it.done = !!f.done; ch = true; }
      if ('g' in f && typeof f.g === 'number' && f.g >= 0 && f.g < 20 && (f.g | 0) !== it.g) { it.g = f.g | 0; ch = true; }
      if ('stage' in f && it.kind === 'feature' && ['voting', 'approved', 'declined'].indexOf(f.stage) >= 0 && f.stage !== it.stage) { it.stage = f.stage; ch = true; }
      if ('claimedBy' in f) {
        const c = f.claimedBy || '';
        const ok = c === '' || c === uid || (uid === 'bot' && st.members[c]);
        // The first claim wins: a second person cannot take it, but anyone can release it.
        if (ok && c !== it.claimedBy && (c === '' || !it.claimedBy)) { it.claimedBy = c; ch = true; }
      }
      return ch;
    }
    case 'vote': {
      const it = find(st, op.id); if (!it || it.kind !== 'feature' || it.stage !== 'voting') return false;
      if (op.vote !== 'yes' && op.vote !== 'no') return false;
      if (it.votes[uid] === op.vote) return false;
      it.votes[uid] = op.vote; return true;
    }
    case 'reopen': {
      const it = find(st, op.id); if (!it || it.kind !== 'feature') return false;
      it.stage = 'voting'; it.votes = {}; it.claimedBy = ''; return true;
    }
    case 'remove': {
      const n = st.items.length; st.items = st.items.filter((x) => x.id !== op.id); return st.items.length !== n;
    }
    case 'chat': {
      const m = op.msg || {}; const text = clip(m.text, 1000).trim();
      const media = m.sys ? [] : cleanMedia(m.media);
      if ((!text && !media.length) || (typeof m.id !== 'number' && typeof m.id !== 'string')) return false;
      if (st.chat.some((x) => x.id === m.id)) return false;
      const entry = { id: m.id, from: m.sys ? 'sys' : uid, text, ts: now, ref: m.ref || 0 };
      if (!m.sys && (typeof m.re === 'number' || (typeof m.re === 'string' && m.re.length <= 40))) entry.re = m.re; // a reply to that message
      if (media.length) entry.media = media;
      st.chat.push(entry);
      // Old messages fall off the end, but pinned ones stay.
      while (st.chat.length > MAX_CHAT) { const k = st.chat.findIndex((x) => !x.pinned); if (k < 0) break; st.chat.splice(k, 1); }
      return true;
    }
    case 'chatpin': {
      // Any member can pin or unpin a message (up to 50 pins).
      const m = st.chat.find((x) => x.id === op.id); if (!m || m.from === 'sys') return false;
      const on = !!op.on; if (!!m.pinned === on) return false;
      if (on) { if (st.chat.filter((x) => x.pinned).length >= 50) return false; m.pinned = true; m.pinBy = uid; m.pinTs = now; }
      else { delete m.pinned; delete m.pinBy; delete m.pinTs; }
      return true;
    }
    case 'chatedit': {
      // Only the author changes a message. It keeps its place; the text is replaced and it is marked as edited.
      const m = st.chat.find((x) => x.id === op.id); if (!m || m.from !== uid || m.from === 'sys') return false;
      const text = clip(op.text, 1000).trim();
      if (!text && !(m.media && m.media.length)) return false;
      if (text === m.text) return false;
      m.text = text; m.edited = true; return true;
    }
    case 'chatdel': {
      // Only the author deletes a message. Its attachments go with it.
      const n = st.chat.length; st.chat = st.chat.filter((x) => !(x.id === op.id && x.from === uid && x.from !== 'sys'));
      return st.chat.length !== n;
    }
    case 'keep': {
      // Marks an attachment as important: it is never deleted to make room. Any member can do it.
      if (typeof op.id !== 'string' || !/^m[a-z0-9]{10,40}$/.test(op.id)) return false;
      const on = !!op.on; let ch = false;
      eachMedia(st, (m) => { if (m.id === op.id && !m.gone && !!m.keep !== on) { if (on) m.keep = true; else delete m.keep; ch = true; } });
      return ch;
    }
    case 'clear': {
      if (!st.items.length && !st.chat.length) return false;
      st.items = []; st.chat = []; return true;
    }
    case 'prefs': {
      const m = st.members[uid]; if (!m) return false;
      const p = op.prefs && typeof op.prefs === 'object' ? op.prefs : {};
      const np = {}; for (const k of ['on', 'fix', 'feature', 'mine', 'result', 'chat']) np[k] = p[k] !== false;
      const same = m.prefs && Object.keys(np).every((k) => m.prefs[k] === np[k]);
      m.prefs = np; return !same;
    }
    case 'profile': {
      const m = st.members[uid]; if (!m) return false;
      const name = clip(op.name, 18).trim() || m.name;
      const avatar = Math.max(-1, Math.min(7, op.avatar | 0));
      const photo = 'photo' in op ? cleanPhoto(op.photo) : m.photo;
      if (name === m.name && avatar === m.avatar && photo === m.photo) return false;
      m.name = name; m.avatar = avatar; m.photo = photo; return true;
    }
  }
  return false;
}

// What leaves the server: members without secrets (tokens are kept in a separate map).
export function publicState(st) {
  return { v: st.v, owner: st.owner || '', members: st.members, items: st.items, chat: st.chat };
}
