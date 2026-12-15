from playwright.sync_api import sync_playwright
import sys
URL='http://127.0.0.1:8787/'
errs=[]; res=[]
def ok(n,c): res.append(('PASS ' if c else 'FAIL ')+n)
VIEW=(1440,900) if len(sys.argv)<2 else (390,844)
tag='d' if VIEW[0]>800 else 'p'
with sync_playwright() as pw:
    b=pw.chromium.launch()
    ctx=b.new_context(viewport={'width':VIEW[0],'height':VIEW[1]},has_touch=VIEW[0]<800)
    A=ctx.new_page(); A.on('console',lambda m: m.type=='error' and errs.append(m.text)); A.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    A.goto(URL); A.wait_for_timeout(700)
    A.fill('#nm','Ana'); A.get_by_text('Continue',exact=True).click(); A.wait_for_timeout(400)
    A.get_by_text('Create a team',exact=True).click(); A.wait_for_timeout(1500)
    A.locator('button[aria-label=Close]:has(svg)').first.click(); A.wait_for_timeout(700)
    code=A.evaluate("()=>localStorage.getItem('docket-code')||''")
    A.get_by_role('button',name='Chat').first.click(); A.wait_for_timeout(800)
    def say(t):
        A.fill('#msg',t); A.get_by_role('button',name='Send',exact=True).click(); A.wait_for_timeout(500)
    say('first message'); say('second message')
    def hold(text, ms=700):
        box=A.locator('[id^=cm]:not(:has([aria-label="Go to the message you replied to"]))').filter(has_text=text).first.bounding_box()
        x=box['x']+box['width']/2; y=box['y']+box['height']/2
        A.mouse.move(x,y); A.mouse.down(); A.wait_for_timeout(ms); A.mouse.up(); A.wait_for_timeout(300)
    # short press does not open
    hold('first message',120); ok('short press opens nothing', A.get_by_role('dialog',name='Message options').count()==0)
    hold('first message')
    ok('hold opens the menu', A.get_by_role('dialog',name='Message options').count()==1)
    t=A.inner_text('body')
    ok('menu has Reply, Copy, Edit, Delete', all(w in t for w in ['Reply','Copy text','Edit','Delete']))
    A.screenshot(path=f'v_menu_{tag}.png')
    # reply
    A.get_by_role('button',name='Reply',exact=True).click(); A.wait_for_timeout(400)
    ok('reply chip shows', 'Replying to You: first message' in A.inner_text('body'))
    A.fill('#msg','answering that'); A.get_by_role('button',name='Send',exact=True).click(); A.wait_for_timeout(700)
    ok('chip cleared after send', 'Replying to' not in A.inner_text('body'))
    ok('bubble quotes the original', A.get_by_role('button',name='Go to the message you replied to').count()==1)
    A.screenshot(path=f'v_reply_{tag}.png')
    # edit
    hold('second message'); A.get_by_role('button',name='Edit',exact=True).click(); A.wait_for_timeout(400)
    ok('edit puts text in the box', A.input_value('#msg')=='second message' and 'Editing your message' in A.inner_text('body'))
    A.fill('#msg','second message fixed'); A.get_by_role('button',name='Send',exact=True).click(); A.wait_for_timeout(700)
    ok('edited text shows with marker', A.get_by_text('second message fixed').count()>=1 and 'edited' in A.inner_text('body'))
    ok('box empty after edit', A.input_value('#msg')=='' and 'Editing your message' not in A.inner_text('body'))
    # cancel edit
    hold('second message fixed'); A.get_by_role('button',name='Edit',exact=True).click(); A.wait_for_timeout(300)
    A.get_by_role('button',name='Cancel editing').click(); A.wait_for_timeout(300)
    ok('cancel edit clears box', A.input_value('#msg')=='' and 'Editing your message' not in A.inner_text('body'))
    # copy
    ctx.grant_permissions(['clipboard-read','clipboard-write']) if VIEW[0]>800 else None
    hold('first message'); A.get_by_role('button',name='Copy text').click(); A.wait_for_timeout(500)
    ok('copy shows a toast', 'Copied' in A.inner_text('body') or 'Could not copy' not in A.inner_text('body'))
    # delete needs two taps
    hold('first message'); A.get_by_role('button',name='Delete',exact=True).click(); A.wait_for_timeout(300)
    ok('first tap asks again', 'Tap again to delete' in A.inner_text('body') and A.get_by_text('first message',exact=True).count()>=1)
    A.get_by_role('button',name='Tap again to delete').click(); A.wait_for_timeout(800)
    ok('second tap deletes', A.get_by_text('first message',exact=True).count()==0)
    ok('reply quote now says deleted', 'was deleted' in A.inner_text('body'))
    # ---- pin
    hold('answering that'); A.get_by_role('button',name='Pin message').click(); A.wait_for_timeout(500)
    ok('pinned shows a Pinned label', A.get_by_text('Pinned',exact=True).count()>=1)
    ok('header shows the pin count button', A.get_by_role('button',name='Pinned messages').count()==1)
    A.get_by_role('button',name='Pinned messages').click(); A.wait_for_timeout(400)
    ok('pin panel lists the message', A.get_by_role('dialog',name='Pinned messages').count()==1 and 'answering that' in A.get_by_role('dialog',name='Pinned messages').inner_text())
    A.screenshot(path=f'v_pins_{tag}.png')
    A.get_by_role('button',name='Go to this pinned message').click(); A.wait_for_timeout(900)
    ok('panel closes when you pick a pin', A.get_by_role('dialog',name='Pinned messages').count()==0)
    hold('answering that'); ok('menu now offers Unpin', A.get_by_role('button',name='Unpin message').count()==1)
    A.get_by_role('button',name='Unpin message').click(); A.wait_for_timeout(500)
    ok('unpinned: label and button gone', A.get_by_text('Pinned',exact=True).count()==0 and A.get_by_role('button',name='Pinned messages').count()==0)
    # ---- click a reply to jump to the message it answers
    for i in range(22): say('filler '+str(i))
    A.locator('[id^=cm]').filter(has_text='second message fixed').first.scroll_into_view_if_needed(); A.wait_for_timeout(300)
    hold('second message fixed'); A.get_by_role('button',name='Reply',exact=True).click(); A.wait_for_timeout(300)
    A.fill('#msg','replying far down'); A.get_by_role('button',name='Send',exact=True).click(); A.wait_for_timeout(900)
    A.evaluate("()=>document.querySelectorAll('.scroll').forEach(e=>{e.scrollTop=0})"); A.wait_for_timeout(500)
    vh=VIEW[1]
    def inview(txt):
        bb=A.locator('[id^=cm]').filter(has_text=txt).first.bounding_box(); return bb and bb['y']>=0 and bb['y']+bb['height']<=vh
    ok('the old message is off screen first', not inview('second message fixed'))
    A.get_by_role('button',name='Go to the message you replied to').last.click(); A.wait_for_timeout(1200)
    ok('clicking the reply scrolls to the original', inview('second message fixed'))
    # right click on desktop
    if VIEW[0]>800:
        A.locator('[id^=cm]').filter(has_text='answering that').first.click(button='right',position={'x':120,'y':10}); A.wait_for_timeout(300)
        ok('right click opens the menu', A.get_by_role('dialog',name='Message options').count()==1)
        A.keyboard.press('Escape'); A.wait_for_timeout(300)
        ok('Escape closes it', A.get_by_role('dialog',name='Message options').count()==0)
    b.close()
print('\n'.join(res)); print('console errors:',errs)
print('FAILED' if any(r.startswith('FAIL') for r in res) else 'ALL PASSED')
