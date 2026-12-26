// Read-only comparative hospital renderer benchmark.
// Usage: node check-hospital-render-perf.mjs <baseline-checkout> <candidate-checkout> <output-dir>
// Each checkout needs npm ci. Playwright is a test-runner dependency, not
// required by the game. Set PLAYWRIGHT_MODULE to its absolute ESM entry
// if it is installed in a separate QA tool directory. If no custom
// Chromium is set, Playwright uses its installed Chromium. Optional:
// CHROMIUM_EXECUTABLE=/path/to/chromium or CHROMIUM_MODULE=/path/to/
// @sparticuz/chromium/build/index.js for headless cloud environments.
// Results to stdout (JSONL); diagnostic bundles are written only to output-dir.
import fs from "node:fs/promises";
import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const [basePath,freezePath,outPath]=process.argv.slice(2);
if(!basePath||!freezePath||!outPath)throw Error("Usage: node check-hospital-render-perf.mjs <baseline-checkout> <candidate-checkout> <output-dir>");
const out=path.resolve(outPath),variants={base:path.resolve(basePath),freeze2:path.resolve(freezePath)};
for(const root of Object.values(variants))if(out===root||out.startsWith(root+path.sep))throw Error("Use an output directory outside both checkouts");
await fs.mkdir(out,{recursive:true});
const {build}=await import(pathToFileURL(path.join(variants.freeze2,"node_modules/esbuild/lib/main.js")));
const modulePath=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(modulePath?pathToFileURL(path.resolve(modulePath)):"playwright");
const chromiumModule=process.env.CHROMIUM_MODULE;
const customBinary=chromiumModule?(await import(pathToFileURL(path.resolve(chromiumModule)))).default:null;
const launchOptions=customBinary?{executablePath:await customBinary.executablePath(),args:customBinary.args}:process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{};
const source=(root)=>`
import {createScene} from ${JSON.stringify(root+'/src/scene.js')};
import {newGame} from ${JSON.stringify(root+'/src/game.js')};
import {B,F1,F2,ROOF,hospitalPlans,hospitalClear,pad} from ${JSON.stringify(root+'/src/hospital-plan.js')};
import {sight} from ${JSON.stringify(root+'/src/floor.js')};
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
const canvas=document.querySelector('canvas');
const start=performance.now(),scene=createScene(canvas);
window.sceneCreationMs=performance.now()-start;
const view={yaw:0,pitch:-.10,perspective:1,light:false,exposure:1.05,reduceHaunt:true,speakers:[],spectateZoom:2.5};
let g,clock=0,round=0;
function fresh(){round++;g=newGame([0,1,2,3,4,5,6,7,8,9],{map:"hospital",questEnabled:true,ghostSlot:8,ghostType:"warden",secondGhost:{slot:9,type:"doll"},spawnRandom:()=>.5,careers:{0:"runner",1:"runner",2:"medic",3:"blind",4:"guard",5:"runner",6:"medic",7:"guard"}});g.installed=2;g.hospital.extra=42;g.hospital.routeReadyAt={};g.hospital.lights={};}
fresh();
const room=(floor,name)=>hospitalPlans[floor].rooms.find(r=>r.name===name);
function roomCase(floor,name){
 const r=room(floor,name),prop=hospitalPlans[floor].props.find(p=>p.kind==="station"&&p.roomName===name&&Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2);
 return {floor,x:prop.x,z:prop.z-r.dir*(prop.d/2+2.35),yaw:r.dir===1?Math.PI:0,room:r.code};
}
const cases={
 "F1-lobby":{floor:F1,x:0,z:-1.2,yaw:Math.PI,room:"F1-009"},
 "B1-parking":{floor:B,x:0,z:0,yaw:Math.PI/2},
 "F2-ICU":roomCase(F2,"ไอซียู"),
 "RF-helipad":{floor:ROOF,x:pad.x+3.4,z:pad.z+6,yaw:0,aircraft:true},
 "F1-MRI":roomCase(F1,"MRI"),
 "F1-CT":roomCase(F1,"CT Scan"),
 "F2-surgery":roomCase(F2,"ห้องผ่าตัด"),
 "B1-morgue":roomCase(B,"ห้องเก็บศพ"),
 "F1-kitchen":roomCase(F1,"ห้องครัว"),
 "B1-toilet":roomCase(B,"ห้องน้ำชาย"),
 "team8-idle":{floor:F1,x:0,z:-4.35,yaw:Math.PI,team:true,work:false,room:"F1-009"},
 "team8-quests":{floor:F1,x:0,z:-4.35,yaw:Math.PI,team:true,work:true,room:"F1-009"},
 "B1-fuse":{floor:B,x:-23,z:-34.455,yaw:0,room:"B1-001",electrical:true},
};
function stand(o,p){
 if(!hospitalClear(o.x,o.z,o.floor,g)){
  const candidates=[];
  for(let x=-1.5;x<=1.5;x+=.25)for(let z=-1.5;z<=1.5;z+=.25){const q={...o,x:o.x+x,z:o.z+z};if(hospitalClear(q.x,q.z,q.floor,g))candidates.push(q);}
  candidates.sort((a,b)=>Math.hypot(a.x-o.x,a.z-o.z)-Math.hypot(b.x-o.x,b.z-o.z));
  if(!candidates[0])throw Error("no clear fixture "+JSON.stringify(o));o=candidates[0];
 }
 Object.assign(p,{x:o.x,z:o.z,floor:o.floor,yaw:o.yaw??0,pitch:0,motion:0,running:false,light:false,hidden:0,eliminated:false,downed:0,camera:null,transit:null});
 return o;
}
function place(label){
 const c=cases[label],self=g.players[0];if(!c)throw Error(label);
 // Deliberately positioned performance fixture, not valid simultaneous
 // same-station gameplay. Eight visible rig instances stress render path.
 for(const p of [...Object.values(g.players),g.ghost,g.partner]){p.floor=c.floor===B?ROOF:B;delete p.questPose;p.active=false;}
 g.hospital.lights=c.room?{[c.room]:true}:{};
 g.hospital.routeReadyAt=c.aircraft?{3:g.hospital.liftClock||0}:{};
 stand(c,self);
 if(c.team){
  const pts=[];
  for(let row=0;row<3;row++)for(let col=0;col<4;col++)pts.push({floor:F1,x:(col-1.5)*1.12,z:-1.95+row*1.56,yaw:0});
  for(let i=1;i<8;i++){
   const o=pts[i-1];stand(o,g.players[i]);
   if(c.work){const types=["","fuse","wires","bell","documents","safe","radio","computer"];const type=types[i],p=g.players[i];p.questPose={type,phase:"working",stage:1,steps:5,motion:({fuse:"fuse-slot",wires:"wire",bell:"bell",documents:"file",safe:"keypad",radio:"frequency",computer:"keypad"})[type],progress:.30,duration:5,x:p.x,z:p.z+.53,floor:F1,yaw:0};}
  }
  stand({floor:F1,x:-3.5,z:1.3,yaw:0},g.ghost);stand({floor:F1,x:3.5,z:1.3,yaw:0},g.partner);
  for(const a of [g.ghost,g.partner])Object.assign(a,{active:true,delay:0,wakeRemaining:0,motion:.72});
 }
 if(c.electrical){const r=hospitalPlans[B].rooms[0],prop=hospitalPlans[B].props.find(p=>p.kind==="station"&&p.roomName===r.name);
  stand({floor:B,x:prop.x,z:prop.z-r.dir*(prop.d/2+.53),yaw:r.dir===1?Math.PI:0},self);
  self.questPose={type:"fuse",phase:"working",stage:0,steps:6,motion:"drawer",progress:.08,duration:4,x:r.station.x,z:r.station.z,floor:B,yaw:Math.PI};
 }
 Object.assign(view,{yaw:self.yaw,pitch:c.team?-.12:-.20,perspective:1});
 return {label,x:self.x,z:self.z,floor:self.floor,actors:Object.values(g.players).filter(p=>p.floor===self.floor&&!p.eliminated&&sight(self,p,g)).length,ghosts:[g.ghost,g.partner].filter(a=>a.floor===self.floor&&a.active&&sight(self,a,g)).length,questActors:Object.values(g.players).filter(p=>p.questPose&&p.floor===self.floor).length,round};
}
function frame(sync=true){
 const began=performance.now();clock+=33;scene.render(clock,g,0,view);const submitted=performance.now();if(sync)scene.qaFinish();const finished=performance.now();
 return {...scene.qaInfo(),submitMs:submitted-began,finishMs:finished-submitted,totalMs:finished-began};
}
window.run=(label,n=3,quality="low",nextRound=false)=>{
 if(nextRound)fresh();
 const position=place(label),before=performance.now();scene.resize(true,quality);const cold=frame();
 const resizeFirstMs=performance.now()-before;
 const warm=[];for(let i=0;i<n;i++){for(const p of Object.values(g.players))if(p.questPose)p.questPose.progress=Math.min(.75,p.questPose.progress+.006);warm.push(frame());}
 return {position,cold,resizeFirstMs,warm};
};
window.ready=true;
`;
for(const [name,root] of Object.entries(variants)){
 const seam="return { resize, render, lobbyPortraits };";
 await build({stdin:{contents:source(root),resolveDir:out,loader:"js"},bundle:true,format:"iife",outfile:out+"/"+name+".js",plugins:[{name:"readonly-renderer-diagnostics",setup(b){b.onLoad({filter:/\/src\/scene\.js$/},async args=>{const s=await fs.readFile(args.path,"utf8");assert(s.includes(seam));return {contents:s.replace(seam,"return { resize, render, lobbyPortraits,qaInfo:()=>({render:{...renderer.info.render},memory:{...renderer.info.memory},pixelRatio:renderer.getPixelRatio(),width:renderer.domElement.width,height:renderer.domElement.height}),qaFinish:()=>renderer.getContext().finish() };"),loader:"js"};});}}]});
 await fs.writeFile(out+"/"+name+".html",`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,canvas{margin:0;width:100%;height:100%;display:block;background:#151b20}</style></head><body><canvas></canvas><script src="${name}.js"></script></body></html>`);
}
const server=http.createServer(async(req,res)=>{
  const pathname=new URL(req.url,"http://localhost").pathname;
  if(pathname==="/favicon.ico"){res.writeHead(204);res.end();return;}
  try{
    const data=await fs.readFile(path.join(out,pathname));
    res.writeHead(200,{"content-type":pathname.endsWith(".js")?"application/javascript; charset=utf-8":"text/html; charset=utf-8"});
    res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({...launchOptions,headless:true});
try{
 for(const name of Object.keys(variants)){
  const p=await browser.newPage({viewport:{width:760,height:428},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  const before=Date.now();await p.goto(url+"/"+name+".html",{waitUntil:"load"});await p.waitForFunction(()=>window.ready,{timeout:60000});
  const startup={loadWallMs:Date.now()-before,sceneCreationMs:await p.evaluate(()=>sceneCreationMs)};
  console.log(JSON.stringify({name,startup}));
  const cdp=await p.context().newCDPSession(p);await cdp.send("Performance.enable");
  async function sample(label,pass,n=3,nextRound=false){
    const r=await p.evaluate(([l,n,f])=>window.run(l,n,"low",f),[label,n,nextRound]);
    const heap=Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(x=>[x.name,x.value]));
    console.log(JSON.stringify({name,pass,label,...r,heapUsed:heap.JSHeapUsedSize,heapTotal:heap.JSHeapTotalSize}));
  }
  for(const label of ["F1-lobby","B1-parking","F2-ICU","RF-helipad","F1-MRI","F1-CT","F2-surgery","B1-morgue","F1-kitchen","B1-toilet","B1-fuse","team8-idle","team8-quests"])await sample(label,1);
  await cdp.send("HeapProfiler.collectGarbage");
  console.log(JSON.stringify({name,pass:"afterGc1",heap:Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.filter(x=>x.name.includes("Heap")).map(x=>[x.name,x.value]))}));
  for(const pass of [2,3]){
   for(const [i,label] of ["F1-lobby","B1-parking","F2-ICU","RF-helipad","team8-quests"].entries())await sample(label,pass,2,i===0);
   await cdp.send("HeapProfiler.collectGarbage");
   console.log(JSON.stringify({name,pass:"afterGc"+pass,heap:Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.filter(x=>x.name.includes("Heap")).map(x=>[x.name,x.value]))}));
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({name,done:true,errors}));
  await p.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
