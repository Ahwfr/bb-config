// Turns changes to a team into notifications, and decides who may receive which kind.
// Types: fix (new fix), feature (new idea to vote on), mine (someone acted on an item I made), result (vote outcome), chat.
export const TYPES = ['fix', 'feature', 'mine', 'result', 'chat'];

export function prefOk(member, type) {
  if (!member || member.bot) return false;
  const p = member.prefs; if (!p) return true;
  return p.on !== false && p[type] !== false;
}

const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '\u2026' : s; };
const humans = (st) => Object.values(st.members).filter((m) => !m.bot).map((m) => m.id);

// pre: the item as it was before a `set` op (or null). Returns events without numbers yet.
export function makeEvents(st, uid, op, pre, now) {
  const who = (st.members[uid] && st.members[uid].name) || 'Someone';
  const others = () => humans(st).filter((id) => id !== uid);
  const ev = (t, title, body, to, item) => ({ t, title, body, to, by: uid, ts: now, item: item || 0 });
  if (!op || typeof op !== 'object') return [];
  if (op.op === 'add') {
    const it = st.items.find((x) => x.id === (op.item && op.item.id)); if (!it) return [];
    if (it.kind === 'feature') return [ev('feature', 'New feature idea', who + ' suggested: ' + clip(it.title, 120), others(), it.id)];
    return [ev('fix', 'New fix', who + ' added: ' + clip(it.title, 120), others(), it.id)];
  }
  if (op.op === 'set') {
    const it = st.items.find((x) => x.id === op.id); if (!it || !pre) return [];
    const out = [];
    const mine = it.by && it.by !== uid && st.members[it.by] && !st.members[it.by].bot ? [it.by] : [];
    if (!pre.claimedBy && it.claimedBy && it.claimedBy === uid && mine.length) out.push(ev('mine', 'Someone took your item', who + ' claimed: ' + clip(it.title, 120), mine, it.id));
    if (!pre.done && it.done && mine.length) out.push(ev('mine', 'Your item is finished', who + ' finished: ' + clip(it.title, 120), mine, it.id));
    if (pre.stage === 'voting' && (it.stage === 'approved' || it.stage === 'declined')) {
      out.push(ev('result', it.stage === 'approved' ? 'Feature approved' : 'Feature declined', clip(it.title, 120), others(), it.id));
    }
    return out;
  }
  if (op.op === 'chat') {
    const m = st.chat[st.chat.length - 1];
    if (!m || m.from === 'sys' || (op.msg && m.id !== op.msg.id)) return [];
    const label = m.media && m.media.length ? (m.media[0].kind === 'video' ? 'Sent a video' : m.media[0].kind === 'audio' ? 'Sent a voice message' : m.media[0].kind === 'file' ? 'Sent a file' : 'Sent a picture') : '';
    return [ev('chat', who, clip(m.text, 160) || label, others(), 0)];
  }
  return [];
}
