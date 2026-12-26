"""Seeded trusted CDP touches + Chromebook physical keyboard bursts, multi-floor 12-mode Robo/Monkey fuzzing, __ujuBack probes, and heap audit."""
import json,random
from browser_support import ArcadeBrowser, OUTPUT
rng=random.Random(20261120)
MODES=['stairs','battle','runner','plaza','starrun','starcode','merge','breaker','shooter','survivor','prism','orbit']
KEYS=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Digit1','Digit2','Backspace','KeyZ']
report={'seed':20261120,'modesCovered':MODES,'touchEvents':0,'keyEvents':0,'backProbes':0,'cycles':0,'reloads':0,'heap':[],'errors':[]}
with ArcadeBrowser() as h:
    def touch(kind,points):
        h.cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':h.point(x,y)[0],'y':h.point(x,y)[1]} for i,x,y in points]})
        report['touchEvents']+=1
    def gc():
        h.cdp.send('HeapProfiler.collectGarbage');return h.cdp.send('Runtime.getHeapUsage')['usedSize']
    for cycle in range(48):
        mode=MODES[cycle%len(MODES)]
        want_deck=1 if mode in ('prism','orbit') else 0
        if h.state()['lobbyDeck']!=want_deck:
            h.tap('lobby-deck');h.advance(40)
        h.tap('mode-'+mode)
        if mode=='plaza' and h.state()['plaza']['phase'] in ['briefing','success']:h.advance(850);h.tap('plaza-start')
        for n in range(28):
            if mode in ('prism','orbit','starcode'):
                y_lo,y_hi=340,510
            elif mode in ('merge','breaker','shooter','survivor','battle','plaza'):
                y_lo,y_hi=540,860
            else:
                y_lo,y_hi=1060,1190
            points=[(1,rng.randint(90,310),rng.randint(y_lo,y_hi)),(2,rng.randint(410,630),rng.randint(y_lo,y_hi))]
            held_key=KEYS[(cycle*29+n)%len(KEYS)] if n%3==1 else None
            touch('touchStart',points);h.advance(rng.randint(0,18))
            if held_key:
                h.page.keyboard.down(held_key);report['keyEvents']+=1;h.advance(6)
            touch('touchMove',[(i,max(55,min(665,x+rng.randint(-120,120))),max(y_lo,min(y_hi+40,y+rng.randint(-90,40)))) for i,x,y in points]);h.advance(rng.randint(0,18))
            if n%4==0:
                before=h.state();cm=before['screen']
                can_guard=(cm!='lobby') and (before['wordBurst'] is None) and (not before['academy'].get('backupModalOpen')) and not (cm in ('starrun','merge','breaker','shooter','survivor') and before[cm]['over']) and not (cm=='battle' and before['battle']['phase']!='combat') and not (cm=='plaza' and before['plaza']['phase']!='active')
                touch('touchStart',points+[(3,64,58)])
                if can_guard:
                    assert h.state()['screen']==cm,f'home activated during held gameplay in {cm}'
                touch('touchEnd',points)
            if n%7==0:touch('touchCancel',[])
            else:
                touch('touchEnd',[points[1]]);h.advance(5);touch('touchEnd',[])
            if held_key:
                h.page.keyboard.up(held_key);report['keyEvents']+=1
                tap_key=KEYS[(cycle*13+n+3)%len(KEYS)]
                h.page.keyboard.down(tap_key);h.advance(6);h.page.keyboard.up(tap_key);report['keyEvents']+=2
            if h.state()['academy'].get('backupModalOpen'):
                res=h.page.evaluate('window.__ujuBack()')
                assert res=='handled' and not h.state()['academy'].get('backupModalOpen')
                report['backProbes']+=1
            h.advance(rng.randint(0,45))
            state=h.state()
            if state['screen']!=mode:
                if state['screen']!='lobby':
                    h.advance(900)
                    for _ in range(3):
                        if h.state()['screen']=='lobby':break
                        h.page.evaluate('window.__ujuBack()');report['backProbes']+=1;h.advance(32)
                if h.state()['lobbyDeck']!=want_deck:h.tap('lobby-deck');h.advance(32)
                h.tap('mode-'+mode);state=h.state()
            assert state['activeInputs']==0 and state['dragId'] is None,{'cycle':cycle,'mode':mode,'n':n,'active':state['activeInputs'],'drag':state['dragId']}
            assert state['audio']['voices']<=20 and state['audio']['musicVoices']<=24 and state['audio']['tails']<=4
            assert state['materials']['blocks']<=256 and state['materials']['tones']<=512
        if cycle%6==5:
            h.advance(900)
            for _ in range(3):
                if h.state()['screen']=='lobby':break
                h.page.evaluate('window.__ujuBack()');report['backProbes']+=1;h.advance(32)
            assert h.state()['screen']=='lobby',f'__ujuBack failed to return to lobby from {mode}'
        else:
            h.home()
        report['cycles']+=1
        saved=h.state()['profile'];assert isinstance(saved['coins'],int) and saved['coins']>=0
        if cycle%4==3:
            h.page.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'))");assert h.state()['audio']['nodes']==0
            report['heap'].append({'cycle':cycle,'bytes':gc()})
            if cycle%8==7:
                h.reload();h.advance(32);report['reloads']+=1
                restored=h.state()['profile'];assert restored['coins']==saved['coins'] and restored['equipped']==saved['equipped']
            else:h.page.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow'))");h.advance(32)
        print('cycle',cycle+1,'mode',mode,'events',report['touchEvents'],flush=True)
    # Fuzz all 4 Floor-2 Maker & UJP1 Challenge Docks + __ujuBack() unwinds
    if h.state()['lobbyDeck']!=1:
        h.tap('lobby-deck');h.advance(40)
    for dock_id,exp_screen in [('lab-code','starcode'),('lab-prism','prism'),('lab-orbit','orbit'),('lab-challenge','lobby')]:
        h.tap(dock_id);h.advance(60)
        st=h.state()
        if dock_id=='lab-challenge':
            assert st['academy']['backupModalOpen'] is True
            assert h.page.evaluate('window.__ujuBack()')=='handled'
            h.advance(32)
            assert h.state()['academy']['backupModalOpen'] is False
        else:
            assert st['screen']==exp_screen,{'dock':dock_id,'screen':st['screen']}
            assert h.page.evaluate('window.__ujuBack()')=='handled'
            h.advance(40)
            assert h.state()['screen']=='lobby' and h.state()['lobbyDeck']==1
        report['backProbes']+=1
        assert h.state()['activeInputs']==0 and h.state()['dragId'] is None
    report['floor2DocksVerified']=4
    # Compare retained heaps after identical warmup, not live buffers / unreclaimed GC garbage.
    retained=[x['bytes'] for x in report['heap']]
    report['retainedHeapGrowthBytes']=max(retained[2:])-min(retained[2:]);assert report['retainedHeapGrowthBytes']<4_000_000,report['heap']
    report['finalWallet']=h.state()['profile']['coins'];assert not h.errors and not h.failures,(h.errors,h.failures)
(OUTPUT/'polish-fuzz-report.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2),flush=True)
