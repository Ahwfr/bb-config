import { DurableObject } from 'cloudflare:workers';
import { emptyState, applyOp, addMember, publicState } from './ops.js';

const rand = (n, alphabet) => {
  const b = crypto.getRandomValues(new Uint8Array(n));
  let s = ''; for (let i = 0; i < n; i++) s += alphabet[b[i] % alphabet.length];
  return s;
};
const ID = 'abcdefghijklmnopqrstuvwxyz0123456789';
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

    if (path === '/bridge') {
      // Used by the Discord bot. The Worker has already checked the shared bridge key.
      if (!st.members.bot) addMember(st, 'bot', { name: 'Discord bot', avatar: 4, bot: true }, now);
      let changed = false;
      if (Array.isArray(body.ops)) for (const op of body.ops.slice(0, 500)) if (applyOp(st, 'bot', op, now)) changed = true;
      if (changed || !this.data.botSeen) { this.data.botSeen = true; await this.save(); }
      if (changed) this.broadcast();
      return json(publicState(st));
    }
    return json({ error: 'not found' }, 404);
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

  broadcast(only, acked) {
    const msg = (a) => JSON.stringify({ t: 'state', state: publicState(this.data.st), acked: a || [] });
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(msg(ws === only ? acked : [])); } catch {}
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
    const changed = applyOp(this.data.st, a.uid, m.op, Date.now());
    if (changed) await this.save();
    if (changed) this.broadcast(ws, [m.id]);
    else { try { ws.send(JSON.stringify({ t: 'state', state: publicState(this.data.st), acked: [m.id] })); } catch {} }
  }

  async webSocketClose(ws, code) { try { ws.close(code, 'bye'); } catch {} }
  async webSocketError() {}
}
