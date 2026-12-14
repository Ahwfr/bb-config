// Web Push (RFC 8030 + VAPID RFC 8292 + message encryption RFC 8291) with only WebCrypto, so it runs in a Worker.
const enc = new TextEncoder();

export const b64u = (buf) => {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const unb64u = (s) => {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const r = atob(s); const b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b;
};
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0); const o = new Uint8Array(n); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };

// A new VAPID key pair: { pub: base64url of the 65 byte public point, jwk: private key }.
export async function newVapid() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  return { pub: b64u(pub), jwk };
}

async function vapidAuth(endpoint, vapid, subject) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey('jwk', vapid.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body)));
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + vapid.pub;
}

// aes128gcm content coding of one message. `fixed` is only for the RFC test vector.
export async function encrypt(payload, sub, fixed) {
  const ua = unb64u(sub.keys.p256dh); const auth = unb64u(sub.keys.auth);
  let eph;
  if (fixed && fixed.priv) {
    const x = ua; // not used
    eph = { privateKey: await crypto.subtle.importKey('jwk', fixed.priv, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']), pub: unb64u(fixed.pub) };
  } else {
    const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    eph = { privateKey: kp.privateKey, pub: new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)) };
  }
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256);
  const hk = (salt, ikm, info, bits) => crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
    .then((k) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bits));
  const keyInfo = cat(enc.encode('WebPush: info\0'), ua, eph.pub);
  const ikm = new Uint8Array(await hk(auth, new Uint8Array(ecdh), keyInfo, 256));
  const salt = fixed && fixed.salt ? unb64u(fixed.salt) : crypto.getRandomValues(new Uint8Array(16));
  const cek = new Uint8Array(await hk(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 128));
  const nonce = new Uint8Array(await hk(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 96));
  const data = typeof payload === 'string' ? enc.encode(payload) : payload;
  if (data.length > 3900) throw new Error('payload too large');
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(data, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 0x10, 0]); // 4096
  return cat(salt, rs, new Uint8Array([eph.pub.length]), eph.pub, ct);
}

// Sends one push. Returns the HTTP status (404 and 410 mean the subscription is gone).
export async function sendPush(sub, payload, vapid, subject, opts) {
  const body = await encrypt(payload, sub);
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      authorization: await vapidAuth(sub.endpoint, vapid, subject),
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: String((opts && opts.ttl) || 86400),
      urgency: (opts && opts.urgency) || 'normal',
    },
    body,
  });
  try { await r.arrayBuffer(); } catch {}
  return r.status;
}
