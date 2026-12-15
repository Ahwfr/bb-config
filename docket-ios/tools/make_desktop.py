import re
src=open('/tmp/cm/ios/docket-ios/web/Main.dc.html').read()
s=src
def rep(a,b,n=1):
    global s
    c=s.count(a)
    assert c==n,(c,n,a[:80])
    s=s.replace(a,b)

# 1 root size + title
# 2 welcome column
rep('<div style="position:absolute;inset:0;padding:64px 20px 28px;display:flex;flex-direction:column;animation:fade .5s both">',
    '<div style="position:absolute;top:0;bottom:0;left:50%;width:460px;margin-left:-230px;padding:56px 0 28px;display:flex;flex-direction:column;animation:fade .5s both">')
# 3 tab screens
rep('<div class="scroll" style="position:absolute;inset:0;padding:56px 16px 140px;animation:fade .35s both">',
    '<div class="scroll" style="position:absolute;top:0;bottom:0;left:264px;right:0;padding:40px 48px 48px;animation:fade .35s both">',2)
rep('<div style="display:flex;flex-direction:column;gap:10px">\n    <sc-for list="{{fixCards}}"','<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start">\n    <sc-for list="{{fixCards}}"')
rep('<div style="display:flex;flex-direction:column;gap:10px">\n    <sc-for list="{{featCards}}"','<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start">\n    <sc-for list="{{featCards}}"')
rep('<div style="padding:40px 20px;text-align:center;color:var(--mute);font-size:14px;animation:fade .4s both">','<div style="grid-column:1/-1;padding:40px 20px;text-align:center;color:var(--mute);font-size:14px;animation:fade .4s both">',2)
rep('<div class="card" style="height:184px;overflow:hidden;animation:up .55s both">','<div class="card" style="height:168px;overflow:hidden;animation:up .55s both">',2)
rep('font-size:88px;line-height:.9">{{fixOpenN}}','font-size:76px;line-height:.9">{{fixOpenN}}')
rep('font-size:88px;line-height:.9">{{buildN}}','font-size:76px;line-height:.9">{{buildN}}')
rep('<h1 style="margin:0;font-size:26px;font-weight:600">','<h1 style="margin:0;font-size:32px;font-weight:600;letter-spacing:-.01em">',4)
# drop the avatar button in page headers (profile lives in the sidebar)
s,nrm=re.subn(r'\s*<button class="press" aria-label="Open your profile" onClick="\{\{openProfile\}\}"[^\n]*?</button>','',s)
assert nrm==4,nrm
# find
rep('<div style="position:absolute;inset:0;padding:56px 16px 0;animation:fade .35s both">','<div style="position:absolute;top:0;bottom:0;left:264px;right:0;padding:40px 48px 0;display:flex;flex-direction:column;animation:fade .35s both">')
rep('<div style="display:flex;justify-content:space-around;margin:8px 0 14px">','<div style="display:flex;justify-content:space-around;margin:8px 0 14px;width:100%;max-width:440px;align-self:center">')
rep('<div style="display:flex;gap:4px;padding:4px;margin:4px 0 8px;border-radius:999px;','<div style="display:flex;gap:4px;padding:4px;margin:4px 0 8px;width:100%;max-width:440px;align-self:center;border-radius:999px;')
rep('<div style="position:relative;height:396px">','<div style="position:relative;height:424px;width:100%;max-width:440px;align-self:center;flex:none">')
rep('<p style="margin:36px 24px 0;text-align:center;font-size:14px;line-height:1.5;color:var(--mute)">Swipe left to pass, right to claim,<br>tap the card for details</p>',
    '<p style="margin:44px 24px 0;text-align:center;font-size:14px;line-height:1.5;color:var(--mute)">Drag the card, or press the left arrow key to pass<br>and the right arrow key to claim. Click the card for details.</p>')
rep('<div class="card" style="height:416px;display:flex;','<div class="card" style="height:440px;width:100%;max-width:440px;align-self:center;display:flex;')
# chat
rep('<div data-kbfix="1" style="position:absolute;left:0;right:0;top:0;bottom:max(104px,calc(var(--kb,0px) + 12px));display:flex;flex-direction:column;padding-top:56px;animation:fade .35s both">',
    '<div style="position:absolute;left:264px;right:0;top:0;bottom:0;display:flex;flex-direction:column;padding:40px 48px 24px;animation:fade .35s both">')
rep('<div style="display:flex;align-items:center;justify-content:space-between;height:48px;padding:0 16px">','<div style="display:flex;align-items:center;justify-content:space-between;height:48px">')
rep('column-reverse;gap:0;padding:12px 16px">','column-reverse;gap:0;padding:12px 0">')
rep('<div style="padding:8px 16px 0;display:flex;flex-direction:column;gap:8px">','<div style="padding:8px 0 0;display:flex;flex-direction:column;gap:8px">')
rep('max-width:262px;display:flex;flex-direction:column;gap:4px;align-items:flex-start','max-width:460px;display:flex;flex-direction:column;gap:4px;align-items:flex-start')
rep('max-width:280px;padding:12px 16px;border-radius:20px 20px 6px 20px','max-width:480px;padding:12px 16px;border-radius:20px 20px 6px 20px')
rep('align-self:center;max-width:300px;padding:8px 16px','align-self:center;max-width:420px;padding:8px 16px')

