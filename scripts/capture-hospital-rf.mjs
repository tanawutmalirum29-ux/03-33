// Run from either checkout. Uses the game renderer and a diagnostic-only
// orthographic cutaway. Playwright is a QA dependency, outside the game.
// CHROMIUM_EXECUTABLE=/usr/bin/chromium node scripts/capture-hospital-rf.mjs OUT [FILTER]
import {build} from "esbuild";
import {createRequire} from "node:module";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const out=process.argv[2],filter=new RegExp(process.argv[3]||".");
assert(out);await mkdir(out,{recursive:true});
const seam="return { resize, render, lobbyPortraits };";
const diagnostic=`return {resize,render,stats:()=>({...renderer.info.render,...renderer.info.memory}),
  flush(){const c=renderer.getContext();c.readPixels(0,0,1,1,c.RGBA,c.UNSIGNED_BYTE,new Uint8Array(4));},
  top(r){
    const h=r?r.d+.77:79,w=Math.max(r?r.w+.6:100,h*camera.aspect);
    const lens=new T.OrthographicCamera(-w/2,w/2,w/camera.aspect/2,-w/camera.aspect/2,.01,30);
    lens.position.set(r?.x??0,elevation(ROOF)+(r?3.36:16),r?.z??1);
    lens.rotation.x=-Math.PI/2;
    renderer.render(scene,lens);
  }
};`;
const entry=`
import {createScene} from "./src/scene.js";
import {newGame} from "./src/game.js";

import {ROOF,hospitalPlans,hospitalClear} from "./src/hospital-plan.js";

let seed=36;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const canvas=document.querySelector("canvas"),scene=createScene(canvas);
const plan=hospitalPlans[ROOF],rooms=plan.rooms,g=newGame([0],{map:"hospital",questEnabled:true,ghostSlot:9,careers:{0:"runner"},spawnRandom:()=>.5});
const p=g.players[0],view={yaw:0,pitch:-.14,perspective:1,light:false,exposure:1.25,reduceHaunt:true,speakers:[]};
g.installed=2;g.ghost.active=false;g.ghost.floor=10;
const frames=[];
function add(name,x,z,tx,tz,pitch,r=null,extra={}){
  frames.push({name,x,z,tx,tz,pitch,room:r?.code,...extra});
}
for(const r of rooms){
  const {x,z,dir,code,id,w,d}=r,n=id+1;
  const shot=(key,u,v,a,b,pitch)=>add(code+"-"+key,x+u,z+dir*v,x+a,z+dir*b,pitch,r);
  shot("entry",0,.33-d/2,0,.32,-.14);
  shot("inside",.5,1.04-d/2,-w*.32,.64,-.12);
  shot("reverse",-.48,d/2-1.81,w*.12,-d/2,-.17);
  shot("top",0,0,0,1,-.10);
  shot("controls",0,d/2-2.52,0,d/2,-.18);
}
for(const a of [
  ["deck-top",2,0,2,1,0],["stairs-a",-40,15,-41,21,.095],["stairs-b",40,15,41,21,.095],
  ["stairs-c",-40,-15,-41,-21,.095],["stairs-d",40,-15,41,-21,.095],
  ["lifts-west",-15,20,-15,24,.09],["lifts-east",15,18,15,24,.09],
  ["mast-east",45.74,-5,44,-12,.34],["mast-west",24,-4,29,-12,.35],
  ["old-west",-34,-4,-36,-12,.35],["old-east",36,-9,36,-12,.15],
  ["tanks",-13,-23,4,-28,.05],["pumps",19,-21,25,-26,.07],
  ["helipad",-7,4,-19,-9,-.11],["service",26.5,14,29,20,.05],
  ["approach",2,3,1,14,.095],["radio",-4,7,1,13,.1],["link",24,-12,37,-12,.05],
  ["ahus",11,0,13,-6,.13],["cooling",19,-2,17,2,.12],
  ["signal",-12,-5,-19,-9,.22],["descent",-14,-3,-22,-9,.3],["touchdown",-14,-5,-22,-9,.025],
  ["open",-18.78,-9,-22,-9,-.10],["step",-19,-9,-22,-9,-.08],["inside",-19,-9,-22,-9,-.08],
  ["closed",-19,-9,-22,-9,-.08],["takeoff",-19,-9,-22,-9,-.08]
])add(...a);
// Supplemental views where the first stair D sightline meets the cabin,
// plus the public side of every lintel and both elevated coax crossings.
for(const r of rooms)add(r.code+"-sign",r.x,r.front-r.dir*2.86,r.x,r.front,.188,r);
add("stairs-d-clear",41,-17.23,41,-21,.205);
add("coax-west",30.87,-7.39,31,-12,.152);
add("coax-east",42.36,-7.4,42,-12,.152);
add("intake",2,-22.94,3,-28,.146);
add("rotor",30.44,10.67,30.75,11.58,-.26,rooms[3]);
window.list=frames;
window.capture=(frame,quality,bench=false)=>{
  const r=rooms.find(r=>r.code===frame.room),top=frame.name.endsWith("-top");
  delete p.transit;delete p.questPose;
  Object.assign(g.hospital,{chapter:0,log:[],done:[],routes:[],routeProgress:{},routeReadyAt:{},liftClock:0,liftTrips:{},closed:{}});
  if(window.powered)g.hospital.log.push([7,0]);
  const yaw=Math.atan2(frame.x-frame.tx,frame.z-frame.tz);
  Object.assign(p,{x:frame.x,z:frame.z,floor:ROOF,yaw,pitch:frame.pitch,motion:0,hidden:0,camera:null,light:false});
  if(!hospitalClear(p.x,p.z,ROOF,g))throw Error("blocked lens "+frame.name+" "+[p.x,p.z]);
  g.hospital.lights=r?{[r.code]:true}:{};
  Object.assign(view,{yaw,pitch:frame.pitch,light:!r});
  const time={signal:1.8,descent:7.2,touchdown:10.7,open:12,step:12,inside:12,closed:12,takeoff:12}[frame.name];
  delete view.hospitalBoarding;
  g.result="";delete g.hospital.escapedBy;delete g.hospital.escapedRoute;
  if(time){
    Object.assign(g.hospital,{routeReadyAt:{3:12},routes:[3],routeProgress:{3:4},liftClock:time});
    const progress={step:.318,inside:.465,closed:.61,takeoff:.81}[frame.name];
    if(progress){
      g.result="won";g.hospital.escapedRoute=3;g.hospital.escapedBy=0;view.hospitalBoarding=progress;
    }
  }
  scene.resize(quality==="low",quality);
  scene.render(3250,g,0,view);
  if(top)scene.top(r);
  if(bench)return benchmark();
  return {stats:scene.stats(),width:canvas.width,height:canvas.height,photo:canvas.toDataURL("image/webp",.82).split(",")[1]};
};
async function benchmark(){
  const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  for(let i=0;i<5;i++){await raf();scene.render(3300+i*33,g,0,view);}
  const n=16,begin=performance.now();
  for(let i=0;i<n;i++){await raf();scene.render(3500+i*33,g,0,view);}
  // Read back the last pixel so the final frame really has completed.
  scene.flush();
  const ms=performance.now()-begin;
  return {stats:scene.stats(),width:canvas.width,height:canvas.height,n,ms,fps:n*1000/ms};
}
`;
const js=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:"iife",
  plugins:[{name:"rf-inspection",setup(b){b.onLoad({filter:/\/src\/scene\.js$/},async a=>{
    const s=await readFile(a.path,"utf8");assert(s.includes(seam));
    return {contents:s.replace(seam,diagnostic),loader:"js"};
  });}}]});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--enable-unsafe-swiftshader"]});
try{
  for(const mode of ["high","low","portrait"]){
  const quality=mode==="high"?"high":"low";
  const mobile=quality==="low",viewport=mode==="portrait"?{width:390,height:844}:mobile?{width:844,height:390}:{width:1024,height:576};
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile}),errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e);});
  page.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.error(m.text());}});
  await page.setContent('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>');
  if(process.env.POWERED==="1")await page.evaluate(()=>{window.powered=true;});
  await page.addScriptTag({content:js.outputFiles[0].text});
  const bench=process.env.BENCH==="1";
  const cdp=await page.context().newCDPSession(page);
  const frames=await page.evaluate(()=>window.list);
  for(const frame of frames){
    const name=frame.name+(mode==="high"?"":"-"+mode);
    if(!filter.test(name))continue;
    const {photo,...metrics}=await page.evaluate(args=>window.capture(...args),[frame,quality,bench]);
    if(bench){
      await cdp.send("HeapProfiler.collectGarbage");
      const {usedSize}=await cdp.send("Runtime.getHeapUsage");metrics.heap=usedSize;
    }else await writeFile(path.join(out,name+".webp"),Buffer.from(photo,"base64"));
    console.log(JSON.stringify({...frame,mode,quality,viewport,...metrics}));
  }
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close();}
