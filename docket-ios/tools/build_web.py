#!/usr/bin/env python3
"""Builds the Docket page from web/Main.dc.html (the design source) + web/runtime.js + server/src/ops.js.

  build_web.py web            -> server/public/ (index.html, manifest, service worker): the site and the PC/phone web app
  build_web.py app [SERVER]   -> Docket/Web/index.html for the phone apps, with the server address set
  build_web.py desktop [SERVER] -> desktop/app/index.html for the Windows and Linux apps (phone + desktop layouts)

The phone layout is web/Main.dc.html; the desktop layout (sidebar, two columns) is generated from it by
tools/make_desktop.py into web/Desktop.dc.html. The page picks one by window size.
"""
import re, sys, pathlib, hashlib

root = pathlib.Path(__file__).resolve().parent.parent
mode = sys.argv[1] if len(sys.argv) > 1 else 'app'
assert mode in ('web', 'app', 'desktop'), 'mode must be web, app or desktop'
server = sys.argv[2] if len(sys.argv) > 2 else ''

src = (root / 'web' / 'Main.dc.html').read_text(encoding='utf-8')
rt = (root / 'web' / 'runtime.js').read_text(encoding='utf-8')
ops = (root / 'server' / 'src' / 'ops.js').read_text(encoding='utf-8')
ops = re.sub(r'^export ', '', ops, flags=re.M)
assert '</script' not in ops.lower()

def parts(path):
    src = path.read_text(encoding='utf-8')
    m = re.search(r'<x-dc>(.*?)</x-dc>', src, re.S)
    assert m, 'no <x-dc> block in ' + path.name
    body = m.group(1)
    h = re.search(r'<helmet>(.*?)</helmet>', body, re.S)
    styles = ''.join(re.findall(r'<style[^>]*>.*?</style>', h.group(1), re.S)) if h else ''
    markup = re.sub(r'<helmet>.*?</helmet>', '', body, flags=re.S).strip()
    sm = re.search(r'<script type="text/x-dc" data-dc-script[^>]*>(.*?)</script>', src, re.S)
    assert sm, 'no component script in ' + path.name
    assert '</script' not in sm.group(1).lower()
    return styles, markup, sm.group(1)

want_desktop = mode in ('web', 'desktop')
styles, markup, mscript = parts(root / 'web' / 'Main.dc.html')
dmarkup = dscript = ''
if want_desktop:
    dstyles, dmarkup, dscript = parts(root / 'web' / 'Desktop.dc.html')
    styles = dstyles  # a superset of the phone styles (two extra keyframes)
script = ops + '\n' + 'var PhoneComponent = (function () {\n' + mscript + '\nreturn Component;\n})();\n'
if want_desktop:
    script += 'var DesktopComponent = (function () {\n' + dscript + '\nreturn Component;\n})();\n'
import os
if server:
    script = 'window.DOCKET_BUILD = ' + str(int(os.environ.get('DOCKET_BUILD') or 0)) + ';\n' + script
    script = 'window.DOCKET_SERVER = ' + repr(server.rstrip('/')) + ';\n' + script

dtemplate = ('<template id="tpl-d">\n' + dmarkup + '\n</template>') if want_desktop else ''
if mode == 'web':
    head_extra = ('<link rel="manifest" href="/manifest.webmanifest">\n'
                  '<link rel="apple-touch-icon" href="/icon-180.png">\n<link rel="icon" href="/icon-192.png">')
    sw_reg = ("if ('serviceWorker' in navigator) window.addEventListener('load', function () "
              "{ navigator.serviceWorker.register('/sw.js').catch(function () {}); });")
else:
    head_extra = ''
    sw_reg = ''

page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Docket">
<meta name="theme-color" content="#1b1816">
{head_extra}
<title>Docket</title>
{styles}
<style>
html,body{{margin:0;height:100%;overflow:hidden;position:fixed;inset:0;width:100%;background:#1b1816;
 -webkit-text-size-adjust:100%;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;overscroll-behavior:none}}
