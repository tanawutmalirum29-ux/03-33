// Run after npm run build. Exercise the packaged offline game using only UI.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve,sep} from "node:path";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:["--enable-unsafe-swiftshader"]});
const out=process.env.SCREENSHOT_DIR;
if(out)await mkdir(out,{recursive:true});
try{
  for(const [width,height] of [[568,320],[1280,720]]){
    const mobile=width<800,errors=[],requests=[];
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.stack);});
    // Serve the build in memory, including on managed browsers without file://.
    const root=resolve("dist")+sep;
    await page.route("**/*",route=>{
      const url=new URL(route.request().url()),path=resolve(root,"."+url.pathname);
      if(url.origin==="http://localhost"&&path.startsWith(root)&&!url.pathname.startsWith("/api/"))
        return route.fulfill({path});
      requests.push(url.href);
      return route.abort();
    });
    page.setDefaultTimeout(120000);
    const tap=async s=>{
      console.log(width,s);
      const button=page.locator(s);
      await button.waitFor({state:"visible"});
      const box=await button.boundingBox();
      assert.ok(box&&box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,s);
      if(mobile)await button.tap({force:true});else await button.click({force:true});
    };
    const shot=async label=>{if(out)await page.screenshot({path:resolve(out,width+"-"+label+".png")});};
    await page.goto("http://localhost/index.html",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.querySelector("#loading").hidden);
    if(await page.locator("#entry").isVisible())await tap("#enter");
    await tap("#solo");
    const timeOn=map=>page.locator('[data-map-id="'+map+'"] time').textContent();
    assert.equal(await timeOn("dorm"),"12:33");
    assert.equal(await timeOn("hospital"),"15:33");
    await tap("#soloScope");
    assert.equal(await timeOn("dorm"),"18:33");
    assert.equal(await timeOn("hospital"),"26:33");
    await tap("#soloScope");
    await shot("solo");
    await tap("#play");
    if(await page.locator("#skip").isVisible())await tap("#skip");
    await page.waitForFunction(()=>document.querySelector("#timer").textContent.includes("12:"));
    if(mobile)await tap("#map");else await page.keyboard.press("m");
    await page.locator("#paused").waitFor({state:"visible"});
    assert.equal(await page.locator("#floorTabs button:visible").count(),2);
    assert.equal(await page.locator("[data-dorm-exit-route]").count(),2);
    await shot("dorm");
    await tap("#quit");
    await tap("#leaveNow");
    await tap("#solo");
    await tap("#openPractice");
    assert.equal(await page.locator("#practiceScope").isVisible(),true);
    await tap('[data-practice-scope="standard"]');
    assert.equal(await page.locator('[data-practice-map="dorm"] time').textContent(),"15:33");
    await tap('[data-practice-scope="large"]');
    assert.equal(await page.locator('[data-practice-map="hospital"] time').textContent(),"23:33");
    await tap('[data-practice-scope="full"]');
    await tap('[data-practice-map="hospital"]');
    const time=page.locator('[data-practice-map="hospital"] time');
    assert.equal(await time.textContent(),"26:33");
    await tap('[data-practice-scope="compact"]');
    assert.equal(await time.textContent(),"15:33");
    await shot("setup");
    await tap("#practicePlay");
    await page.locator("#hud.hospital").waitFor({state:"visible"});
    await page.waitForFunction(()=>document.querySelector("#timer").textContent.includes("15:"));
    await shot("hud");
    if(mobile)await tap("#map");else await page.keyboard.press("m");
    await page.locator("#paused").waitFor({state:"visible"});
    await shot("map");
    assert.deepEqual(await page.locator("#hospitalLevels button:visible").allTextContents(),["1F","ขยาย"]);
    assert.match(await page.locator("#noteTotal").textContent(),/^\d+\/10$/);
    assert.equal(await page.locator("[data-escape-route]").count(),2);
    await tap("#quit");
    await tap("#leaveNow");
    await tap("#solo");
    await tap("#openPractice");
    assert.equal(await time.textContent(),"15:33");
    await tap('[data-practice-scope="full"]');
    await tap("#practicePlay");
    await page.waitForFunction(()=>document.querySelector("#timer").textContent.includes("26:"));
    if(mobile)await tap("#map");else await page.keyboard.press("m");
    await page.locator("#paused").waitFor({state:"visible"});
    assert.equal(await page.locator("#hospitalLevels button:visible").count(),5);
    assert.match(await page.locator("#noteTotal").textContent(),/^\d+\/22$/);
    assert.equal(await page.locator("[data-escape-route]").count(),4);
    await shot("full-map");
    for(const [scope,seconds,floors,tasks,routes] of [["standard","20:",3,15,3],["large","23:",4,19,3]]){
      await tap("#quit");await tap("#leaveNow");await tap("#solo");await tap("#openPractice");
      await tap('[data-practice-scope="'+scope+'"]');await tap("#practicePlay");
      await page.waitForFunction(t=>document.querySelector("#timer").textContent.includes(t),seconds);
      if(mobile)await tap("#map");else await page.keyboard.press("m");
      await page.locator("#paused").waitFor({state:"visible"});
      assert.equal(await page.locator("#hospitalLevels button:visible").count(),floors);
      assert.match(await page.locator("#noteTotal").textContent(),new RegExp("^\\d+/"+tasks+"$"));
      assert.equal(await page.locator("[data-escape-route]").count(),routes);
      await shot(scope+"-map");
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    console.log(width,height,"Auto dorm and all four hospital profiles OK, no external requests");
    await page.close();
  }
}finally{await browser.close();}
