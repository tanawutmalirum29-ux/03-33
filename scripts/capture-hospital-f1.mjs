// Run from either checkout. Uses the game renderer and a diagnostic-only
// orthographic cutaway. Playwright is a QA dependency, outside the game.
// CHROMIUM_EXECUTABLE=/usr/bin/chromium node scripts/capture-hospital-f1.mjs OUT [FILTER]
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
    lens.position.set(r.x,elevation(F1)+3.58,r.z);
    lens.rotation.x=-Math.PI/2;
    renderer.render(scene,lens);
  }
};`;
const entry=`
import {createScene} from "./src/scene.js";
import {newGame,step} from "./src/game.js";
import {interact} from "./src/story.js";
import {F1,hospitalPlans,hospitalClear} from "./src/hospital-plan.js";
import {completeCaseFixture} from "./test/hospital-case-fixture.js";
let seed=36;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const canvas=document.querySelector("canvas"),scene=createScene(canvas);
const plan=hospitalPlans[F1],rooms=plan.rooms,g=newGame([0],{map:"hospital",questEnabled:true,ghostSlot:9,careers:{0:"runner"},spawnRandom:()=>.5});
const p=g.players[0],view={yaw:0,pitch:-.14,perspective:1,light:false,exposure:1.12,reduceHaunt:true,speakers:[]};
g.installed=2;g.ghost.active=false;g.ghost.floor=12;
const frames=[];
function add(name,x,z,tx,tz,pitch,r=null,extra={}){
  frames.push({name,x,z,tx,tz,pitch,room:r?.code,...extra});
}
for(const r of rooms){
  const {x,z,dir,code,id,w,d}=r,n=id+1;
  const shot=(key,u,v,a,b,pitch)=>add(code+"-"+key,x+u,z+dir*v,x+a,z+dir*b,pitch,r);
  if(n===9){
    shot("entry",0,8.35,0,3,.02);shot("inside",4.1,1.86,-.6,5.2,.03);shot("reverse",-3.3,-5,2,6,.02);
  }else{
    shot("entry",0,.36-d/2,0,.65,-.118);
    const left=[1,5,10,11,14,32,33,38,42,47,48].includes(n);
    const s=left?-1:1;
    const presets={
      1:[.56,-2.57,-3.1,-.12],5:[-2.22,-1.69,-7.59,.59],10:[.42,-2.72,-3.15,.16],
      11:[.72,-2.68,-3.19,.11],13:[.88,-2.53,5.39,.28],14:[-.28,-2.49,3.19,.13],
      4:[.49,-2.67,4.9,.49],7:[.51,-2.44,-3.99,.77],27:[-.96,-1.91,3.54,.24]
    };
    const [u,v,a,b]=presets[n]??[-.42*s,-Math.min(2.46,d/2-1.12),s*(w/2-1.03),n>=30?.54:.38];
    shot("inside",u,v,a,b,-.164);
    shot("reverse",n===5?2.22:n===13?-1.4:n>=30?-.78:.87,d/2-1.71,0,-d/2+.53,-.16);
  }
  shot("top",0,0,0,1,-.10);
}
for(const args of [
  ["front",0,51,0,40,.046],["forecourt",17.7,52.4,25.5,46,-.02],
  ["apron",-61,-12.5,-54.2,-18,.008],["emergency",-62,-9.6,-50,-10,.041],
  ["ambulance",-51.42,-12.37,-55,-19,.016],["guard",4.48,43,11,50,.01],
  ["ramp",-61.16,17.87,-56,13,-.045],["rear",-.15,-46,0,-40,.026],
  ["front-gate",1.12,51.46,0,59,.025],["west-gate",-60.47,-11.21,-68,-10,.033],
  ["registration",2.82,27.07,20,29,.013],["lifts",10.6,20.72,14.72,24,.06],
  ["stairs",35.65,-20.24,41,-23.06,.032],["exam-hall",-7.83,-.98,-22,-.26,.012],
  ["direction",0,14,0,0,.025],["emergency-door",-39.24,-9.79,-32,-11.5,.035],
  ["trolley",-22.74,.02,-27,1.42,-.092],["vent",-17.36,-4.99,-19.15,-3.54,-.47],
  ["directory",-5.4,6.63,-9,6,.291],["lobby",0,1.1,0,5.2,.088],["side-door",-31.52,5.44,-36,5.4,-.092],
  ["resus",-31,-16.66,-25.51,-15.52,-.11],["film",-12.64,-16.45,-13,-18.66,-.06],
  ["dispenser",20.57,15.45,17.41,18.55,-.103],["cafe",-34.52,15.02,-40,16.21,-.12],
  ["pharmacy",16.83,8.95,22,10.5,.1],["triage",-15.93,-25.35,-20,-30,.023]
])add(...args);
for(const [index,type,motion] of [[0,"documents","paper"],[1,"computer","keypad"],[2,"pickup","drawer"],[5,"documents","paper"],[7,"safe","keypad"],[9,"computer","keypad"],[11,"mechanism","lever"],[16,"mechanism","lever"],[24,"cctv","keypad"],[45,"wires","wire"]]){
  const r=rooms[index];
  add("work-"+r.code,r.x,r.station.z+r.dir*.37,r.x,r.station.z+r.dir,-.38,r,{type,motion});
}
for(const i of [0,1])for(const elapsed of [8,15]){
  const f=frames.find(q=>q.name===(i?"west":"front")+"-gate");
  frames.push({...f,name:f.name+"-"+elapsed,elapsed,route:i});
}
const terminal=plan.spots.find(q=>q.kind==="camera");
for(const channel of [2,3])add("cctv-"+channel,terminal.x,terminal.z,terminal.x,terminal.z-1,0,null,{channel});
window.list=frames;
window.capture=(frame,quality,bench=false)=>{
  const r=rooms.find(r=>r.code===frame.room),top=frame.name.endsWith("-top");
  delete p.transit;delete p.questPose;
  Object.assign(g.hospital,{chapter:0,log:[],done:[],routes:[],routeProgress:{},routeReadyAt:{},liftClock:0,liftTrips:{},closed:{}});
  if(frame.elapsed){
    const i=frame.route;
    completeCaseFixture(g.hospital);
    Object.assign(g.hospital,{routes:[i],routeProgress:{[i]:4},routeReadyAt:{[i]:15},liftClock:frame.elapsed});
  }
  if(frame.type)p.questPose={...r.station,type:frame.type,motion:frame.motion,phase:"working",stage:1,steps:4,progress:.32};
  const yaw=Math.atan2(frame.x-frame.tx,frame.z-frame.tz);
  Object.assign(p,{x:frame.x,z:frame.z,floor:F1,yaw,pitch:frame.pitch,motion:0,hidden:0,camera:null,light:false});
  if(!hospitalClear(p.x,p.z,F1,g))throw Error("blocked lens "+frame.name+" "+[p.x,p.z]);
  g.hospital.lights=r?{[r.code]:true}:{};
  if(frame.channel!=null){
    if(interact(g,p,true)?.kind!=="camera")throw Error("CCTV terminal");
    for(let i=0;i<frame.channel;i++)step(g,{0:{yaw,pitch:0,channel:1,forward:0,right:0}},.025);
    if(p.camera!==frame.channel)throw Error("CCTV feed");
  }
  Object.assign(view,{yaw,pitch:frame.pitch,light:!r&&frame.channel==null});
  scene.resize(quality==="low",quality);
  scene.render(3250,g,0,view);
  if(top)scene.top(r);
  if(bench)return benchmark();
  return {stats:scene.stats(),width:canvas.width,height:canvas.height,photo:canvas.toDataURL("image/webp",.87).split(",")[1]};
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
  plugins:[{name:"f1-inspection",setup(b){b.onLoad({filter:/\/src\/scene\.js$/},async a=>{
    const s=await readFile(a.path,"utf8");assert(s.includes(seam));
    return {contents:s.replace(seam,diagnostic),loader:"js"};
  });}}]});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--enable-unsafe-swiftshader"]});
try{
  const page=await browser.newPage({viewport:{width:1024,height:576}}),errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e);});
  page.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.error(m.text());}});
  await page.setContent('<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>');
  await page.addScriptTag({content:js.outputFiles[0].text});
  const bench=process.env.BENCH==="1";
  const cdp=await page.context().newCDPSession(page);
  const frames=await page.evaluate(()=>window.list);
  for(const quality of ["high","low"])for(const frame of frames){
    const name=frame.name+(quality==="low"?"-low":"");
    if(!filter.test(name))continue;
    const {photo,...metrics}=await page.evaluate(args=>window.capture(...args),[frame,quality,bench]);
    if(bench){
      await cdp.send("HeapProfiler.collectGarbage");
      const {usedSize}=await cdp.send("Runtime.getHeapUsage");metrics.heap=usedSize;
    }else await writeFile(path.join(out,name+".webp"),Buffer.from(photo,"base64"));
    console.log(JSON.stringify({...frame,quality,...metrics}));
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
