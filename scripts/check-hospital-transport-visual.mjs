// Real WebGL entrypoint test using authoritative call/ride and ordinary
// continuous stair movement. Fixture gives power and initial positions
// only; actual host functions advance doors, passengers, and stair elevation.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"hospital-transport-visual-"));
const output=process.env.SCREENSHOT_DIR;
try{
 await fs.cp("public",folder,{recursive:true});
 if(output)await fs.mkdir(output,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
import {hospitalPlans as qaPlans,F1 as qaF1,F2 as qaF2,shafts as qaShafts,cores as qaCores,elevation as qaElevation} from './hospital-plan.js';
import {startTravel as qaTravel,tickHospitalLifts as qaTick,liftCabinY as qaCarY,liftCabinOpen as qaOpen} from './hospital.js';
import {height as qaHeight} from './stairs.js';
let qaWorld,qaP,qaQ,qaG;
const qaAssert=(cond,msg)=>{if(!cond)throw Error(msg);};
function qaInit(){
 resetRound();setChoice("quality","low");resize();
 qaWorld=newGame([0,1,2],{map:"hospital",questEnabled:true,ghostSlot:2,ghostType:"warden",spawnRandom:()=>.4});
 begin(qaWorld,0);finishFilm();paused=true;qaP=qaWorld.players[0];qaQ=qaWorld.players[1];qaG=qaWorld.ghost;
 qaWorld.installed=2;Object.assign(qaG,{active:true,wakeRemaining:0});
}
function qaWalk(p,slot,x,z){
 for(let n=0;n<420&&Math.hypot(p.x-x,p.z-z)>.07;n++){
  const d=Math.hypot(p.x-x,p.z-z),yaw=Math.atan2(p.x-x,p.z-z);
  const idle={yaw:0,pitch:0,forward:0,right:0};
  step(qaWorld,{0:idle,1:idle,2:idle,[slot]:{...idle,yaw,forward:Math.min(1,d/.13)}},.025);
 }
 qaAssert(Math.hypot(p.x-x,p.z-z)<.14,"physical walk blocked");
}
function qaRender(yaw,pitch=0,perspective=1){
 Object.assign(view,{perspective,yaw,pitch,light:true});
 scene.render(100000,qaWorld,0,view,null);
 const canvas=document.getElementById("world"),copy=document.createElement("canvas");
 copy.width=canvas.width;copy.height=canvas.height;copy.getContext("2d").drawImage(canvas,0,0);
 return {x:qaP.x,z:qaP.z,floor:qaP.floor,y:qaHeight(qaP),transit:qaP.transit?.kind??null,carY:qaCarY(qaWorld.hospital,0),door:qaOpen(qaWorld.hospital,0),canvas:copy.toDataURL("image/webp",.78)};
}
window.__transportFixture=cmd=>{
 const x=qaShafts[0].x;
 if(cmd==="stairs-start"){
  qaInit();const c=qaCores[0];Object.assign(qaP,{x:c.x-1.35,z:c.z-.95,floor:qaF1});
  Object.assign(qaQ,{x:0,z:0,floor:qaF1});Object.assign(qaG,{x:0,z:4,floor:qaF2,active:true});
  return qaRender(Math.PI,0,3);
 }
 if(cmd==="stairs-mid"){const c=qaCores[0];qaWalk(qaP,0,c.x-1.35,c.z+2.0);qaAssert(!qaP.transit,"stair had transit");return qaRender(Math.PI,.07,3);}
 if(cmd==="stairs-turn"){const c=qaCores[0];qaWalk(qaP,0,c.x-1.35,c.z+5.5);qaWalk(qaP,0,c.x+1.35,c.z+5.5);qaAssert(qaP.floor===qaF2&&!qaP.transit,"no physical stair transition");return qaRender(0,.04,3);}
 if(cmd==="lift-outside"){
  qaInit();Object.assign(qaP,{x,z:22.6,floor:qaF1});
  Object.assign(qaQ,{x:x+.45,z:22.6,floor:qaF1});Object.assign(qaG,{x:x-.45,z:22.6,floor:qaF1,active:true});
  qaAssert(qaTravel(qaWorld,qaP,true),"call rejected");qaTick(qaWorld,.7);
  return qaRender(Math.PI,0);
 }
 if(cmd==="lift-inside"){
   qaWalk(qaP,0,x-.56,25.2);qaWalk(qaQ,1,x+.58,25.8);qaWalk(qaG,2,x+.46,24.75);
   return qaRender(-Math.PI/2,0);
 }
 if(cmd==="lift-moving"){
   qaAssert(qaTravel(qaWorld,qaG,"lift:"+qaF2),"ghost inside press rejected");
   qaTick(qaWorld,1.22);qaAssert([qaP,qaQ,qaG].every(p=>p.transit?.kind==="lift"),"actual passengers not together");
   return qaRender(-Math.PI/2,-.04);
 }
 if(cmd==="lift-arrived"){
   qaTick(qaWorld,4);qaAssert([qaP,qaQ,qaG].every(p=>p.floor===qaF2&&!p.transit),"arrival not synchronized");
   return qaRender(0,0);
 }
};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const pkg=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||(pkg?await pkg.executablePath():"/usr/bin/chromium"),args:pkg?pkg.args:["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"],headless:true});
 try{
  console.log("Chromium launched");
  const page=await browser.newPage({viewport:{width:640,height:360}});page.setDefaultTimeout(120000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(folder,"index.html")).href,{waitUntil:"domcontentloaded",timeout:120000});console.log("Bundle loaded");await page.waitForFunction(()=>typeof window.__transportFixture==="function");
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();
  await page.waitForFunction(()=>document.querySelector("#loading").hidden);console.log("Production app ready");
  const commands=["stairs-start","stairs-mid","stairs-turn","lift-outside","lift-inside","lift-moving","lift-arrived"],reports={};
  for(const cmd of commands){
   const r=await page.evaluate(cmd=>window.__transportFixture(cmd),cmd);
   if(output)await fs.writeFile(path.join(output,cmd+".webp"),Buffer.from(r.canvas.split(",")[1],"base64"));
   delete r.canvas;reports[cmd]=r;console.log(cmd,JSON.stringify(r));
  }
  assert(reports["stairs-mid"].y>reports["stairs-start"].y);
  assert.equal(reports["stairs-turn"].transit,null);
  assert.equal(reports["lift-outside"].door,1);assert.equal(reports["lift-inside"].transit,null);
  assert.equal(reports["lift-moving"].transit,"lift");assert(reports["lift-moving"].carY>reports["lift-inside"].carY);
  assert.equal(reports["lift-arrived"].door,1);assert.deepEqual(errors,[]);
  console.log("PASS seven actual WebGL transport frames, ordinary physical steps, ghost-selected shared ride, no page errors");
 }finally{await browser.close();}
}finally{await fs.rm(folder,{force:true,recursive:true});}
