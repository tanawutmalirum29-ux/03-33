// Reproducible visual survey through the game's actual createScene() renderer.
// Camera placement is only for render inspection, never a gameplay balance test.
// Prerequisites: npm ci; playwright available to Node; CHROME=/path/to/chromium
// DORM_ARCHITECTURE=1 captures matched door, stair, gate and room fixtures.
// DORM_CIRCUITS=1 compares the same view through each breaker/torch state.
import { build } from "esbuild";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
const {chromium}=createRequire(import.meta.url)("playwright");
const out=resolve(process.argv[2]||"docs/qa/dorm-v2-render");
await mkdir(out,{recursive:true});
const interior=process.env.DORM_INTERIORS==="1";
const relayOnly=process.env.DORM_RELAY==="1";
const workOnly=process.env.DORM_WORK==="1";
const polish=process.env.DORM_FINAL==="1";
const lightsOnly=process.env.DORM_LIGHTS==="1";
const stateOnly=process.env.DORM_FINAL_QA==="1";
const architecture=process.env.DORM_ARCHITECTURE==="1";
const circuits=process.env.DORM_CIRCUITS==="1";
const floorOnly=Number(process.env.DORM_FLOOR||0);
const entry=`
const interior=${JSON.stringify(interior)};
const relayOnly=${JSON.stringify(relayOnly)};
const workOnly=${JSON.stringify(workOnly)};
const polish=${JSON.stringify(polish)};
const lightsOnly=${JSON.stringify(lightsOnly)};
const stateOnly=${JSON.stringify(stateOnly)};
const architecture=${JSON.stringify(architecture)};
const circuits=${JSON.stringify(circuits)};
const floorOnly=${JSON.stringify(floorOnly)};
import {createScene} from "./src/scene.js";
import {newGame} from "./src/game.js";
import {rooms,plans,sites,levels,drawers} from "./src/dorm-plan.js";
import {dormClear} from "./src/dorm-path.js";
let draw=0,tri=0;
for(const [name,instances,count] of [["drawArrays",-1,2],["drawElements",-1,1],["drawArraysInstanced",3,2],["drawElementsInstanced",4,1]]){
 const old=WebGL2RenderingContext.prototype[name];
 WebGL2RenderingContext.prototype[name]=function(...a){
  draw++;if(a[0]===this.TRIANGLES)tri+=a[count]*(instances<0?1:a[instances])/3;
  return old.apply(this,a);
 };
}
const canvas=document.querySelector("canvas"),world=createScene(canvas);
const game=newGame([0],{dormV2:true,spawnRandom:()=>.3});
game.dorm.done.push("unlock","fireKey");game.dorm.power=63;game.roomLights=0xffffff;game.ghost.active=false;game.ghost.wakeRemaining=9999;
const p=game.players[0];p.job="medic";
const clear=(floor,x,z)=>dormClear(game,x,z,floor,.18);
function sample(floor,x,z,limit=null){
  if((!limit||limit(x,z))&&clear(floor,x,z))return {x,z,floor};
  for(let r=.2;r<3;r+=.15)for(let i=0;i<24;i++){
   const X=x+r*Math.cos(i*Math.PI/12),Z=z+r*Math.sin(i*Math.PI/12);
   if(limit&&!limit(X,Z))continue;
   if(clear(floor,X,Z))return {x:X,z:Z,floor};
  }
  throw Error("No clear visual camera at "+[floor,x,z]);
}
const visits=[];
for(const room of rooms.values()){
 const {floor,id,x,z,w,d}=room,bed=typeof id==="number",door=plans[floor].doors.find(q=>q.number===id),side=Math.sign(x);
 const inside=(X,Z)=>Math.abs(X-x)<w/2-.22&&Math.abs(Z-z)<d/2-.22;
 let lens,aim;
 if(bed){
  if(interior||polish){
    const bedProp=plans[floor].props.find(p=>p.room===id&&["bed","burnt","covered","bunk"].includes(p.kind));
    lens=sample(floor,door.x+side*2.8,z+.38,inside);
    aim={x:x+side*w*.23,z:bedProp?z+(bedProp.z-z)*.55:z-.22};
  }else{
    lens=sample(floor,door.x+side*.48,door.z,inside);
    aim={x:x+side*w*.26,z:z-.5};
  }
 }else if(sites[id]?.stand){
  const t=sites[id],stand=t.stand;
  if(polish){
    // Enter the actual service room and frame its station plus functional
    // furniture, rather than looking straight at only the same small desk.
    const equipment=plans[floor].props.filter(p=>p!==t&&inside(p.x,p.z)&&["washer","cot","sink","stove","booth","fridge","files","shelf","motor","ruins","shrine","sofa","toilet"].includes(p.kind))[0];
    lens=sample(floor,t.x+t.dx*Math.min(3.6,Math.max(1.75,w*.4)),t.z+t.dz*Math.min(3.6,Math.max(1.75,d*.56)),inside);
    aim=equipment?{x:(t.x+equipment.x)/2,z:(t.z+equipment.z)/2}:{x:t.x,z:t.z};
  }else{
    lens=sample(floor,stand.x+t.dx*.70,stand.z+t.dz*.70,inside);
    aim={x:t.x,z:t.z};
  }
 }else{
  lens=sample(floor,x,z,inside);aim={x:x+(x>0?-1:1)*1.7,z:z-d*.25};
 }
 if(!interior||bed)visits.push({key:String(id),label:String(id)+" • "+room.name,floor,kind:interior?"interior":"room",lens,aim});
 if(room.bathroom&&(!interior||[202,312].includes(id))){
  const q=room.bathroom,stand=(interior||polish)?q.stand:q.entry;
  const bathLens=sample(floor,stand.x,stand.z,inside);
  visits.push({key:id+"-bath",label:String(id)+" ห้องน้ำ",floor,kind:interior?"bath-interior":"bath",lens:bathLens,aim:{x:(interior||polish)?q.x-Math.sign(room.x)*.66:q.x,z:q.z}});
 }
}
const overview=[
 ["lobby",1,0,15.1,0,-1],["courtyard",1,0,9,0,-1],
 ["parking",1,0,22.3,-1,0],
 ["f2-west",2,-8,8,0,-1],["f2-east",2,8,-8,0,1],
 ["f3-west",3,-8,8,0,-1],["f3-east",3,8,-8,0,1],
 ["roof-tanks",4,0,-9,0,-1],["roof-plant",4,9,8,1,-1]
];
if(!interior)for(const [key,floor,x,z,dx,dz] of overview){const lens=sample(floor,x,z);visits.push({key,label:key,floor,kind:"overview",lens,aim:{x:lens.x+dx*3,z:lens.z+dz*3}});}
if(relayOnly){
 const at=sites["แผงฉุกเฉินนอกหอ"],lens=sample(1,at.stand.x+at.dx*.65,at.stand.z+at.dz*.65);
 visits.splice(0,visits.length,{key:"front-relay",label:"แผงฉุกเฉินลานหน้า",floor:1,kind:"relay",lens,aim:{x:at.x,z:at.z}});
}
if(workOnly){
 visits.length=0;
 for(const [id,site] of [["tools","ห้องช่าง"],["spare","ซักรีด"],["extra","รปภ."],["breaker","ไฟฟ้า"],["frontKey","แผงฉุกเฉินนอกหอ"],["roofRelay","ห้องเครื่อง"],["tape",312],["report","ล็อบบี้"],["footage","CCTV"]]){
  const at=sites[site],lens=sample(at.floor,at.stand.x+at.dx*.42,at.stand.z+at.dz*.42);
  for(const [phase,time] of [["off",110000],["on-a",110000],["on-b",110380]]){
   visits.push({key:id+"-"+phase,label:id+" "+phase,floor:at.floor,kind:"work",lens,aim:{x:at.x,z:at.z},work:phase==="off"?null:id,time});
  }
 }
}
if(lightsOnly){
 visits.length=0;
 for(const r of rooms.values()){
  if(typeof r.id!=="number")continue;
  const side=Math.sign(r.x),inside=(X,Z)=>Math.abs(X-r.x)<r.w/2-.22&&Math.abs(Z-r.z)<r.d/2-.22;
  const lens=sample(r.floor,r.x+side*.55,r.z+.4,inside);
  const bit=r.id>=300?r.id-301:r.id-201+12;
  for(const [phase,mask] of [["off",0],["on",1<<bit]]){
   visits.push({key:r.id+"-"+phase,label:r.id+" "+phase,floor:r.floor,kind:"lights",lens,aim:{x:r.x+side*.6,z:r.z-1.8},lightMask:mask,noTorch:true,room:r.id});
  }
 }
}
if(stateOnly){
 visits.length=0;
 for(const [site,cue] of [[202,"hauntGlass"],[303,"phone"],[207,"paper"],["CCTV","switch"]]){
  const at=sites[site],lens=sample(at.floor,at.stand.x+at.dx*.25,at.stand.z+at.dz*.25);
  for(const phase of ["off","active","reduced"]){
   visits.push({key:String(site)+"-"+phase,label:String(site)+" "+phase,floor:at.floor,kind:"incident",lens,aim:{x:at.x,z:at.z},incident:phase==="off"?null:{site,cue,time:100},reduced:phase==="reduced",incidentAge:1.2});
  }
 }
 const q=drawers.find(q=>q.floor===1&&Math.abs(q.x-sites["ห้องช่าง"].x)<1&&Math.abs(q.z-sites["ห้องช่าง"].z)<1);
 const at=sites["ห้องช่าง"],lens=sample(at.floor,at.stand.x+at.dx*.15,at.stand.z+at.dz*.15);
 for(const opened of [false,true])visits.push({key:"drawer-"+opened,label:"drawer "+(opened?"opened":"closed"),floor:1,kind:"drawer",lens,aim:{x:at.x,z:at.z},opened:opened?[q.index]:[]});
 const exit=sites["ประตูหน้า"],gateLens=sample(1,exit.stand.x+exit.dx*.3,exit.stand.z+exit.dz*.3);
 for(const ready of [false,true])visits.push({key:"gate-"+ready,label:"gate "+(ready?"ready":"locked"),floor:1,kind:"gate",lens:gateLens,aim:{x:exit.x,z:exit.z},ready});
}
if(architecture){
 visits.length=0;
 function view(key,floor,x,z,tx,tz,pitch,options={}){
   const lens=sample(floor,x,z);
   visits.push({key,label:key,kind:"architecture",floor,lens,aim:{x:tx,z:tz},pitch,...options});
 }
 view("stair-a",1,-21.05,-2.12,-19.71,-8.32,.105,{power:0});
 view("front-locked",1,-.58,20.58,0,23.45,-.105);
 view("front-open",1,-.58,20.58,0,23.45,-.105,{openedGate:"front"});
 view("door-closed",2,7.13,-.18,10,-1.6,-.077,{closed:209});
 view("door-open",2,7.13,-.18,10,-1.6,-.077);
 view("door-inside",2,13.46,-1.52,10,-1.89,-.09,{closed:209});
 view("stair-down",2,-20.38,-14.68,-20,-10.6,-.58);
 view("fire-locked",2,25.55,14.95,25,12,-.065,{lockedC:true});
 view("fire-open",2,25.55,14.95,25,12,.106);
 view("bunk-209",2,13.15,-1,13.91,-3.32,-.116);
 view("wardrobe",2,-13.24,-2.56,-11.89,-.62,-.13);
 view("stair-b",3,19.53,-2.16,20.24,-8.32,.09);
 view("clock-302",3,-12.9,-5.1,-15.3,-6.2,.075);
 view("desk-312",3,12.88,10.42,14.95,10.38,-.107);
 view("roof-guard",4,-19.85,-3.44,-20,-7.9,-.14);
}
if(circuits){
 visits.length=0;
 function series(key,floor,x,z,tx,tz,pitch,cases){
   const lens=sample(floor,x,z);
   for(const [label,power,clock,torch=false,reduced=false,unlock=false] of cases){
     visits.push({key:key+"-"+label,label:key+" "+label,kind:"circuits",floor,lens,aim:{x:tx,z:tz},
       pitch,power,clock,noTorch:!torch,reduced,unlock,lightMask:0});
   }
 }
 series("backup",1,-7.64,-1.1,-8.17,-6,.04,[["high",0,3],["dip",0,3.6],["mains",1,3.6]]);
 series("west",2,-7.64,3.8,-8.25,-3,.04,[
   ["off",0,1],["east-only",4,1],["on",2,1],["dip",2,2.2],["return",2,3.8],
   ["reduced",2,1,false,true],["reduced-later",2,2.2,false,true]
 ]);
 series("east",2,7.17,2.94,10,-1.25,-.075,[["broken",63,1],["torch",63,1,true]]);
 series("burnt",3,-7.64,8.71,-8.1,1,.04,[["on",63,1],["dip",63,5.1],["lockdown",63,5.1,false,false,true]]);
}
window.visits=floorOnly?visits.filter(at=>at.floor===floorOnly):visits;
window.heap=()=>Number.isFinite(performance.memory?.usedJSHeapSize)?performance.memory.usedJSHeapSize:null;
window.renderVisit=at=>{
 Object.assign(p,at.lens,{yaw:0,pitch:0,light:!at.noTorch});
 game.roomLights=at.lightMask??0xffffff;
 game.dorm.opened=at.opened??[];
 game.dorm.incident=at.incident;
 game.team.time=at.clock??(at.ready?557:at.incident?100+(at.incidentAge??0):0);
 if(at.kind==="gate"){game.dorm.done=["unlock","fireKey","report",...(at.ready?["front"]:[])];}
 else game.dorm.done=["unlock","fireKey"];
 if(circuits){
   game.dorm.power=at.power;
   game.dorm.done=at.unlock?["unlock"]:[];
 }
 if(architecture){
   game.dorm.power=at.power??63;
   game.dorm.done=at.lockedC?["unlock"]:["unlock","fireKey"];
   game.roomDoors=at.closed?{[at.closed]:{closed:true}}:{};
   game.exitOpenings=at.openedGate?{[at.openedGate]:{open:true,elapsed:50}}:{};
 }
 const yaw=Math.atan2(p.x-at.aim.x,p.z-at.aim.z);
 const pitch=at.pitch??(at.kind.startsWith("bath")?-.23:at.kind==="work"||at.kind==="drawer"?-.24:at.kind==="lights"?-.05:interior||polish?-.10:-.07);
 if(at.work)p.work={id:at.work};else delete p.work;
 draw=tri=0;
 const t=performance.now();
 const rendered=world.render(at.time??110000,game,0,{exposure:circuits?1.05:1.38,light:!at.noTorch,bob:0,yaw,pitch,reduceHaunt:at.reduced??!at.incident,suppressHaunt:!at.incident&&!circuits,perspective:1});
 const renderMs=performance.now()-t;
 if(!rendered)throw Error("Renderer did not render canvas");
 let luma=null;
 if(at.kind==="lights"||circuits){
  const c=document.createElement("canvas");c.width=32;c.height=18;const ctx=c.getContext("2d");
  ctx.drawImage(canvas,0,0,32,18);const p=ctx.getImageData(0,0,32,18).data;let sum=0;
  for(let i=0;i<p.length;i+=4)sum+=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2];
  luma=sum/(32*18);
 }
 return {image:canvas.toDataURL("image/webp",.87),draw,tri,submitMs:renderMs,width:canvas.width,height:canvas.height,luma};
};
`;
let browser;
try{
  const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd(),sourcefile:"dorm-visual-qa.js"},bundle:true,format:"iife",write:false});
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||"/usr/bin/chromium",args:["--no-sandbox","--no-zygote","--in-process-gpu","--ignore-gpu-blocklist","--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const width=Number(process.env.DORM_WIDTH||384),height=Number(process.env.DORM_HEIGHT||216);
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];
  page.on("pageerror",e=>{errors.push(String(e));console.error(e);});
  page.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.error(m.text());}});
  await page.setContent('<html><style>*{box-sizing:border-box}body{margin:0;background:#111}canvas{width:100vw;height:100vh;display:block}</style><canvas id="world"></canvas></html>');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.waitForFunction(()=>!!window.visits,undefined,{timeout:120000});
  const visits=(await page.evaluate(()=>window.visits)).sort((a,b)=>a.floor-b.floor||a.kind.localeCompare(b.kind));
  const captured=[];
  async function saveSheet(floor,kind){
    const rows=captured.filter(a=>a.floor===floor&&a.kind===kind);
    if(!rows.length)return;
    const image=await page.evaluate(async rows=>{
      const cols=3,w=384,h=216,label=27, sheet=document.createElement("canvas");
      sheet.width=cols*w;sheet.height=Math.ceil(rows.length/cols)*(h+label);
      const c=sheet.getContext("2d");c.fillStyle="#112022";c.fillRect(0,0,sheet.width,sheet.height);
      c.font="16px sans-serif";
      for(let i=0;i<rows.length;i++){
        const a=rows[i],x=i%cols*w,y=Math.floor(i/cols)*(h+label);
        const img=new Image();img.src=a.image;await img.decode();c.drawImage(img,x,y,w,h);
        c.fillStyle="#ebdfc5";c.fillText(a.label,x+8,y+h+19,w-16);
      }
      return sheet.toDataURL("image/webp",.90);
    },rows);
    await writeFile(join(out,`floor-${floor}-${kind}.webp`),Buffer.from(image.split(",")[1],"base64"));
  }
  async function saveMetrics(complete){
    const metrics=captured.map(({image,...data})=>data);
    const usedJSHeapBytes=await page.evaluate(()=>window.heap());
    const report=circuits?"circuit-metrics.json":architecture?"architecture-metrics.json":lightsOnly?"light-metrics.json":stateOnly?"state-metrics.json":workOnly?"work-metrics.json":relayOnly?"relay-metrics.json":interior?"interior-metrics.json":"metrics.json";
    await writeFile(join(out,floorOnly?`floor-${floorOnly}-metrics.json`:report),JSON.stringify({usedJSHeapBytes,environment:`Chromium headless SwiftShader, ${width}×${height}`,note:"CPU submission time is not FPS; usedJSHeapBytes is a browser-only estimate, not process RAM or mobile memory. Camera placement is a visual inspection fixture, not a complete playthrough.",complete,errors,frames:metrics},null,2));
  }
  for(let i=0;i<visits.length;i++){
    const at=visits[i];
    const result=await page.evaluate(at=>window.renderVisit(at),at);
    const {image,...stats}=result;
    captured.push({...at,...stats,image});
    console.log(at.label,stats.draw,stats.tri,Math.round(stats.submitMs)+" ms submit");
    if(circuits||architecture||["front-relay","202-bath","312","312-bath","CCTV","ห้องช่าง","พื้นที่ไฟไหม้","parking","roof-tanks","roof-plant","lobby"].includes(at.key)){
      const data=Buffer.from(image.split(",")[1],"base64");
      await writeFile(join(out,(interior?"interior-":"detail-")+at.key+".webp"),data);
    }
    const next=visits[i+1];
    if(!next||next.kind!==at.kind||next.floor!==at.floor){
      await saveSheet(at.floor,at.kind);
      await saveMetrics(false);
    }
  }
  await saveMetrics(true);
  const metrics=captured.map(({image,...data})=>data);
  console.log("Captured",metrics.length,"frames; rooms",metrics.filter(a=>a.kind==="room").length,"bathrooms",metrics.filter(a=>a.kind==="bath").length,"errors",errors.length);
  if(errors.length)throw Error(errors.join("\n"));
  if(circuits){
    const light=Object.fromEntries(metrics.map(m=>[m.key,m.luma]));
    if("backup-high" in light)assert(light["backup-mains"]>light["backup-high"]&&light["backup-high"]>light["backup-dip"]&&light["backup-dip"]>0);
    if("west-on" in light){
      assert(Math.abs(light["west-off"]-light["west-east-only"])<1,"the opposite breaker lit the west wing");
      assert(light["west-on"]>light["west-dip"]&&light["west-dip"]>light["west-off"]);
      assert(Math.abs(light["west-on"]-light["west-return"])<1,"the west fixture failed to recover");
      assert(Math.abs(light["west-reduced"]-light["west-reduced-later"])<1,"reduced effects still flicker");
      assert(light["east-torch"]>light["east-broken"],"the torch did not light the gap");
    }
    if("burnt-on" in light)assert(light["burnt-on"]>light["burnt-dip"]&&light["burnt-dip"]>light["burnt-lockdown"]);
  }
}finally{await browser?.close();}
