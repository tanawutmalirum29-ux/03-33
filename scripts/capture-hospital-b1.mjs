// Run from either checkout. Uses the game renderer and a diagnostic-only
// orthographic cutaway. Playwright is a QA dependency, outside the game.
// CHROMIUM_EXECUTABLE=/usr/bin/chromium node scripts/capture-hospital-b1.mjs OUT [FILTER]
import {build} from "esbuild";
import {createRequire} from "node:module";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const out=process.argv[2],filter=new RegExp(process.argv[3]||".");
assert(out);await mkdir(out,{recursive:true});
const seam="return { resize, render, lobbyPortraits };";
const diagnostic=`return {resize,render,stats:()=>({...renderer.info.render,textures:renderer.info.memory.textures}),
  top(r){
    const h=r.d+.77,w=Math.max(r.w+.6,h*camera.aspect);
    const lens=new T.OrthographicCamera(-w/2,w/2,w/camera.aspect/2,-w/camera.aspect/2,.01,7);
    lens.position.set(r.x,elevation(B)+2.65,r.z);
    lens.rotation.x=-Math.PI/2;
    renderer.render(scene,lens);
  }
};`;
const entry=`
import {createScene} from "./src/scene.js";
import {newGame,step} from "./src/game.js";
import {interact} from "./src/story.js";
import {B,F1,hospitalPlans,hospitalClear} from "./src/hospital-plan.js";
import {startTravel,tickTravel} from "./src/hospital.js";
import {completeCaseFixture} from "./test/hospital-case-fixture.js";
const canvas=document.querySelector("canvas"),scene=createScene(canvas);
const plan=hospitalPlans[B],rooms=plan.rooms,g=newGame([0],{map:"hospital",questEnabled:true,ghostSlot:9,careers:{0:"runner"},spawnRandom:()=>.5});
const p=g.players[0],view={yaw:0,pitch:-.14,perspective:1,light:false,exposure:1.12,reduceHaunt:true,speakers:[]};
g.installed=2;g.ghost.active=false;g.ghost.floor=F1;
const frames=[];
function add(name,x,z,tx,tz,pitch,r=null,extra={}){
  frames.push({name,x,z,tx,tz,pitch,room:r?.code,...extra});
}
for(const r of rooms){
  const {x,z,dir,front,code,id,w,d}=r;
  const shot=(key,u,v,a,b,pitch)=>add(code+"-"+key,x+u,z+dir*v,x+a,z+dir*b,pitch,r);
  shot("entry",0,.34-d/2,0,.5,-.115);
  const [u,v,a,b]=[
    [-2.44,-2.2,3,1.4],[.56,-2.86,-2.33,.15],[-1.24,-1.88,3.05,.66],[-.38,-2.69,3.66,1],
    [-.92,-1.48,.31,1.88],[.68,-2.34,-2.48,.23],[.65,-1.7,-1.46,.41],
    [.86,-1.52,3.76,.25],[1.52,-2.5,-3.75,.25],[-.81,-1.86,2.24,.07],
    [-.73,-2.5,2.24,.38],[-.81,-2.47,1.91,-.70],[-.71,-1.86,1.68,.48],
    [-.83,-2.37,2.21,-.69],[-.73,-1.59,2.46,.62],[-.86,-2.24,2.39,-.14]
  ][id];
  shot("inside",u,v,a,b,-.17);
  shot("reverse",id===1?2.64:id===7?2.1:-1.09,d/2-1.63,0,-d/2+.5,-.14);
  shot("top",0,0,0,1,-.1);
}
add("garage-centre",0,-3.1,0,24,-.092);
add("garage-zone",-1.48,10.04,-22,10.87,-.14);
add("garage-ambulance",.16,12.57,3.5,17.7,-.05);
add("garage-lifts",9.72,20.99,14.28,24.52,.04);
add("garage-stairs",-44.87,-17.27,-41,-22,.08);
add("garage-ramp",-54.03,-17.54,-56,0,.072);
add("garage-service",14.6,-22.46,16,-28.31,.046);
add("garage-security",6.48,33.44,8.3,30,.014);
add("garage-exit",-.95,33.15,0,39.57,.015);
add("garage-ramp-locked",55.22,-18.85,56,-14,.031,null,{power:0});
add("garage-ramp-ride",56,-14.9,56,14,0,null,{ride:"ramp"});
add("garage-lift-ride",13,22.6,13,25,0,null,{ride:"lift"});
add("garage-stairs-ride",-42.35,20.18,-41,25,0,null,{ride:"stairs"});
for(const i of [0,1,2,3,4,5,7,8,9,12]){
 const r=rooms[i];
 add("detail-"+r.code,r.x+.76,r.station.z-r.dir*1.04,r.x,r.station.z+r.dir,-.22,r);
}
for(const [index,type,motion] of [[0,"fuse","drawer"],[1,"generator","switch"],[2,"wires","wire"],[5,"valve","valve"],[7,"pickup","drawer"]]){
 const r=rooms[index];
 add("work-"+type,r.x-(index===2?.57:0),r.station.z+r.dir*.42,r.x-(index===2?.57:0),r.station.z+r.dir,-.36,r,{type,motion});
}
for(const elapsed of [8,15])add("garage-exit-"+elapsed,-.95,33.15,0,39.57,.015,null,{elapsed});
const terminal=hospitalPlans[F1].spots.find(q=>q.kind==="camera");
for(const channel of [0,1])add("cctv-"+channel,terminal.x,terminal.z,terminal.x,terminal.z-1,0,null,{channel});
window.list=frames;
window.capture=(frame,quality)=>{
  const r=rooms.find(r=>r.code===frame.room),top=frame.name.endsWith("-top");
  delete p.transit;delete p.questPose;g.installed=frame.power??2;
  Object.assign(g.hospital,{chapter:0,log:[],done:[],routes:[],routeProgress:{},routeReadyAt:{},liftClock:0,liftTrips:{}});
  if(frame.elapsed){
    completeCaseFixture(g.hospital);
    Object.assign(g.hospital,{routes:[2],routeProgress:{2:4},routeReadyAt:{2:15},liftClock:frame.elapsed});
  }
  if(frame.type)p.questPose={...r.station,type:frame.type,motion:frame.motion,phase:"working",stage:1,steps:4,progress:.32};
  const yaw=Math.atan2(frame.x-frame.tx,frame.z-frame.tz);
  Object.assign(p,{x:frame.x,z:frame.z,floor:B,yaw,pitch:frame.pitch,motion:0,hidden:0,camera:null,light:false});
  if(!hospitalClear(p.x,p.z,frame.channel!=null?F1:B,g))throw Error("blocked lens "+frame.name+" "+[p.x,p.z]);
  g.hospital.lights=r?{[r.code]:true}:{};
  if(frame.ride){
    if(!startTravel(g,p,frame.ride==="lift"?"lift:"+F1:true)||p.transit.kind!==frame.ride)throw Error("ride "+frame.ride);
    const time=frame.ride==="lift"?p.transit.departure+.26:p.transit.duration*.32;
    g.hospital.liftClock+=time;tickTravel(p,null,time,g);
  }
  if(frame.channel!=null){
    p.floor=F1;
    if(interact(g,p,true)?.kind!=="camera")throw Error("CCTV terminal");
    if(frame.channel)step(g,{0:{yaw,pitch:0,channel:1,forward:0,right:0}},.025);
    if(p.camera!==frame.channel)throw Error("CCTV feed");
  }
  Object.assign(view,{yaw,pitch:frame.pitch,light:!r&&!frame.ride&&frame.channel==null});
  scene.resize(quality==="low",quality);
  scene.render(3250,g,0,view);
  if(top)scene.top(r);
  return {stats:scene.stats(),width:canvas.width,height:canvas.height,photo:canvas.toDataURL("image/webp",.89).split(",")[1]};
};
`;
const js=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:"iife",
  plugins:[{name:"b1-inspection",setup(b){b.onLoad({filter:/\/src\/scene\.js$/},async a=>{
    const s=await readFile(a.path,"utf8");assert(s.includes(seam));
    return {contents:s.replace(seam,diagnostic),loader:"js"};
  });}}]});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--enable-unsafe-swiftshader"]});
try{
  const page=await browser.newPage({viewport:{width:1120,height:630}}),errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e);});
  page.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.error(m.text());}});
  await page.setContent('<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>');
  await page.addScriptTag({content:js.outputFiles[0].text});
  const frames=await page.evaluate(()=>window.list);
  for(const quality of ["high","low"])for(const frame of frames){
    const name=frame.name+(quality==="low"?"-low":"");
    if(!filter.test(name))continue;
    const {photo,...metrics}=await page.evaluate(args=>window.capture(...args),[frame,quality]);
    await writeFile(path.join(out,name+".webp"),Buffer.from(photo,"base64"));
    console.log(JSON.stringify({...frame,quality,...metrics}));
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
