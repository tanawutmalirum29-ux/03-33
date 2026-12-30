// Production UI: actual user selects the passive perk in practice.
// Host-authoritative directional/no-coordinate mechanics separately tested.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import path from "node:path";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:["--no-sandbox","--enable-unsafe-swiftshader"]});
try{
 for(const [width,height] of [[760,428],[1280,720]]){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<1000,isMobile:width<1000});
  let errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve("dist/index.html")).href);
  await p.waitForFunction(()=>document.querySelector("#loading").hidden);
  if(await p.locator("#entry").isVisible())await p.locator("#enter").click();
  await p.locator("#solo").click();await p.locator("#openPractice").click();
  await p.locator('[data-practice-side="ghost"]').click();
  await p.locator("#practiceGhost").click();await p.locator('#choiceList button[value="shadow"]').click();await p.locator(".characterConfirm").click();
  await p.locator("#practicePerk").click();await p.locator('#choiceList button[value="shadowEcho"]').click();
  assert(await p.locator(".perkConfirm").isEnabled());assert.match(await p.locator(".perkDetail").textContent(),/เสียงลอดเงา/);
  assert(await p.locator('#i-perk-shadowEcho').count()===1);
  await p.locator(".perkConfirm").click();
  assert.equal(await p.locator("#practicePerk span").textContent(),"เสียงลอดเงา");
  assert.match(await p.locator("#practicePerkDetail").textContent(),/6.5 ม. และเป็น 8 ม./);
  assert.equal(await p.locator("#practicePerkLarge").getAttribute("href"),"#i-perk-shadowEcho");
  await p.locator("#practiceGhost").click();await p.locator('#choiceList button[value="warden"]').click();await p.locator(".characterConfirm").click();
  assert.notEqual(await p.locator("#practicePerk span").textContent(),"เสียงลอดเงา");
  await p.locator("#practicePerk").click();await p.locator('#choiceList button[value="shadowEcho"]').click();
  assert(await p.locator(".perkConfirm").isDisabled());
  assert.deepEqual(errors,[]);console.log("SHADOW_ECHO_UI_PASS",width,height);
  await p.close();
 }
}finally{await browser.close();}
