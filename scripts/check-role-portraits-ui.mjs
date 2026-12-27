// Built game, real setup/picker click handlers. Image decoding and matching
// content-hashed URLs are checked before opening either character picker.
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {ROLE_PORTRAITS} from "../src/role-portrait-assets.js";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"],headless:true});
try{
 const p=await browser.newPage({viewport:{width:Number(process.env.QA_WIDTH||568),height:Number(process.env.QA_HEIGHT||320)},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 p.setDefaultTimeout(60000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto(pathToFileURL(path.resolve("dist/index.html")).href,{waitUntil:"domcontentloaded"});
 await p.waitForFunction(()=>document.querySelector("#loading").hidden);
 const results=await p.evaluate(async roles=>{
  const $=s=>document.querySelector(s),click=s=>$(s).click();
  const check=async (id,role)=>{
   const im=$("#"+id);await im.decode();const r=im.getBoundingClientRect();
   return {id,role,url:im.getAttribute("src"),valid:im.getAttribute("src")===roles[role]&&!im.hidden&&im.naturalWidth===320&&im.naturalHeight===400&&r.width>0&&r.height>0&&im.previousElementSibling.hasAttribute("hidden")};
  };
  if(!$("#entry").hidden)click("#enter");
  click("#solo");
  const initialSolo=await Promise.all([check("soloHumanPortrait","runner"),check("soloGhostPortrait","warden")]);
  // First practice opening also displays models without ever using pickers.
  click("#openPractice");
  const initialPractice=await Promise.all([check("practiceHumanPortrait","runner"),check("practiceGhostPortrait","warden")]);
  click('[data-practice-side="ghost"]');const initialGhostPractice=await check("practiceGhostPortrait","warden");
  click("#practiceGhost");click('#choiceList button[value="shadow"]');click(".characterConfirm");
  const changedPracticeGhost=await check("practiceGhostPortrait","shadow");
  click('[data-practice-side="human"]');click("#practiceJob");click('#choiceList button[value="psychologist"]');click(".characterConfirm");
  const changedPracticeHuman=await check("practiceHumanPortrait","psychologist");
  click("#back");click("#soloJob");click('#choiceList button[value="journalist"]');click(".characterConfirm");
  click("#soloGhost");click('#choiceList button[value="cursedDoll"]');click(".characterConfirm");
  const changedSolo=await Promise.all([check("soloHumanPortrait","journalist"),check("soloGhostPortrait","cursedDoll")]);
  click("#openPractice");
  const retained=await Promise.all([check("practiceHumanPortrait","psychologist"),check("practiceGhostPortrait","shadow")]);
  return [...initialSolo,...initialPractice,initialGhostPractice,changedPracticeGhost,changedPracticeHuman,...changedSolo,...retained];
 },ROLE_PORTRAITS);
 console.log("MODEL_PORTRAITS",JSON.stringify(results));assert(results.every(r=>r.valid),JSON.stringify(results));assert.deepEqual(errors,[]);
 console.log("ROLE_PORTRAITS_UI_PASS",results.length);
 if(process.env.SCREENSHOT_PATH)await p.screenshot({path:process.env.SCREENSHOT_PATH});
 if(process.env.SCREENSHOT_DIR){
  const dir=process.env.SCREENSHOT_DIR;await fs.mkdir(dir,{recursive:true});
  await p.screenshot({path:path.join(dir,"practice.png")});
  await p.locator("#back").click();
  await p.locator("#soloHumanPortrait").evaluate(im=>im.decode());
  await p.screenshot({path:path.join(dir,"solo.png")});
  await p.locator("#soloJob").click();
  await p.locator(".characterHero").evaluate(im=>im.decode());
  await p.screenshot({path:path.join(dir,"picker.png")});
 }
}finally{await browser.close();}
