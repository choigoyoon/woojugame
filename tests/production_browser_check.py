"""Trusted touch flows. Only the initial legacy wallet is seeded for migration/shop coverage."""
import json, math, mimetypes
from browser_support import ArcadeBrowser, OUTPUT, ROOT

report={'checks':[],'viewports':0}
with ArcadeBrowser() as h:
    # Fixture is an existing 0.3 wallet, not an in-game debug reward endpoint.
    h.page.evaluate("window.dispatchEvent(new Event('pagehide'));localStorage.setItem('uju-arcade-profile',JSON.stringify({version:2,coins:3500,owned:['pilot','coral','none'],equipped:{head:'pilot',body:'coral',back:'none'}}))")
    h.reload();h.advance(64)
    assert h.state()['profile']['version']==4
    h.tap('parents');question=h.state()['center']['question']
    def digits(value):
        for digit in str(value):h.tap('digit-'+digit)
        h.tap('confirm');h.advance(32)
    digits(question[0]*question[1]);assert h.state()['center']['stage']=='dashboard'
    h.tap('change-pin');digits('2468');assert h.state()['center']['stage']=='pin-confirm';digits('2468')
    h.page.wait_for_function("()=>window.__uju.snapshot().center.stage==='dashboard'")
    h.tap('haptics');assert not h.state()['profile']['settings']['haptics']
    h.capture('production-parent');h.tap('home');h.tap('avatar')
    h.tap('part-3');h.tap('buy');assert h.state()['center']['stage']=='pin-buy'
    digits('0808');h.page.wait_for_function("()=>window.__uju.snapshot().profile.parent.attempts===1")
    assert h.state()['profile']['coins']==3500
    digits('2468');h.page.wait_for_function("()=>window.__uju.snapshot().center.stage==='shop'")
    assert h.state()['profile']['coins']==3000 and h.state()['profile']['equipped']['head']=='crown'
    h.tap('buy');assert h.state()['profile']['coins']==3000
    h.tap('tab-body');h.tap('part-2');h.tap('buy');h.tap('tab-back');h.tap('part-2');h.tap('buy')
    assert h.state()['profile']['equipped']=={'head':'crown','body':'armor','back':'jet'}
    h.capture('production-shop');h.tap('home')
    report['checks'].append('v2 migration, multiplication gate, confirmed PIN change, old PIN rejected, coin+PIN purchase, duplicate purchase idempotent, all equipment slots')

    h.tap('mode-runner')
    for _ in range(2400):
        if h.dismiss_burst():h.advance(32);continue
        r=h.state()['runner']
        if r['goldMs']>0:break
        words=[i for i in r['items'] if i['kind']=='word' and i['sentence']==r['sentence'] and i['slot']==r['slot'] and i['x']>175]
        if words:
            tgt=min(words,key=lambda w:w['x'])
            if r['lane']<tgt['lane']:h.tap('runner-right')
            elif r['lane']>tgt['lane']:h.tap('runner-left')
        else:
            threats=[i for i in r['items'] if i['kind']=='obstacle' and i['lane']==r['lane'] and 180<i['x']<330]
            if threats and r['y']==0:h.tap('runner-jump')
        h.advance(50)
    assert h.state()['runner']['goldMs']>0,h.state()['runner']
    h.capture('production-runner-gold')
    assert h.state()['profile']['stats']['sentences']==1
    h.home();coins=h.state()['profile']['coins'];h.reload();h.advance(64)
    assert h.state()['profile']['coins']==coins and not h.state()['runner']['recovered']
    report['checks'].append('three words headed through trusted held jumps, sentence reward/gold rush, page reload preserves power and wallet')

    h.tap('mode-plaza');h.capture('production-plaza-mission');h.tap('plaza-start')
    def move_to(tx,tz,max_steps=150):
        x,y=h.point(360,1090)
        h.cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'id':1,'x':x,'y':y}]})
        for _ in range(max_steps):
            if h.dismiss_burst():
                h.advance(32)
                h.cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'id':1,'x':x,'y':y}]})
            s=h.state()['plaza'];dx=tx-s['x'];dz=tz-s['z']
            if math.hypot(dx,dz)<.14 or s['phase']!='active':break
            sx=(dx-dz)*44;sy=(dx+dz)*33;length=math.hypot(sx,sy)
            force=min(1,math.hypot(dx,dz)*2);px,py=h.point(360+sx/length*85*force,1090+sy/length*85*force)
            h.cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'id':1,'x':px,'y':py}]});h.advance(50)
        h.cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    # Navigate around tempting pickups via a grid path; hazards cause only a temporary stop.
    def path_to(tx,tz):
        import heapq
        s=h.state()['plaza'];start=(round(s['x']*5),round(s['z']*5));goal=(round(tx*5),round(tz*5))
        bad=[i for i in s['items'] if i['kind'] not in [m['kind'] for m in s['mission']]]
        queue=[(0,start)];prev={start:None};cost={start:0}
        while queue:
            _,q=heapq.heappop(queue)
            if q==goal:break
            for dx,dz in [(1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)]:
                n=(q[0]+dx,q[1]+dz)
                if max(abs(n[0]),abs(n[1]))>17:continue
                if any(math.hypot(n[0]/5-i['x'],n[1]/5-i['z'])<.68 for i in bad):continue
                value=cost[q]+math.hypot(dx,dz)
                if value<cost.get(n,1e9):cost[n]=value;prev[n]=q;heapq.heappush(queue,(value+math.hypot(n[0]-goal[0],n[1]-goal[1]),n))
        assert goal in prev,'No safe route';path=[];node=goal
        while prev[node] is not None:path.append(node);node=prev[node]
        for node in reversed(path):move_to(node[0]/5,node[1]/5,50)
    targets=[i for i in h.state()['plaza']['items'] if i['kind'] in [m['kind'] for m in h.state()['plaza']['mission']]]
    for item in targets:path_to(item['x'],item['z'])
    assert h.state()['plaza']['ready'],h.state()['plaza']
    path_to(0,3.15);assert h.state()['plaza']['phase']=='success',h.state()['plaza'];h.capture('production-plaza-clear')
    assert h.state()['profile']['stats']['missionWins']==1
    h.home();report['checks'].append('floating joystick collects exact cargo around decoys and moving hazards, captain delivery pays once')

    for mode in ['stairs','battle','runner','plaza','profile','parents']:
        h.tap('avatar' if mode=='profile' else 'parents' if mode=='parents' else 'mode-'+mode)
        if mode=='plaza':h.advance(1000);h.tap('plaza-start')
        for width,height in [(360,800),(412,915),(344,882),(768,1024),(1024,1366),(915,412)]:
            h.page.set_viewport_size({'width':width,'height':height});h.advance(32)
            box=h.page.locator('#game').bounding_box();assert abs(box['width']/box['height']-9/16)<.001
            for node in h.page.locator('.ui-control:visible').all():
                q=node.bounding_box();assert q['x']>=-.1 and q['x']+q['width']<=width+.1 and q['y']>=47.9 and q['y']+q['height']<=height-47.9,(mode,node.get_attribute('id'),q)
            assert h.state()['activeInputs']==0 and h.state()['dragId'] is None
            report['viewports']+=1
        h.page.set_viewport_size({'width':412,'height':915});h.advance(64)
        if mode in ['stairs','battle','runner','plaza']:
            h.page.evaluate("window.dispatchEvent(new Event('pagehide'))");before=h.state()[mode]['elapsedMs'];h.advance(2000);assert h.state()[mode]['elapsedMs']==before
            h.page.evaluate("window.dispatchEvent(new Event('pageshow'))");h.advance(64)
            # Exercise visibility/focus handlers with explicit platform state; headless focus emulation keeps real tabs focused.
            h.page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))")
            frozen=h.state()[mode]['elapsedMs'];h.advance(1500);assert h.state()['paused'] and h.state()[mode]['elapsedMs']==frozen
            h.page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");h.advance(64)
            h.page.evaluate("Object.defineProperty(document,'hasFocus',{configurable:true,value:()=>false});window.dispatchEvent(new Event('blur'))");h.advance(100)
            assert h.state()['paused'];h.page.evaluate("delete document.hasFocus;window.dispatchEvent(new Event('focus'))");h.advance(64)
            assert not h.state()['paused']
        h.capture('production-equipped-'+mode);h.home()
    report['checks'].append('all four equipped avatars, 36 viewport/rotation/fold combinations, visibilitychange/pagehide, focus handler pause, hidden timer freeze and cleared controls')

    # Verify the actual staged Android WebViewAssetLoader bundle (android/app/src/main/assets/index.html)
    # under https://appassets.androidplatform.net/dist/index.html?debug with zero external network access across all 12 modes!
    android_root = (ROOT / 'android/app/src/main/assets').resolve()
    actx = h.browser.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
    apage = actx.new_page()
    a_errors, a_404s = [], []
    apage.on('pageerror', lambda err: a_errors.append(str(err)))
    def handle_android_asset(route):
        url = route.request.url.split('?')[0]
        prefix = 'https://appassets.androidplatform.net/dist/'
        if not url.startswith(prefix):
            a_404s.append(f'external-blocked:{url}')
            route.abort()
            return
        rel = url[len(prefix):] or 'index.html'
        fpath = (android_root / rel).resolve()
        if not str(fpath).startswith(str(android_root)) or not fpath.is_file():
            a_404s.append(f'404:{rel}')
            route.fulfill(status=404, body='Not found')
            return
        ctype = mimetypes.guess_type(str(fpath))[0] or ('font/ttf' if fpath.suffix == '.ttf' else 'application/octet-stream')
        route.fulfill(status=200, content_type=ctype, body=fpath.read_bytes())
    apage.route('**/*', handle_android_asset)
    apage.goto('https://appassets.androidplatform.net/dist/index.html?debug')
    apage.wait_for_function('()=>Boolean(window.__uju)')
    assert apage.locator('#apk-qr-open').is_hidden(), 'APK QR button must stay hidden inside Android WebViewAssetLoader origin'

    for floor1_mode in ['starrun', 'starcode', 'merge', 'breaker', 'shooter', 'survivor', 'battle', 'stairs', 'runner', 'plaza']:
        apage.locator(f'#mode-{floor1_mode}').tap()
        apage.wait_for_function(f"()=>window.__uju.snapshot().screen === '{floor1_mode}'")
        apage.wait_for_timeout(860)
        apage.locator('#home').tap()
        apage.wait_for_function("()=>window.__uju.snapshot().screen === 'lobby'")

    apage.locator('#lobby-deck').tap()
    apage.wait_for_function('()=>window.__uju.snapshot().lobbyDeck === 1')
    for floor2_mode in ['prism', 'orbit']:
        apage.locator(f'#mode-{floor2_mode}').tap()
        apage.wait_for_function(f"()=>window.__uju.snapshot().screen === '{floor2_mode}'")
        apage.wait_for_timeout(200)
        apage.locator('#home').tap()
        apage.wait_for_function("()=>window.__uju.snapshot().screen === 'lobby'")

    assert not a_errors and not a_404s, (a_errors, a_404s)
    actx.close()
    report['checks'].append('staged Android WebViewAssetLoader /dist/index.html bundle boots offline with 0 404s, hides off-store QR, and runs all 12 modes across Floor 1 & Floor 2')

    # Verify Zero-Click (0 pointer/touch events!) End-to-End Chromebook / D-Pad Conversion Funnel:
    # ?trial=1 boot -> Codex sibling gate -> Parents D-Pad arithmetic gate -> #pass-unlock -> UJU1 #backup-modal -> Sibling 2 switch -> Floor 2 PrismMaze solve!
    kctx = h.browser.new_context(viewport={'width': 430, 'height': 860}, device_scale_factor=2)
    kpage = kctx.new_page()
    k_errors = []
    kpage.on('pageerror', lambda err: k_errors.append(str(err)))
    kpage.goto(h.page.url.split('?')[0] + '?trial=1&debug=1', wait_until='networkidle')
    kpage.wait_for_function('() => Boolean(window.__uju && window.__uju.snapshot())')

    kpage.keyboard.press('ArrowUp')
    kpage.keyboard.press('Space')
    kpage.wait_for_function("() => window.__uju.snapshot().screen === 'codex'")
    kpage.keyboard.press('ArrowUp')
    kpage.keyboard.press('ArrowUp')
    kpage.keyboard.press('ArrowRight')
    kpage.keyboard.press('Space')
    assert kpage.evaluate('() => window.__uju.snapshot().codex.activeSlot') == 0
    kpage.keyboard.press('Escape')
    kpage.wait_for_function("() => window.__uju.snapshot().screen === 'lobby'")

    for _ in range(10): kpage.keyboard.press('ArrowDown')
    for _ in range(6): kpage.keyboard.press('ArrowLeft')
    kpage.keyboard.press('ArrowRight')
    kpage.keyboard.press('Space')
    kpage.wait_for_function("() => window.__uju.snapshot().screen === 'parents'")
    kq = kpage.evaluate('() => window.__uju.snapshot().center.question')
    kans = str(kq[0] * kq[1])
    kpos = {'1':(0,0),'2':(0,1),'3':(0,2),'4':(1,0),'5':(1,1),'6':(1,2),'7':(2,0),'8':(2,1),'9':(2,2),'erase':(3,0),'0':(3,1),'confirm':(3,2)}
    kpage.keyboard.press('Space') # wakes D-Pad focus ring cleanly on (0,0) = '1' without scrambling kq!
    kcur = (0, 0)
    def kdpad(cur, tgt):
        r0, c0 = cur; r1, c1 = tgt
        while r0 < r1: kpage.keyboard.press('ArrowDown'); r0 += 1
        while r0 > r1: kpage.keyboard.press('ArrowUp'); r0 -= 1
        while c0 < c1: kpage.keyboard.press('ArrowRight'); c0 += 1
        while c0 > c1: kpage.keyboard.press('ArrowLeft'); c0 -= 1
        return (r1, c1)
    for ch in kans:
        kcur = kdpad(kcur, kpos[ch])
        kpage.keyboard.press('Space')
    kcur = kdpad(kcur, kpos['confirm'])
    kpage.keyboard.press('Space')
    kpage.wait_for_function("() => window.__uju.snapshot().center.stage === 'dashboard'")

    for _ in range(10): kpage.keyboard.press('ArrowDown')
    kpage.keyboard.press('Space')
    assert kpage.evaluate('() => window.__ujuBilling.status().unlocked === true')
    kpage.keyboard.press('ArrowUp')
    kpage.keyboard.press('ArrowLeft')
    kpage.keyboard.press('Space')
    kpage.wait_for_function('() => window.__uju.snapshot().academy.backupModalOpen === true')
    assert kpage.evaluate('() => document.activeElement?.id') == 'backup-action-btn'
    kpage.keyboard.press('Escape')
    kpage.wait_for_function('() => window.__uju.snapshot().academy.backupModalOpen === false')
    kpage.keyboard.press('Escape')
    kpage.wait_for_function("() => window.__uju.snapshot().screen === 'lobby'")

    for _ in range(11): kpage.keyboard.press('ArrowUp')
    kpage.keyboard.press('ArrowDown')
    kpage.keyboard.press('Space')
    kpage.wait_for_function("() => window.__uju.snapshot().screen === 'codex'")
    kpage.keyboard.press('ArrowUp')
    kpage.keyboard.press('ArrowUp')
    kpage.keyboard.press('ArrowRight')
    kpage.keyboard.press('Space')
    assert kpage.evaluate('() => window.__uju.snapshot().codex.activeSlot') == 1
    kpage.keyboard.press('Escape')
    kpage.wait_for_function("() => window.__uju.snapshot().screen === 'lobby'")

    kpage.keyboard.press('KeyZ')
    kpage.wait_for_function('() => window.__uju.snapshot().lobbyDeck === 1')
    kpage.keyboard.press('ArrowLeft')
    kpage.keyboard.press('Space')
    kpage.wait_for_function("() => window.__uju.snapshot().screen === 'prism'")
    kpage.keyboard.press('ArrowRight'); kpage.keyboard.press('ArrowRight'); kpage.keyboard.press('Space')
    kpage.keyboard.press('ArrowUp'); kpage.keyboard.press('ArrowUp'); kpage.keyboard.press('Space')
    assert kpage.evaluate('() => window.__uju.snapshot().prism.won === true')
    assert not k_errors, k_errors
    kctx.close()
    report['checks'].append('zero-click (0 pointer/touch events) end-to-end Chromebook/D-Pad funnel: ?trial=1 gate, D-Pad multiplication gate, #pass-unlock, UJU1 modal focus, Sibling 2 unlock, Floor 2 PrismMaze solve')

    assert not h.errors and not h.failures,(h.errors,h.failures)
    report['errors']=h.errors;report['coins']=h.state()['profile']['coins'];report['stats']=h.state()['profile']['stats']
    (OUTPUT/'production-browser-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(report,ensure_ascii=False,indent=2))
