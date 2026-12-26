"""Exercise the real built offline V2 entrypoint, diagnostic export and round reset.
Requires Python Playwright and a Chromium executable; npm run build first.
Cloud/desktop renderer results are NOT physical phone FPS or full-match RAM.
"""
import os, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(sys.argv[1]) if len(sys.argv)>1 else None
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),headless=True,
        args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    try:
        page=b.new_page(viewport={"width":640,"height":360},accept_downloads=True)
        page.set_default_timeout(120000)
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(Path("dist/index.html").resolve().as_uri()+"?dormqa=1",wait_until="domcontentloaded",timeout=120000)
        page.wait_for_function("document.querySelector('#loading').hidden")
        if page.locator("#enter").is_visible():page.locator("#enter").click()
        page.evaluate("()=>{let q=document.querySelector('#quality');q.value='low';q.dispatchEvent(new Event('change'));}")
        for i in range(3):
            page.locator("#solo").evaluate("(e)=>e.click()")
            page.locator("#play").evaluate("(e)=>e.click()")
            page.wait_for_timeout(500)
            if page.locator("#skip").is_visible():page.locator("#skip").evaluate("(e)=>e.click()")
            page.wait_for_function("!document.querySelector('#hud').hidden")
            page.wait_for_function("(n)=>window.__dormQAReport().windows.some(w=>w.round===n&&w.fps!==null)",arg=i+1)
            page.locator("#pause").evaluate("(e)=>e.click()")
            page.locator("#quit").evaluate("(e)=>e.click()")
            page.locator("#leaveNow").evaluate("(e)=>e.click()")
            page.wait_for_function("!document.querySelector('#home').hidden")
        data=page.evaluate("window.__dormQAReport()")
        assert len([c for c in data["checkpoints"] if c["label"]=="round-start"])==3, data
        assert not errors,errors
        assert all(w["floor"]==1 and w["drawCallsMax"]>0 for w in data["windows"] if w["fps"] is not None)
        # Test the actual local download button, not just the debug accessor.
        with page.expect_download() as download:
            page.locator("#dormDeviceQA button").first.click()
        assert download.value.suggested_filename=="03-33-dorm-v2-device-qa.json"
        result={"environment":"Chromium software renderer 640×360, real offline app starts/quits 3 times; no physical-device/FPS acceptance",
                "pageErrors":errors,"report":data}
        if out:out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")
        print(json.dumps({"rounds":3,"windows":len(data["windows"]),"pageErrors":errors,"download":download.value.suggested_filename},ensure_ascii=False))
    finally:b.close()
