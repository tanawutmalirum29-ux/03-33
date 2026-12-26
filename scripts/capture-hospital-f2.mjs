// Run from either checkout. Uses the game renderer and a diagnostic-only
// orthographic cutaway. Playwright is a QA dependency, outside the game.
// CHROMIUM_EXECUTABLE=/usr/bin/chromium node scripts/capture-hospital-f2.mjs OUT [FILTER]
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
    const h=r.d+.77,w=Math.max(r.w+.6,h*camera.aspect);
    const lens=new T.OrthographicCamera(-w/2,w/2,w/camera.aspect/2,-w/camera.aspect/2,.01,7);
    lens.position.set(r.x,elevation(F2)+3.58,r.z);
    lens.rotation.x=-Math.PI/2;
    renderer.render(scene,lens);
  }
};`;
const entry=`
import {createScene} from "./src/scene.js";
import {newGame} from "./src/game.js";

import {F2,hospitalPlans,hospitalClear} from "./src/hospital-plan.js";

let seed=36;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const canvas=document.querySelector("canvas"),scene=createScene(canvas);
const plan=hospitalPlans[F2],rooms=plan.rooms,g=newGame([0],{map:"hospital",questEnabled:true,ghostSlot:9,careers:{0:"runner"},spawnRandom:()=>.5});
const p=g.players[0],view={yaw:0,pitch:-.14,perspective:1,light:false,exposure:1.25,reduceHaunt:true,speakers:[]};
g.installed=2;g.ghost.active=false;g.ghost.floor=10;
const frames=[];
function add(name,x,z,tx,tz,pitch,r=null,extra={}){
  frames.push({name,x,z,tx,tz,pitch,room:r?.code,...extra});
}
for(const r of rooms){
  const {x,z,dir,code,id,w,d}=r,n=id+1;
  const shot=(key,u,v,a,b,pitch)=>add(code+"-"+key,x+u,z+dir*v,x+a,z+dir*b,pitch,r);
  const s=n===43||n===49||n===53||n===59?1:-1;
  shot("entry",0,.32-d/2,0,.55,-.134);
  shot("inside",-.48*s,.82-d/2,s*(w/2-1.4),.43,-.185);
  shot("reverse",.35*s,d/2-1.76,0,-d/2,-.12);
  shot("top",0,0,0,1,-.10);
}
for(const a of [
  ["icu",13.78,-9.5,4,-11,.09],["lifts",11,21,15,24,.1],
  ["wards",-43,-29,-25,-29,.01],["service",-34,-9.52,-42,-9.52,.03],
  ["nurses",-5,1,0,3,.12],["central",21,-.21,11,0,.04],
  ["duct",17.79,4,19.7,3.53,-.42],["stairs",35,-21.3,41,-23,.02]
])add(...a);
for(const r of rooms.filter(r=>r.bedsideBell)){
  const {contact:c,side}=r.bedsideBell;
  add("call-"+r.code,c.x+side*1.07,c.z-r.dir*.79,c.x,c.z,-.39,r);
}
// Additional oblique views behind the screen, the on-call bay and the
// service equipment. Kept out of the fixed before/after camera sample.
if(window.details)for(const a of [
  ["icu-bay",1.16,-12.18,-1.37,-15.69,-.11,0],
  ["icu-gas",.16,-16.44,-1.44,-17.82,-.086,0],
  ["or-light",-37.89,-12.81,-40.58,-15.03,.174,1],
  ["recorder",43.7,-13.6,44,-17.5,-.029,2],
  ["ward-aisle",-34.95,11.43,-38.38,15.14,-.12,12],
  ["rest",9.53,-4.55,7.43,-6.4,-.19,38],
  ["family",-29.17,-4.24,-32.82,-5.38,-.04,42],
  ["autoclave",15.86,4.23,18.78,5.7,-.09,55],
  ["laundry",29.42,4.31,31.94,5.37,-.12,57],
  ["stall",35.98,6.03,33.34,3.32,-.31,58],
  ["stairs-c",-39.54,-19.91,-41,-22,.10,null],
  ["station",-2.57,1.14,0,3.2,.12,null]
]){
  const index=a.pop();add(...a,rooms[index]);
}
window.list=frames;
window.capture=(frame,quality,bench=false)=>{
  const r=rooms.find(r=>r.code===frame.room),top=frame.name.endsWith("-top");
  delete p.transit;delete p.questPose;
  Object.assign(g.hospital,{chapter:0,log:[],done:[],routes:[],routeProgress:{},routeReadyAt:{},liftClock:0,liftTrips:{},closed:{}});
  const yaw=Math.atan2(frame.x-frame.tx,frame.z-frame.tz);
  Object.assign(p,{x:frame.x,z:frame.z,floor:F2,yaw,pitch:frame.pitch,motion:0,hidden:0,camera:null,light:false});
  if(!hospitalClear(p.x,p.z,F2,g))throw Error("blocked lens "+frame.name+" "+[p.x,p.z]);
  g.hospital.lights=r?{[r.code]:true}:{};
  Object.assign(view,{yaw,pitch:frame.pitch,light:!r});
  scene.resize(quality==="low",quality);
  scene.render(3250,g,0,view);
  if(top)scene.top(r);
  if(bench)return benchmark();
  return {stats:scene.stats(),width:canvas.width,height:canvas.height,photo:canvas.toDataURL("image/webp",.82).split(",")[1]};
};
async function benchmark(){
  const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  for(let i=0;i<5;i++){await raf();scene.render(3300+i*33,g,0,view);}
  const n=18,begin=performance.now();
  for(let i=0;i<n;i++){await raf();scene.render(3500+i*33,g,0,view);}
  // Read back the last pixel so the final frame really has completed.
  scene.flush();
  const ms=performance.now()-begin;
  return {stats:scene.stats(),width:canvas.width,height:canvas.height,n,ms,fps:n*1000/ms};
}
`;
const js=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:"iife",
  plugins:[{name:"f2-inspection",setup(b){b.onLoad({filter:/\/src\/scene\.js$/},async a=>{
    const s=await readFile(a.path,"utf8");assert(s.includes(seam));
    return {contents:s.replace(seam,diagnostic),loader:"js"};
  });}}]});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--enable-unsafe-swiftshader"]});
try{
  for(const quality of ["high","low"]){
  const mobile=quality==="low",viewport=mobile?{width:844,height:390}:{width:1024,height:576};
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile}),errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e);});
  page.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.error(m.text());}});
  await page.setContent('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>');
  if(process.env.DETAILS==="1")await page.evaluate(()=>{window.details=true;});
  await page.addScriptTag({content:js.outputFiles[0].text});
  const bench=process.env.BENCH==="1";
  const cdp=await page.context().newCDPSession(page);
  const frames=await page.evaluate(()=>window.list);
  for(const frame of frames){
    const name=frame.name+(quality==="low"?"-low":"");
    if(!filter.test(name))continue;
    const {photo,...metrics}=await page.evaluate(args=>window.capture(...args),[frame,quality,bench]);
    if(bench){
      await cdp.send("HeapProfiler.collectGarbage");
      const {usedSize}=await cdp.send("Runtime.getHeapUsage");metrics.heap=usedSize;
    }else await writeFile(path.join(out,name+".webp"),Buffer.from(photo,"base64"));
    console.log(JSON.stringify({...frame,quality,viewport,...metrics}));
  }
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close();}