# 4 sidebar replaces fade + nav + fab
a=s.index('<div style="position:absolute;left:0;right:0;bottom:0;height:150px;background:linear-gradient(transparent')
b=s.index('<sc-if value="{{hasSheet}}"')
old=s[a:b]
btns={k:re.search(r'<button class="press" onClick="\{\{go'+k+r'\}\}".*?</button>',old,re.S).group(0) for k in ('Fixes','Features','Find','Chat')}
def side(btn):
    btn=btn.replace('flex:1;border-radius:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:12px','width:100%;height:48px;padding:0 16px;border-radius:16px;display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:12px;font-size:15px')
    return btn
side_html='''<aside aria-label="Docket" style="position:absolute;left:16px;top:16px;bottom:16px;width:232px;z-index:40;display:flex;flex-direction:column;gap:8px;padding:20px 12px 12px;border-radius:28px;background:rgb(var(--glass-rgb)/.82);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);border:1px solid rgb(var(--ln)/calc(.13*var(--lnk)));box-shadow:inset 0 1px 0 rgb(255 255 255/calc(.9*var(--hik))),0 12px 30px rgb(var(--sh)/calc(.23*var(--shk)))" class="glass">
  <div style="display:flex;align-items:center;gap:8px;padding:0 8px 12px"><span style="font-size:22px;font-weight:600;letter-spacing:-.01em">Docket</span></div>
  <button class="press" aria-label="Add a fix or suggest a feature" onClick="{{openAdd}}" style="width:100%;height:48px;border-radius:16px;background:var(--ink);color:var(--paper);display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:600;margin-bottom:12px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>New item</button>
  <nav aria-label="Main" class="sgm" style="position:relative;display:flex;flex-direction:column;gap:4px">
    <span aria-hidden="true" style="position:absolute;left:0;right:0;top:0;height:48px;border-radius:16px;background:rgb(255 255 255/calc(.56*var(--hik)));box-shadow:0 1px 3px rgb(var(--sh)/calc(.14*var(--shk))),inset 0 1px 0 rgb(255 255 255/calc(.9*var(--hik)));transform:translateY(calc({{navPos}} * 52px));transition:transform .42s cubic-bezier(.32,.72,0,1);pointer-events:none"></span>
    @@B0@@
    @@B1@@
    @@B2@@
    @@B3@@
  </nav>
  <div style="flex:1"></div>
  <button class="press" aria-label="Open your profile" onClick="{{openProfile}}" style="width:100%;height:60px;padding:0 12px;border-radius:18px;display:flex;align-items:center;gap:12px;text-align:left;border:1px solid rgb(var(--ln)/calc(.13*var(--lnk)));background:rgb(255 255 255/calc(.35*var(--hik)))"><span style="width:36px;height:36px;flex:none;border-radius:50%;background:{{meBg}};display:grid;place-items:center"><span style="font-size:18px;line-height:1;color:rgba(42,37,34,.85);font-weight:600">{{meLetter}}</span></span><span style="display:flex;flex-direction:column;min-width:0"><span style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{{pfName}}</span><span style="font-size:12px;color:var(--mute)">Profile and appearance</span></span></button>
</aside>

'''
for i,k in enumerate(('Fixes','Features','Find','Chat')): side_html=side_html.replace('@@B%d@@'%i, side(btns[k]))
s=s[:a]+side_html+s[b:]

# 5 sheets -> modals
rep('position:absolute;left:0;right:0;bottom:var(--kb,0px);max-height:calc(90% - var(--kb,0px));transform:{{sheetTf}};transition:{{sheetTr}};border-radius:32px 32px 0 0;background:var(--surf);border-top:1px solid rgb(var(--ln)/calc(.16*var(--lnk)));box-shadow:0 -20px 60px rgb(var(--sh)/calc(.27*var(--shk)));padding:12px 20px 32px;animation:sheet .4s cubic-bezier(.2,.8,.2,1) backwards',
    'position:absolute;left:12px;right:12px;top:50%;width:540px;max-width:calc(100% - 24px);max-height:88%;margin:0 auto;transform:{{modalTf}};opacity:{{modalOp}};transition:{{modalTr}};border-radius:32px;background:var(--surf);border:1px solid rgb(var(--ln)/calc(.16*var(--lnk)));box-shadow:0 30px 80px rgb(var(--sh)/calc(.35*var(--shk)));padding:16px 28px 28px;animation:modal .3s cubic-bezier(.2,.8,.2,1) backwards')
