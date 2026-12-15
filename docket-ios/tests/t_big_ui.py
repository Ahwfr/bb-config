from playwright.sync_api import sync_playwright
URL='http://127.0.0.1:8787/'; errs=[]; res=[]
def ok(n,c): res.append(('PASS ' if c else 'FAIL ')+n)
with sync_playwright() as pw:
    b=pw.chromium.launch(); A=b.new_context(viewport={'width':1440,'height':900}).new_page()
    A.on('console',lambda m: m.type=='error' and errs.append(m.text)); A.on('pageerror',lambda e: errs.append(str(e)))
    A.goto(URL); A.wait_for_timeout(600); A.fill('#nm','Ana'); A.get_by_text('Continue',exact=True).click(); A.wait_for_timeout(300)
    A.get_by_text('Create a team',exact=True).click(); A.wait_for_timeout(1500)
    A.locator('button[aria-label=Close]:has(svg)').first.click(); A.wait_for_timeout(500)
    A.get_by_text('New item',exact=True).click(); A.wait_for_timeout(600)
    A.fill('#at','Big file post')
    A.locator('input[aria-label="Add a file, picture, video or audio"]').first.set_input_files('big75.bin')
    seen=set()
    for i in range(120):
        t=A.inner_text('body')
        import re
        for m in re.findall(r'(\d+)%',t): seen.add(int(m))
        if A.get_by_role('button',name='Remove this attachment').count() and '%' not in t.split('Big file post')[-1][:400]: pass
        A.wait_for_timeout(500)
        if i>4 and not A.locator('[role=progressbar]').count() and len(seen)>0: break
    ok('progress was shown while it went up', len(seen)>2)
    A.wait_for_timeout(1500)
    ok('75 MB file attached with no size error', 'up to 50' not in A.inner_text('body') and A.get_by_text('big75.bin').count()>=1)
    A.get_by_text('Add fix',exact=True).click(); A.wait_for_timeout(1500)
    A.locator('button[aria-label="Show or hide details"]').first.click(); A.wait_for_timeout(600)
    ok('post shows the big file card', A.get_by_text('big75.bin',exact=True).count()>=1)
    code=A.evaluate("()=>JSON.parse(localStorage.getItem('docket-session')).code")
    mid=A.evaluate("()=>JSON.parse(localStorage.getItem('docket-canon')).items[0].media[0].id")
    n=A.evaluate("async ([c,i])=>{const r=await fetch('/api/media/'+c+'/'+i,{method:'HEAD'});return r.headers.get('content-length')}",[code,mid])
    ok('server holds all 75000000 bytes', n=='75000000')
    b.close()
print('\n'.join(res)); print('errors:',errs); print('FAILED' if any(r.startswith('FAIL') for r in res) else 'ALL PASSED')
