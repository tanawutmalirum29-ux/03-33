// Unmodified bundled game, actual public main menu; no injected state or manual ticks.
// Use QA_URL for the deployed page or offline on dist/index.html after npm run build.
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs/promises";
import {pathToFileURL} from "node:url";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"]});
const screenshot=process.env.SCREENSHOT_DIR;if(screenshot)await fs.mkdir(screenshot,{recursive:true});
try{
 for(const [map,width,height] of [["dorm",760,428],["hospital",1024,576]].filter(([m])=>!process.env.QA_MAP||process.env.QA_MAP===m)){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1});p.setDefaultTimeout(60000);
  const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error"&&/WebGL|shader|THREE/.test(m.text()))errors.push(m.text());});
  const tap=sel=>p.locator(sel).tap();
  await p.goto(process.env.QA_URL||pathToFileURL(path.resolve("dist/index.html")).href,{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>document.querySelector("#loading").hidden);if(await p.locator("#entry").isVisible())await tap("#enter");
  const asset=await p.locator('script[src^="game.js"]').getAttribute("src");assert.match(asset,/\?v=[a-f0-9]{16}$/);
  await tap("#solo");await tap('#prepare [data-map-id="'+map+'"]');await tap("#openPractice");await tap('[data-practice-side="ghost"]');await tap("#practiceGhost");
  await tap('#choiceList button[value="shadow"]');await tap(".characterConfirm");await tap("#practiceCount");await tap('#choiceList button:has-text("0 คน")');
  await tap("#practicePlay");await p.locator("#hud").waitFor({state:"visible"});
  const initial=await p.locator("#skill").evaluate(e=>({disabled:e.disabled,label:e.getAttribute("aria-label")}));
  assert(!initial.disabled,JSON.stringify(initial));assert.match(initial.label,/พร้อมใช้/);
  // Ordinary local-practice menu is usable immediately as well.
  await tap("#practiceSandboxToggle");await tap("#practiceTimer");await tap("#practiceSandboxClose");
  // No setup injection: use the actual skill button directly after starting.
  await tap("#skill");await p.locator("#shadowControls").waitFor({state:"visible"});
  assert(!(await p.locator("#attack").isDisabled()),"shadow attack button must accept a melee intent");
  await tap("#shadowRange");await p.locator("#shadowRangeInfo").waitFor({state:"visible"});
  await p.waitForFunction(()=>document.querySelector("#shadowRangeInfo").textContent.includes("ม."));
  if(screenshot)await p.screenshot({path:path.join(screenshot,map+"-practice-range.png")});
  await tap("#shadowRange");assert(await p.locator("#shadowRangeInfo").isHidden());
  await p.evaluate(()=>{window.__attackStates=[];const b=document.querySelector("#attack");new MutationObserver(()=>window.__attackStates.push(b.dataset.state)).observe(b,{attributes:true,attributeFilter:["data-state"]});});
  // A raw touch at the current attack button avoids Playwright's wait
  // for an animated control while W is held (which can walk off the strip
  // before the tap on a slow software-rendered browser).
  const attackBox=await p.locator("#attack").boundingBox();assert(attackBox);
  await p.keyboard.down("w");await p.touchscreen.tap(attackBox.x+attackBox.width/2,attackBox.y+attackBox.height/2);await p.keyboard.up("w");
  await p.locator("#shadowControls").waitFor({state:"hidden"});
  await p.waitForFunction(()=>window.__attackStates.some(s=>["windup","strike","recovery"].includes(s)),{},{timeout:15000});
  console.log("ATTACK_VIA_UI",map,await p.evaluate(()=>window.__attackStates.filter(s=>s!=="ready").slice(0,8)));
  // Restore actor through the actual local practice tool after testing melee.
  await tap("#practiceSandboxToggle");await tap("#practiceRestoreSelf");await tap("#practiceSandboxClose");
  await p.waitForFunction(()=>!document.querySelector("#skill").disabled);
  await tap("#skill");await p.locator("#shadowControls").waitFor({state:"visible"});
  await tap("#shadowDebugToggle");await tap('[data-shadow-toggle="zones"]');
  await p.waitForTimeout(250);
  if(screenshot)await p.screenshot({path:path.join(screenshot,map+"-practice-shadow.png")});
  await tap('[data-shadow-toggle="audit"]');await p.waitForTimeout(200);
  if(screenshot)await p.screenshot({path:path.join(screenshot,map+"-practice-audit.png")});
  await tap('[data-shadow-toggle="audit"]');await tap("#shadowCancel");await p.locator("#shadowControls").waitFor({state:"hidden"});
  assert(await p.locator("#skill").isDisabled());
  await tap("#shadowResetCooldown");await p.waitForFunction(()=>!document.querySelector("#skill").disabled);
  await tap("#skill");await p.locator("#shadowControls").waitFor({state:"visible"});
  await tap("#shadowResetActor");await p.waitForFunction(()=>!document.querySelector("#skill").disabled);
  await tap("#shadowClearPath");assert.match(await p.locator("#shadowDebugInfo").innerText(),/ล้างแล้ว/);
  assert.deepEqual(errors,[]);
  console.log("SHADOW_PRACTICE_MENU_PASS",JSON.stringify({map,width,height,asset,initial,reset:true,audit:true,range:true,attack:true}));
  await p.close();
 }
}finally{await browser.close();}
