from playwright.sync_api import sync_playwright
import json,sys
URL='http://127.0.0.1:8787/'; res=[]; errs=[]
def ok(n,c): res.append(('PASS ' if c else 'FAIL ')+n)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    P=ctx.new_page(); P.on('pageerror',lambda e: errs.append(str(e)))
    P.goto(URL); P.wait_for_timeout(600)
    P.fill('#nm','Zed'); P.get_by_text('Continue',exact=True).click(); P.wait_for_timeout(300)
    P.get_by_text('Create a team',exact=True).click(); P.wait_for_timeout(1500)
    code=json.loads(P.evaluate("()=>localStorage.getItem('docket-session')"))['code']; sess=json.loads(P.evaluate("()=>localStorage.getItem('docket-session')"))
    P.mouse.click(195,15); P.wait_for_timeout(800)
    P.get_by_role('button',name='Chat').first.click(); P.wait_for_timeout(600)
    for t in ('first message','second message'):
        P.fill('#msg',t); P.keyboard.press('Enter'); P.wait_for_timeout(500)
    B=b.new_context(viewport={'width':390,'height':844}).new_page(); B.goto(URL); B.wait_for_timeout(500)
    B.fill('#nm','Bob'); B.get_by_text('Continue',exact=True).click(); B.wait_for_timeout(300)
    B.fill('#tc',code); B.get_by_role('button',name='Join',exact=True).click(); B.wait_for_timeout(1200); B.get_by_text('I am new here').click(); B.wait_for_timeout(1800)
    B.get_by_role('button',name='Chat').first.click(); B.wait_for_timeout(600)
    B.fill('#msg','hello from bob'); B.keyboard.press('Enter'); B.wait_for_timeout(800)
    P.wait_for_timeout(1500)
    def bubble(text): return P.locator('[data-bub]',has_text=text).first
    def swipe(loc,dist,hold=False):
        bx=loc.bounding_box(); y=bx['y']+bx['height']/2; x=bx['x']+bx['width']-20
        P.mouse.move(x,y); P.mouse.down()
        steps=12
        for i in range(1,steps+1): P.mouse.move(x-dist*i/steps,y,steps=1); P.wait_for_timeout(15)
        return x,y
    b1=bubble('hello from bob')
    swipe(b1,70)
    st=P.evaluate("()=>{const r=document.querySelector('[data-row]:has([data-bub]:not([style*=\"background:var(--ink)\"]))');const i=document.querySelectorAll('.swi.on').length;return {i}}")
    ok('indicator turns on past the reply distance', P.locator('.swi.on').count()==1)
    ok('row moved left', P.evaluate("()=>[...document.querySelectorAll('[data-row]')].some(r=>/translate(3d|X)\\(-/.test(r.style.transform))"))
    P.screenshot(path='sw_reply.png')
    P.mouse.up(); P.wait_for_timeout(500)
    ok('reply chip shown after swipe', 'hello from bob' in P.inner_text('body') and P.locator('text=Replying').count()+P.locator('[aria-label*="eply"]').count()>0)
    P.locator('button[aria-label*="ancel"]').first.click() if P.locator('button[aria-label*="Cancel reply"]').count() else None
    # own message: short swipe replies, long swipe edits
    mine=bubble('second message')
    swipe(mine,70); ok('own message shows reply at short swipe', P.locator('.swi.on:not(.edit)').count()==1); P.mouse.up(); P.wait_for_timeout(400)
    mine=bubble('second message')
    swipe(mine,150); ok('own message shows edit at long swipe', P.locator('.swi.on.edit').count()==1); P.screenshot(path='sw_edit.png'); P.mouse.up(); P.wait_for_timeout(500)
    ok('edit mode entered with the text', P.input_value('#msg')=='second message')
    P.fill('#msg',''); 
    # others' message cannot edit
    b1=bubble('hello from bob'); swipe(b1,150); ok('others: only reply (no edit icon)', P.locator('.swi.on.edit').count()==0 and P.locator('.swi.on').count()==1); P.mouse.up(); P.wait_for_timeout(400)
    # short swipe does nothing
    b1=bubble('hello from bob'); swipe(b1,25); ok('short swipe: no indicator on', P.locator('.swi.on').count()==0); P.mouse.up(); P.wait_for_timeout(400)
    # hold still opens the menu, with press class
    b1=bubble('first message'); bx=b1.bounding_box(); P.mouse.move(bx['x']+30,bx['y']+10); P.mouse.down(); P.wait_for_timeout(250)
    ok('press animation class while holding', 'mpress' in (b1.get_attribute('class') or ''))
    P.wait_for_timeout(400); ok('menu opens on hold', P.locator('[aria-label="Message options"]').count()==1); P.mouse.up()
    P.keyboard.press('Escape'); P.wait_for_timeout(300)
    b.close()
print('\n'.join(res),errs)
