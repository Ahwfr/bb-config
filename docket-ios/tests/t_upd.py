from playwright.sync_api import sync_playwright
import json
URL='http://127.0.0.1:8787/'; res=[]; errs=[]
def ok(n,c): res.append(('PASS ' if c else 'FAIL ')+n)
def rel(tag,names): return {'tag_name':tag,'draft':False,'prerelease':False,'assets':[{'name':n,'size':1000,'browser_download_url':f'https://github.com/Ahwfr/bb-config/releases/download/{tag}/{n}','digest':'sha256:abc'} for n in names]}
REL=[rel('docket-desktop-build-9',['Docket.exe','Docket-x86_64.AppImage']),rel('docket-android-build-30',['Docket.apk']),rel('docket-ios-build-40',['Docket.ipa'])]
def run(plat,init,expect_name):
    with sync_playwright() as pw:
        b=pw.chromium.launch(); ctx=b.new_context(viewport={'width':1100,'height':760})
        ctx.route('https://api.github.com/**',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps(REL)))
        ctx.add_init_script(init)
        P=ctx.new_page(); P.on('pageerror',lambda e:errs.append(str(e)))
        P.goto(URL); P.wait_for_timeout(600)
        P.fill('#nm','Zed'); P.get_by_text('Continue',exact=True).click(); P.wait_for_timeout(300)
        P.get_by_text('Create a team',exact=True).click(); P.wait_for_timeout(1800)
        txt=P.inner_text('body'); ok(plat+': update row shown','App updates' in txt)
        P.get_by_role('button',name='Check',exact=True).click(); P.wait_for_timeout(1200)
        txt=P.inner_text('body')
        ok(plat+': offers update', P.get_by_role('button',name='Update',exact=True).count()+P.get_by_role('button',name='Download',exact=True).count()==1)
        P.screenshot(path=f'upd_{plat}.png')
        P.get_by_role('button',name='Update',exact=True).or_(P.get_by_role('button',name='Download',exact=True)).click(); P.wait_for_timeout(500)
        got=P.evaluate("()=>window.__got||null"); ok(plat+': got '+str(got)[:90], bool(got) and expect_name in got[0])
        b.close()
run('win',"window.DocketDesktop={canUpdate:true,platform:'win32',build:5,update:(u,s,h)=>{window.__got=[u,s,h]}}",'Docket.exe')
run('linux',"window.DocketDesktop={canUpdate:true,platform:'linux',build:5,update:(u,s,h)=>{window.__got=[u,s,h]}}",'AppImage')
run('android',"window.DocketAndroid={install:(u,s,h)=>{window.__got=[u,s,h]},appVersion:()=>'3',open:()=>{}}",'Docket.apk')
# plain browser: no update row
with sync_playwright() as pw:
    b=pw.chromium.launch(); P=b.new_page(viewport={'width':1100,'height':760}); P.on('pageerror',lambda e:errs.append(str(e)))
    P.goto(URL); P.wait_for_timeout(500); P.fill('#nm','Zed'); P.get_by_text('Continue',exact=True).click(); P.wait_for_timeout(300)
    P.get_by_text('Create a team',exact=True).click(); P.wait_for_timeout(1800)
    ok('web: no update row','App updates' not in P.inner_text('body')); b.close()
print('\n'.join(res)); print('errors:',errs)