s,n=re.subn(r'<div data-grab="1".*?</div></div>','',s,count=1,flags=re.S); assert n==1
rep('@keyframes sheet{','@keyframes modal{from{opacity:0;transform:translateY(-46%) scale(.96)}to{opacity:1;transform:translateY(-50%) scale(1)}}\n@keyframes sheet{')
# toast: centre over the content column
rep('position:absolute;top:58px;left:50%;z-index:80;max-width:340px','position:absolute;top:24px;right:32px;z-index:80;max-width:380px')
rep('animation:toast .35s cubic-bezier(.2,.8,.2,1) both;pointer-events:none','animation:toastd .35s cubic-bezier(.2,.8,.2,1) both;pointer-events:none')
rep('@keyframes toast{','@keyframes toastd{from{opacity:0;transform:translateY(-12px) scale(.96)}to{opacity:1;transform:none}}\n@keyframes toast{')

# 6 logic additions
rep("      hasToast: !!s.toast, toastMsg: s.toast,",
"""      modalTf: s.sheetClosing ? 'translateY(-48%) scale(.97)' : 'translateY(-50%)',
      modalOp: s.sheetClosing ? 0 : 1,
      modalTr: 'opacity .22s ease,transform .22s cubic-bezier(.32,.72,0,1)',
      hasToast: !!s.toast, toastMsg: s.toast,""")
rep("  componentDidMount() {","""  componentDidMount() {
    this.onArrow = (e) => {
      const s = this.S; if (s.screen !== 'app' || s.tab !== 'find' || s.sheet || s.fly) return;
      const t = e.target; if (t && /INPUT|TEXTAREA/.test(t.tagName || '')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.decide('right', 0); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.decide('left', 0); }
    };
    try { document.addEventListener('keydown', this.onArrow); } catch (x) {}""")
rep("    this.timers.forEach(clearTimeout);\n","    this.timers.forEach(clearTimeout);\n    try { document.removeEventListener('keydown', this.onArrow); } catch (x) {}\n")

# 7 screens added for teams, and the offline note
rep('<div style="position:absolute;inset:0;padding:64px 20px 28px;display:flex;flex-direction:column;animation:fade .4s both">',
    '<div style="position:absolute;top:0;bottom:0;left:50%;width:460px;margin-left:-230px;padding:56px 0 28px;display:flex;flex-direction:column;animation:fade .4s both">',2)
rep('position:absolute;left:50%;bottom:112px;transform:translateX(-50%);z-index:70','position:absolute;left:calc(50% + 132px);bottom:28px;transform:translateX(-50%);z-index:70')

# 8 adaptive: sizes come from variables that change with the window width
s=s.replace('left:50%;width:460px;margin-left:-230px','left:0;right:0;width:460px;max-width:calc(100% - 32px);margin:0 auto')
s=s.replace('left:264px','left:var(--sbw)')
s=s.replace('padding:40px 48px','padding:40px var(--pad)')
s=s.replace('width:232px;z-index:40','width:var(--sbi);z-index:40')
s=s.replace('grid-template-columns:repeat(2,minmax(0,1fr))','grid-template-columns:repeat(var(--cols),minmax(0,1fr))')
s=s.replace('left:calc(50% + 132px)','left:calc(50% + var(--sbw)/2)')
s=s.replace('class="glass">\n  <div style="display:flex;align-items:center;gap:8px;padding:0 8px 12px"><span style="font-size:22px','class="glass dside">\n  <div style="display:flex;align-items:center;gap:8px;padding:0 8px 12px"><span class="lbl" style="font-size:22px')
for w in ('Fixes','Features','Find','Chat'): s=s.replace('</svg>'+w, '</svg><span class="lbl">'+w+'</span>',1)
s=s.replace('</svg>New item</button>','</svg><span class="lbl">New item</span></button>')
s=s.replace('<span style="display:flex;flex-direction:column;min-width:0"><span style="font-size:14px;font-weight:600;white-space:nowrap','<span class="lbl" style="display:flex;flex-direction:column;min-width:0"><span style="font-size:14px;font-weight:600;white-space:nowrap')
s=s.replace('position:absolute;top:0;bottom:0;left:var(--sbw);right:0;padding:40px var(--pad) 0;display:flex;flex-direction:column;','position:absolute;top:0;bottom:0;left:var(--sbw);right:0;padding:40px var(--pad) 0;display:flex;flex-direction:column;overflow-y:auto;')
assert s.count('class="glass dside"')==1 and s.count('class="lbl"')>=5 and s.count('var(--sbw)')>=5, (s.count('class="glass dside"'), s.count('class="lbl"'), s.count('var(--sbw)'))
css = '.dk{--sbw:264px;--sbi:232px;--pad:48px;--cols:2}\n@media (max-width:1000px){.dk{--sbw:104px;--sbi:72px;--pad:28px}.dside{padding:16px 8px 8px!important}.dside .lbl{display:none!important}.dside button{justify-content:center!important;padding:0!important}.dside>div:first-child{display:none!important}}\n@media (max-width:760px){.dk{--cols:1;--pad:20px}}\n'
s=s.replace('.scroll{overflow-y:auto;scrollbar-width:none}', css+'.scroll{overflow-y:auto;scrollbar-width:none}',1)
assert '--sbw:264px' in s
open('/tmp/cm/ios/docket-ios/web/Desktop.dc.html','w').write(s)
print('ok',len(s))
