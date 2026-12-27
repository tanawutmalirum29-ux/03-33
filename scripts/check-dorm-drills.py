"""Run npm run build first. Exercise the shipped ZIP over loopback in Chromium.
Use CHROMIUM_PATH to select the browser and DORM_PUZZLE_SCREENSHOTS for captures.
"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile
import mimetypes
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with ZipFile(root/'dist/03-33-offline.zip') as archive:
    files = {name: archive.read(name) for name in archive.namelist()}
assert all(name in files for name in ('index.html','style.css','work.css','ward.css','game.js'))

class Archive(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass
    def do_GET(self):
        name = self.path.lstrip('/') or 'index.html'
        if name not in files:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type',mimetypes.guess_type(name)[0] or 'application/octet-stream')
        self.end_headers()
        self.wfile.write(files[name])

def check(browser,width,height,touch):
    page=browser.new_page(viewport=dict(width=width,height=height),is_mobile=touch,has_touch=touch)
    page.set_default_timeout(120000)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    def capture(name):
        if directory:=os.environ.get('DORM_PUZZLE_SCREENSHOTS'):
            Path(directory).mkdir(parents=True,exist_ok=True)
            page.screenshot(path=str(Path(directory)/f"{name}-{width}x{height}.png"))
    def choose(selector):
        el=page.locator(selector)
        if touch: el.tap()
        else: el.click()
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.wait_for_function("document.querySelector('#loading').hidden")
    if page.locator('#enter').is_visible(): choose('#enter')
    page.evaluate("()=>{const q=document.querySelector('#quality');q.value='low';q.dispatchEvent(new Event('change'));}")
    choose('#how')
    choose('#instructions [data-map-id="hospital"]')
    assert page.locator('#hospitalInstructions').is_visible()
    assert page.locator('#openDrills').is_hidden()
    choose('#openWardDrills')
    assert page.locator('#wardGrid button').count()==14
    capture('ward')
    choose('#wardGrid [value="valve"]')
    assert page.locator('#questChoices [data-pipe]').count()==9
    capture('plumbing')
    choose('#questCancel')
    assert page.locator('#wardMenu').is_visible()
    choose('#back')
    choose('#instructions [data-map-id="dorm"]')
    assert page.locator('#dormInstructions').is_visible()
    capture('guide')
    choose('#openDrills')
    assert page.locator('#drillGrid button').count()==14
    capture('drills')
    choose('#drillGrid [value="roofRelay"]')
    assert page.locator('#workKeys .duct').count()==9
    capture('vent')
    if width<height:
        assert page.locator('html.turned').count()==1
        # The physical Y axis is logical X on the clockwise-rotated surface.
        btn=page.locator('#workKeys button').first
        box=btn.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        angle=lambda:btn.evaluate("e=>parseInt(e.style.getPropertyValue('--angle'))")
        before=angle()
        session=page.context.new_cdp_session(page)
        for event,points in [('touchStart',[dict(x=x,y=y)]),('touchMove',[dict(x=x,y=y+27)]),('touchEnd',[])]:
            session.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=points))
        assert (angle()-before)%180==90
    if touch: choose('#workClose')
    else: page.keyboard.press('Escape')
    assert page.locator('#drillMenu').is_visible()
    choose('#drillGrid [value="tools"]')
    capture('fuses')
    for i in range(4):
        target=page.locator('.targetPart').inner_text()
        button=page.locator('#workKeys .partLabel').all_inner_texts().index(target)
        if touch: page.locator('#workKeys button').nth(button).tap()
        else: page.keyboard.press(str(button+1))
    assert page.locator('#drillMenu').is_visible(), "one touch must not start the drill underneath"
    assert page.locator('#drillGrid .passed').count()==1
    assert page.locator('#hud > #dormWork').is_hidden()
    assert '1 / 14' in page.locator('#drillStatus').inner_text()
    choose('#drillGrid [value="safe"]')
    numbers=page.locator('.roomList').inner_text().split(' › ')
    for number in numbers: page.keyboard.press(number[-1])
    page.keyboard.press('Enter')
    assert page.locator('#drillGrid .passed').count()==2
    choose('#drillGrid [value="bell1"]')
    page.keyboard.press('Escape')
    assert page.locator('#drillMenu').is_visible()
    choose('#back')
    assert page.locator('#instructions').is_visible()
    choose('#back')
    choose('#solo')
    choose('#play')
    page.wait_for_timeout(700)
    if page.locator('#skip').is_visible(): choose('#skip')
    page.wait_for_function("!document.querySelector('#hud').hidden")
    assert page.locator('#hud > #dormWork').count()==1
    assert page.locator('#dormWork').is_hidden()
    assert int(page.locator('#timer').inner_text().split(':')[0])>=16
    assert not errors,errors
    print(f'{width}x{height} ZIP drills, exit, V2 story start passed',flush=True)
    page.close()

with ThreadingHTTPServer(('127.0.0.1',0),Archive) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    try:
        for dims in [(844,390,True),(390,844,True),(1280,720,False)]:
            check(browser,*dims)
    finally:
        browser.close()
        server.shutdown()
