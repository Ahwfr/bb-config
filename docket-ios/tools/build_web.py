#!/usr/bin/env python3
"""Builds Docket/Web/index.html from web/Main.dc.html (the design source) + web/runtime.js."""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'web' / 'Main.dc.html').read_text(encoding='utf-8')
rt = (root / 'web' / 'runtime.js').read_text(encoding='utf-8')

m = re.search(r'<x-dc>(.*?)</x-dc>', src, re.S)
assert m, 'no <x-dc> block'
body = m.group(1)
h = re.search(r'<helmet>(.*?)</helmet>', body, re.S)
styles = ''.join(re.findall(r'<style[^>]*>.*?</style>', h.group(1), re.S)) if h else ''
markup = re.sub(r'<helmet>.*?</helmet>', '', body, flags=re.S).strip()
sm = re.search(r'<script type="text/x-dc" data-dc-script[^>]*>(.*?)</script>', src, re.S)
assert sm, 'no component script'
script = sm.group(1)
assert '</script' not in script.lower()

page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="apple-mobile-web-app-capable" content="yes">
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
<script>
{rt}
</script>
<script>
{script}
</script>
<script>
(function () {{
  var root = document.getElementById('root'), lastBg = '', lastScheme = '';
  function fit() {{
    var w = window.innerWidth, h = window.innerHeight;
    var s = Math.min(w / 390, h / 844);
    root.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
  }}
  window.addEventListener('resize', fit); fit();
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
    }}
  }};
  document.addEventListener('focusout', function () {{
    setTimeout(function () {{ if (!document.activeElement || document.activeElement === document.body) window.scrollTo(0, 0); }}, 60);
  }});
  DocketMount(Component, document.getElementById('tpl'), root);
}})();
</script>
</body>
</html>
"""
out = root / 'Docket' / 'Web' / 'index.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page, encoding='utf-8')
print('wrote', out, len(page), 'bytes')
