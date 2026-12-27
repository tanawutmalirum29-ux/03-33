// Built game entrypoint, actual graphical picker and model-backed local
// practice launch. This is a model/UI smoke, not a task-link gameplay test.
import assert from "node:assert/strict";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {ROLE_PORTRAITS} from "../src/role-portrait-assets.js";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"],headless:true});
try{
 const p=await browser.newPage({viewport:{width:568,height:320},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 p.setDefaultTimeout(60000);const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error"&&/THREE|shader|WebGL/.test(m.text()))errors.push(m.text());});
 await p.goto(pathToFileURL(path.resolve("dist/index.html")).href,{waitUntil:"domcontentloaded"});
 await p.waitForFunction(()=>document.querySelector("#loading").hidden);
 const data=await p.evaluate(async asset=>{
  const $=s=>document.querySelector(s),click=s=>$(s).click(),check=async id=>{
   const im=$("#"+id);await im.decode();return !im.hidden&&im.getAttribute("src")===asset&&im.naturalWidth===320&&im.naturalHeight===400;
  };
  if(!$("#entry").hidden)click("#enter");
  click("#solo");click("#soloJob");
  const tile=$('#choiceList button[value="engineer"]'),image=tile.querySelector("img");await image.decode();
  const tileLoaded=image.getAttribute("src")===asset&&image.naturalWidth===320;
  click('#choiceList button[value="engineer"]');click(".characterConfirm");
  const soloLoaded=await check("soloHumanPortrait");
  click("#openPractice");const practiceLoaded=await check("practiceHumanPortrait");
  click('[data-practice-map="dorm"]');click("#practicePlay");
  return {tileLoaded,soloLoaded,practiceLoaded,hud:!$("#hud").hidden&&$("#hud").classList.contains("humanHud"),
    skill:$("#skill use")?.getAttribute("href"),canvas:!!document.querySelector("canvas")};
 },ROLE_PORTRAITS.engineer);
 await p.waitForTimeout(350);
 console.log("ENGINEER_MODEL_UI",JSON.stringify(data));assert(data.tileLoaded&&data.soloLoaded&&data.practiceLoaded&&data.hud&&data.canvas);assert.match(data.skill||"",/engineer$/);assert.deepEqual(errors,[]);
 console.log("ENGINEER_MODEL_UI_PASS");
 if(process.env.SCREENSHOT_PATH)await p.screenshot({path:process.env.SCREENSHOT_PATH});
}finally{await browser.close();}