input,textarea{{-webkit-user-select:text;user-select:text}}
#stage{{position:fixed;inset:0;overflow:hidden}}
#root{{position:absolute;left:50%;top:50%;width:390px;height:844px;transform-origin:50% 50%}}
</style>
</head>
<body>
<div id="stage"><div id="root"></div></div>
<template id="tpl">
{markup}
</template>
{dtemplate}
<script>
{rt}
</script>
<script>
{script}
</script>
<script>
(function () {{
  var root = document.getElementById('root'), lastBg = '', lastScheme = '';
  var HAS_DESK = !!document.getElementById('tpl-d');
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches);
  // Phone layout only for a phone-shaped (tall and narrow) window; everything else gets the adaptive desktop layout.
  function wantDesk() {{
    if (!HAS_DESK) return false;
    var w = window.innerWidth, h = window.innerHeight;
    if (coarse) return w >= 900 && h >= 520;
    return w >= 560 && w / h > 0.6;
  }}
  var desk = wantDesk(), rz = 0;
  var baseW = 0, baseH = 0, shift = 0;
  function vh() {{ var v = window.visualViewport; return v ? Math.min(window.innerHeight, v.height) : window.innerHeight; }}
  function fit() {{
    var w = window.innerWidth, cur = vh();
    if (desk) {{
      root.style.left = '0'; root.style.top = '0'; root.style.width = '100%'; root.style.height = '100%'; root.style.transform = 'none'; root.style.transformOrigin = '';
      root.style.setProperty('--kb', '0px'); return;
    }}
    // Phone layout: the layout keeps the height it has with no keyboard; an open keyboard covers the bottom (the tabs)
    // and only the typing bar and sheets lift above it.
    if (w !== baseW) {{ baseW = w; baseH = cur; }} else if (cur > baseH) baseH = cur;
    var kb = baseH - cur; if (kb < 120) kb = 0;
    var h = baseH, sc = Math.min(w / 390, h / 640);
    root.style.left = '50%'; root.style.top = '0'; root.style.width = '390px'; root.style.height = (h / sc) + 'px';
    root.style.transformOrigin = '50% 0';
    root.style.setProperty('--kb', (kb / sc) + 'px');
    // a field outside the typing bar and the sheets (sign-in screens) that the keyboard would cover: slide the page up
    var prev = shift; shift = 0;
    var el = document.activeElement;
    if (kb && el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && !el.closest('[data-kbfix]')) {{
      var r = el.getBoundingClientRect(); var need = r.bottom + prev + 16 - cur; if (need > 0) shift = need;
    }}
    root.style.transform = 'translate(-50%,0) translate(0,' + (-shift) + 'px) scale(' + sc + ')';
  }}
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () {{ fit(); }});
  document.addEventListener('focusin', function () {{ setTimeout(fit, 80); setTimeout(fit, 350); }});
  document.addEventListener('focusout', function () {{ setTimeout(fit, 80); }});
  window.addEventListener('resize', function () {{
    fit();
    if (wantDesk() !== desk) {{ clearTimeout(rz); rz = setTimeout(function () {{ location.reload(); }}, 300); }}
  }});
  fit();
  // Nothing should drag the page itself (the tabs, the typing bar): only real scroll areas that have something to scroll move.
  function canScroll(t) {{
    while (t && t !== document.body) {{
      if (t.tagName === 'TEXTAREA') return true;
      if (t.classList && t.classList.contains('scroll') && t.scrollHeight > t.clientHeight + 1) return true;
      t = t.parentElement;
    }}
    return false;
  }}
  document.addEventListener('touchmove', function (e) {{ if (e.touches && e.touches.length > 1) return; if (!canScroll(e.target)) e.preventDefault(); }}, {{ passive: false }});
  window.addEventListener('scroll', function () {{ if (window.scrollX || window.scrollY) window.scrollTo(0, 0); }});
  if (window.visualViewport) window.visualViewport.addEventListener('scroll', function () {{ window.scrollTo(0, 0); }});
  window.__afterRender = function () {{
    var dk = root.firstElementChild; if (!dk) return;
    var cs = getComputedStyle(dk);
    var bg = cs.getPropertyValue('--paper').trim();
    if (bg && bg !== lastBg) {{ lastBg = bg; document.body.style.background = bg; }}
    var sch = cs.colorScheme || '';
    sch = sch.indexOf('dark') === 0 ? 'dark' : 'light';
    if (sch !== lastScheme) {{
      lastScheme = sch;
      try {{ window.webkit.messageHandlers.theme.postMessage(sch); }} catch (x) {{}}
      try {{ window.DocketAndroid.theme(sch); }} catch (x) {{}}
    }}
  }};
  document.addEventListener('focusout', function () {{
    setTimeout(function () {{ if (!document.activeElement || document.activeElement === document.body) window.scrollTo(0, 0); }}, 60);
  }});
  DocketMount(desk ? DesktopComponent : PhoneComponent, document.getElementById(desk ? 'tpl-d' : 'tpl'), root);
  {sw_reg}
}})();
</script>
</body>
</html>
"""

if mode == 'app':
    out = root / 'Docket' / 'Web' / 'index.html'
elif mode == 'desktop':
    out = root / 'desktop' / 'app' / 'index.html'
else:
    out = root / 'server' / 'public' / 'index.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page, encoding='utf-8')
print('wrote', out, len(page), 'bytes')

if mode == 'web':
    pub = out.parent
    (pub / 'manifest.webmanifest').write_text(
        '{\n  "name": "Docket", "short_name": "Docket", "start_url": "/", "scope": "/", "display": "standalone",\n'
        '  "orientation": "portrait", "background_color": "#1b1816", "theme_color": "#1b1816",\n'
        '  "icons": [\n'
        '    {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},\n'
        '    {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"}\n  ]\n}\n', encoding='utf-8')
    ver = hashlib.sha1(page.encode()).hexdigest()[:10]
    sw = """// Keeps the app opening when there is no network. Never touches /api.
const V = 'docket-VER';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(V).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon-192.png']).catch(() => {}))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf('/api/') === 0) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match('/'))));
});
// Alerts from the team server (Web Push). Chrome and Firefox let us stay quiet while the app is in front; Safari needs a visible alert every time.
const SAFARI = /^((?!chrome|android|crios|fxios).)*safari/i.test(self.navigator.userAgent || '');
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    if (!SAFARI && cs.some((c) => c.visibilityState === 'visible' && c.focused)) return;
    return self.registration.showNotification(d.title || 'Docket', { body: d.body || '', tag: d.tag || 'docket', icon: '/icon-192.png', badge: '/icon-192.png' });
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => 'focus' in x); if (c) return c.focus();
    return self.clients.openWindow('/');
  }));
});
""".replace('VER', ver)
    (pub / 'sw.js').write_text(sw, encoding='utf-8')
    print('wrote manifest and service worker', ver)
