"""Open the built offline game, enter V2 and read the real DOM/HUD.
No production or physical-device claim. Requires Python Playwright/Chromium.
Run npm run build first; CHROMIUM_PATH selects an installed executable.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import os

with sync_playwright() as p:
    executable=os.environ.get("CHROMIUM_PATH")
    b=p.chromium.launch(executable_path=executable,headless=True,args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    try:
        for width,height,mobile in [(1280,720,False),(844,390,True)]:
            page=b.new_page(viewport={"width":width,"height":height},is_mobile=mobile,has_touch=mobile)
            page.set_default_timeout(120000)
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(Path("dist/index.html").resolve().as_uri(),wait_until="domcontentloaded",timeout=120000)
            page.wait_for_function("document.querySelector('#loading').hidden")
            if page.locator("#enter").is_visible():
                page.locator("#enter").click()
            # Use the supported low quality setting; software renderer is not
            # a physical mobile FPS benchmark.
            page.evaluate("()=>{const q=document.querySelector('#quality');q.value='low';q.dispatchEvent(new Event('change'));}")
            page.locator("#solo").click()
            page.locator("#play").evaluate("(e)=>e.click()")
            page.wait_for_timeout(1000)
            if page.locator("#skip").is_visible():
                page.locator("#skip").evaluate("(e)=>e.click()")
            page.wait_for_function("!document.querySelector('#hud').hidden")
            result=page.evaluate("()=>({timer:document.querySelector('#timer').textContent,objective:document.querySelector('#objective').textContent,goal:document.querySelector('#goal').textContent})")
            assert int(result["timer"].split(":")[0])>=16, result
            assert not errors,errors
            print(json.dumps({"viewport":[width,height],**result,"pageErrors":errors},ensure_ascii=False),flush=True)
            page.close()
    finally:
        b.close()
