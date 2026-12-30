// Isolated browser renderer fixture; does not touch any real match or save.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"hospital-fence-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 let src=await fs.readFile("src/main.js","utf8");
 src=src.replace("function frame(now) {\n  requestAnimationFrame(frame);","function frame(now) {\n  requestAnimationFrame(frame);\n  if(window.__fenceFreeze)return;");
 await build({stdin:{contents:src+`
import {hospitalClear as qaClear,hospitalPlan as qaPlan} from "./hospital-plan.js";
window.__fenceSetup=()=>{
 window.__fenceFreeze=true;lobby=null;resetRound();setChoice("quality","low");resize();
 const g=createPracticeGame({map:"hospital",side:"human",ghostType:"warden",difficulty:"normal",count:0,mapScope:"full"});
 const p=g.players[0];
 Object.assign(p,{x:0,z:23,floor:12,yaw:Math.PI,light:true,battery:180,shield:0});
 g.installed=2;
 begin(g,0);finishFilm();p.light=true;p.battery=180;view.perspective=3;view.yaw=Math.PI;view.pitch=0;refreshHUD();
 return {at:qaClear(p.x,p.z,p.floor,g),blocked:!qaClear(0,29,12,g),fence:qaPlan(g.hospital,12).walls.some(w=>w.zoneBoundary&&w.shutter&&w.z===29)};
};
window.__fenceRender=()=>scene.render(performance.now(),game,me,view,null);
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await pw.chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:["--no-sandbox","--enable-unsafe-swiftshader"]});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(folder,"index.html")).href);
  await page.waitForFunction(()=>typeof window.__fenceSetup==="function");
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
  await page.waitForFunction(()=>document.querySelector("#loading").hidden);
  assert.deepEqual(await page.evaluate(()=>window.__fenceSetup()),{at:true,blocked:true,fence:true});
  for(let i=0;i<5;i++)await page.evaluate(()=>window.__fenceRender());
  if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.resolve(process.env.SCREENSHOT_DIR,"full-F2-shutter.png")});
  assert.deepEqual(errors,[]);
  console.log("Full F2: native render, shutter at z29, collision rejects crossing, no page errors");
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true})}
