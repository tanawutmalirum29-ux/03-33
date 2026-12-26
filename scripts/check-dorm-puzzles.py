"""Exercise the real Dorm V2 work panel with emulated Chromium touch input.

Usage: CHROMIUM_PATH=/path/to/chromium python scripts/check-dorm-puzzles.py
Requires Python Playwright and Chromium (or an installed Playwright browser).
The isolated board fixture is not a full match, physical device, or WebRTC test.
"""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
import json
import os

root=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}"

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    results=[]
    for viewport in ({'width':390,'height':844},{'width':844,'height':390},{'width':768,'height':1024}):
        ctx=browser.new_context(viewport=viewport,has_touch=True,is_mobile=True)
        page=ctx.new_page()
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.goto(origin+'/package.json'); page.set_content('<meta name=viewport content="width=device-width, initial-scale=1"><link rel=stylesheet href="/public/style.css">')
        page.evaluate('''async () => {
          document.body.innerHTML = '<section id="hud" style="position:fixed;inset:0"><div id="dormWork" hidden><div id="workDesk"><div class="workHead"><div><small id="workSite"></small><b id="workTitle"></b></div><span id="workCount"></span><button id="workClose">พักงาน</button></div><div id="workTrack"></div><div id="workInstruction"></div><output id="workReadout"></output><div id="workMeter" hidden></div><div id="workKeys"></div><div id="workMessage"></div><div id="workWarning"></div></div></div></section>';
          const {boardFor, press, puzzleView}=await import('/src/dorm-puzzles.js');
          const {workPanel}=await import('/src/dorm-ui.js');
          window.g={order:[308,310,311],dorm:{spares:6,power:0,done:[]},ghost:{active:false}};
          window.packets=[]; window.session=1;
          window.present=()=>{window.player={work:puzzleView(g,b,session)};panel.update(g,player)};
          window.openBoard=id=>{window.b=boardFor(g,id);session++;present()};
          window.panel=workPanel(packet=>{packets.push(packet);if(packet.button===-1){panel.update(g,null);return;}press(g,b,packet.button,packet.gesture);if(!b.finished)present()},()=>{},()=>{});
          openBoard('tools');
        }''')
        # touch-drag a fuse onto the actual socket readout.
        packet=lambda:page.evaluate('packets.at(-1)')
        right=page.evaluate('b.options.indexOf(b.order[b.chosen.length])')
        el=page.locator('#workKeys button').nth(right); box=el.bounding_box(); dest=page.locator('#workReadout').bounding_box()
        cdp=ctx.new_cdp_session(page)
        x=box['x']+box['width']/2;y=box['y']+box['height']/2;dx=dest['x']+dest['width']/2;dy=dest['y']+dest['height']/2
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        for k in range(1,7):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(dx-x)*k/6,'y':y+(dy-y)*k/6}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        page.wait_for_timeout(80)
        assert packet()['gesture']=={'kind':'dock'},(viewport,packet())
        assert page.evaluate('b.chosen.length')==1
        # tap fallback, then verify phase transition relabels mechanism correctly.
        page.wait_for_timeout(300)
        for j in range(3):
            i=page.evaluate('b.options.indexOf(b.order[b.chosen.length])')
            page.locator('#workKeys button').nth(i).tap()
            page.wait_for_timeout(120)
            assert page.evaluate('b.step')==j+2,(j,packet(),page.evaluate('b.step'))
        assert page.evaluate('b.type')=='pins', (packet(),page.evaluate('b.phaseIndex'))
        assert page.locator('#dormWork').get_attribute('data-type')=='pins'
        # move a pin up by one detent; verify one packet and value.
        pin=page.locator('#workKeys button').first.bounding_box(); x=pin['x']+pin['width']/2;y=pin['y']+pin['height']/2
        before=page.evaluate('b.pins[0]')
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-24}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        assert packet()['gesture']=={'kind':'lift','direction':1}
        assert page.evaluate('b.pins[0]')==(before+1)%6
        # Rotating a real terminal must move exactly one notch on the host.
        page.wait_for_timeout(300)
        page.evaluate("openBoard('breaker')")
        page.wait_for_timeout(120)
        page.locator('#workKeys button').first.tap()
        page.wait_for_timeout(120)
        assert page.evaluate("b.zone") == 0, (packet(),page.evaluate("b.zone"))
        knob=page.locator('#workKeys button').first.bounding_box()
        x=knob['x']+knob['width']/2;y=knob['y']+knob['height']/2
        before=page.evaluate('b.turns[0]')
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+26,'y':y}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        assert packet().get('gesture')=={'kind':'turn','direction':1},(packet(),page.evaluate('b.turns'),before)
        assert page.evaluate('b.turns[0]')==(before+1)%4
        # Valve manipulation submits a single pressure operation, not a claimed value.
        page.wait_for_timeout(300)
        page.evaluate("openBoard('fire')")
        page.wait_for_timeout(120)
        valve=page.locator('#workKeys button').nth(1).bounding_box()
        x=valve['x']+valve['width']/2;y=valve['y']+valve['height']/2
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-24}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        assert packet().get('gesture')=={'kind':'pump'}, (packet(),page.evaluate('b.pressure'))
        assert page.evaluate('b.pressure')==5
        # The public ledger displays four actual records, not a hidden answer.
        # Complete both sheets on the first viewport and sample other screens.
        page.wait_for_timeout(300)
        page.evaluate("openBoard('roll')")
        count=20 if viewport["width"]==390 else 3
        for row in range(count):
            ledger=page.evaluate("player.work.ledger")
            assert len(ledger["records"])==4
            assert ledger["source"]["name"] in page.locator("#workReadout").inner_text()
            record=next((r for r in ledger["records"] if r["name"]==ledger["source"]["name"]),None)
            answer=1 if record is None else 0 if record["room"]==ledger["source"]["room"] else 2
            page.locator("#workKeys button").nth(answer).tap()
            page.wait_for_timeout(180)
            assert page.evaluate("b.step")==row+1,(viewport,row,packet(),page.evaluate("b.step"))
        if count==20: assert page.evaluate("b.finished")
        # Check each visible mode renders and doesn't horizontally overflow.
        for id in ['tools','breaker','roll','footage','photo','bell1','safe','unlock','tape','report','front','fire']:
            page.evaluate('(id)=>openBoard(id)',id)
            dims=page.locator('#workDesk').evaluate('(el)=>({scroll:el.scrollWidth,width:el.clientWidth})')
            assert dims['scroll']<=dims['width']+2,(id,viewport,dims)
            if os.environ.get('DORM_PUZZLE_SCREENSHOTS') and id in ('roll','footage','tape','photo'):
                directory=Path(os.environ['DORM_PUZZLE_SCREENSHOTS']);directory.mkdir(parents=True,exist_ok=True)
                page.screenshot(path=str(directory/f"{id}-{viewport['width']}x{viewport['height']}.png"))
        page.evaluate("openBoard('bell1')")
        assert page.evaluate('player.work.busy')
        page.locator('#workClose').tap()
        assert packet()['button']==-1
        assert page.locator('#dormWork').is_hidden()
        assert not errors, errors
        results.append({'viewport':viewport,'dock':True,'lift':True,'turn':True,'pump':True,'taps':True,'ledger_rows':count,'panel_modes_checked':12,'errors':errors})
        ctx.close()
    print(json.dumps(results,ensure_ascii=False,indent=2))
    browser.close()
server.shutdown()
