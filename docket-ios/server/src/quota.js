import { DurableObject } from 'cloudflare:workers';

// One of these exists for the whole server. It keeps the account-wide limits that R2's free plan has,
// so no number of teams, uploads or downloads can push the account past them:
//   - stored bytes (the sum over all teams)
//   - Class A operations this month (every upload is one)
//   - Class B operations this month (every file download is one)
// The limits are set a little under R2's free amounts (see wrangler.toml).
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
const num = (v, d) => { const n = Number(v); return n > 0 ? n : d; };

export class Quota extends DurableObject {
  limits() {
    return { bytes: num(this.env.GLOBAL_CAP_MB, 9000) * 1000000, a: num(this.env.CLASS_A_CAP, 900000), b: num(this.env.CLASS_B_CAP, 9000000) };
  }

  sql() {
    const q = this.ctx.storage.sql;
    if (!this.ready) {
      q.exec('CREATE TABLE IF NOT EXISTS teams(id TEXT PRIMARY KEY, bytes INTEGER)');
      q.exec('CREATE TABLE IF NOT EXISTS ops(k TEXT PRIMARY KEY, n INTEGER)');
      this.ready = true;
    }
    return q;
  }

  async fetch(request) {
    const url = new URL(request.url);
    let body = {}; try { body = await request.json(); } catch {}
    const q = this.sql(); const lim = this.limits();
    const month = new Date().toISOString().slice(0, 7);
    const get = (k) => { const r = q.exec('SELECT n FROM ops WHERE k = ?', k).toArray()[0]; return r ? Number(r.n) : 0; };
    if (url.pathname === '/peek') {
      const others = Number(q.exec('SELECT COALESCE(SUM(bytes), 0) AS n FROM teams WHERE id != ?', String(body.team || '')).one().n) || 0;
      return json({ others, cap: lim.bytes, a: get('a:' + month), b: get('b:' + month) });
    }
    if (url.pathname === '/set') {
      q.exec('INSERT INTO teams(id, bytes) VALUES(?, ?) ON CONFLICT(id) DO UPDATE SET bytes = excluded.bytes', String(body.team || ''), Math.max(0, Number(body.bytes) || 0));
      return json({ ok: true });
    }
    if (url.pathname === '/charge') {
      const kind = body.kind === 'b' ? 'b' : 'a'; const key = kind + ':' + month; const n = Math.max(1, Number(body.n) || 1);
      const cur = get(key);
      if (cur + n > lim[kind]) return json({ ok: false, used: cur, cap: lim[kind] });
      q.exec('DELETE FROM ops WHERE k NOT LIKE ?', '%:' + month); // earlier months are forgotten
      q.exec('INSERT INTO ops(k, n) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET n = n + ?', key, n, n);
      return json({ ok: true, used: cur + n, cap: lim[kind] });
    }
    return json({ error: 'not found' }, 404);
  }
}
