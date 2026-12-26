// Reproducible visual survey through the game's actual createScene() renderer.
// Camera placement is only for render inspection, never a gameplay balance test.
// Prerequisites: npm ci; playwright available to Node; CHROME=/path/to/chromium
import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const {chromium}=createRequire(import.meta.url)("playwright");
const out=resolve(process.argv[2]||"docs/qa/dorm-v2-render");
const temp=await mkdtemp(join(tmpdir(),"dorm-visual-"));
await mkdir(out,{recursive:true});
const interior=process.env.DORM_INTERIORS==="1";
const relayOnly=process.env.DORM_RELAY==="1";
const workOnly=process.env.DORM_WORK==="1";
const entry=`
const interior=${JSON.stringify(interior)};
const relayOnly=${JSON.stringify(relayOnly)};
const workOnly=${JSON.stringify(workOnly)};
import {createScene} from "./src/scene.js";
import {newGame} from "./src/game.js";
import {rooms,plans,sites,levels} from "./src/dorm-plan.js";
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
  if(clear(floor,x,z))return {x,z,floor};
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
  if(interior){
    const bedProp=plans[floor].props.find(p=>p.room===id&&["bed","burnt","covered","bunk"].includes(p.kind));
    lens=sample(floor,door.x+side*2.8,z+.38,inside);
    aim={x:x+side*w*.23,z:bedProp?z+(bedProp.z-z)*.55:z-.22};
  }else{
    lens=sample(floor,door.x+side*.48,door.z,inside);
    aim={x:x+side*w*.26,z:z-.5};
  }
 }else if(sites[id]?.stand){
  const t=sites[id],stand=t.stand;
  lens=sample(floor,stand.x+t.dx*.70,stand.z+t.dz*.70,inside);
  aim={x:t.x,z:t.z};
 }else{
  lens=sample(floor,x,z,inside);aim={x:x+(x>0?-1:1)*1.7,z:z-d*.25};
 }
 if(!interior||bed)visits.push({key:String(id),label:String(id)+" • "+room.name,floor,kind:interior?"interior":"room",lens,aim});
 if(room.bathroom&&(!interior||[202,312].includes(id))){
  const q=room.bathroom,stand=interior?q.stand:q.entry;
  const bathLens=sample(floor,stand.x,stand.z,inside);
  visits.push({key:id+"-bath",label:String(id)+" ห้องน้ำ",floor,kind:interior?"bath-interior":"bath",lens:bathLens,aim:{x:interior?q.x-Math.sign(room.x)*.66:q.x,z:q.z}});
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
 for(const [id,site] of [["breaker","ไฟฟ้า"],["frontKey","แผงฉุกเฉินนอกหอ"],["roofRelay","ห้องเครื่อง"],["tape",312],["report","ล็อบบี้"],["footage","CCTV"]]){
  const at=sites[site],lens=sample(at.floor,at.stand.x+at.dx*.42,at.stand.z+at.dz*.42);
  for(const [phase,time] of [["off",110000],["on-a",110000],["on-b",110380]]){
   visits.push({key:id+"-"+phase,label:id+" "+phase,floor:at.floor,kind:"work",lens,aim:{x:at.x,z:at.z},work:phase==="off"?null:id,time});
  }
 }
}
window.visits=visits;
window.heap=()=>Number.isFinite(performance.memory?.usedJSHeapSize)?performance.memory.usedJSHeapSize:null;
window.renderVisit=at=>{
 Object.assign(p,at.lens,{yaw:0,pitch:0,light:true});
 const yaw=Math.atan2(p.x-at.aim.x,p.z-at.aim.z);
 const pitch=at.kind.startsWith("bath")?-.23:at.kind==="work"?-.18:interior?-.10:-.07;
 if(at.work)p.work={id:at.work};else delete p.work;
 draw=tri=0;
 const t=performance.now();
 const rendered=world.render(at.time??110000,game,0,{exposure:1.38,light:true,bob:0,yaw,pitch,reduceHaunt:true,suppressHaunt:true,perspective:1});
 const renderMs=performance.now()-t;
 if(!rendered)throw Error("Renderer did not render canvas");
 return {image:canvas.toDataURL("image/webp",.87),draw,tri,submitMs:renderMs,width:canvas.width,height:canvas.height};
};
`;
let browser;
try{
  await build({stdin:{contents:entry,resolveDir:process.cwd(),sourcefile:"dorm-visual-qa.js"},bundle:true,format:"iife",outfile:join(temp,"qa.js")});
  await writeFile(join(temp,"index.html"),'<html><style>*{box-sizing:border-box}body{margin:0;background:#111}canvas{width:100vw;height:100vh;display:block}</style><canvas id="world"></canvas><script src="./qa.js"></script></html>');
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||"/usr/bin/chromium",args:["--no-sandbox","--no-zygote","--in-process-gpu","--ignore-gpu-blocklist","--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const width=Number(process.env.DORM_WIDTH||384),height=Number(process.env.DORM_HEIGHT||216);
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];
  page.on("pageerror",e=>{errors.push(String(e));console.error(e);});
  page.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.error(m.text());}});
  await page.goto(pathToFileURL(join(temp,"index.html")).href,{waitUntil:"domcontentloaded",timeout:120000});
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
    await writeFile(join(out,workOnly?"work-metrics.json":relayOnly?"relay-metrics.json":interior?"interior-metrics.json":"metrics.json"),JSON.stringify({usedJSHeapBytes,environment:`Chromium headless SwiftShader, ${width}×${height}`,note:"CPU submission time is not FPS; usedJSHeapBytes is a browser-only estimate, not process RAM or mobile memory. Camera placement is a visual inspection fixture, not a complete playthrough.",complete,errors,frames:metrics},null,2));
  }
  for(let i=0;i<visits.length;i++){
    const at=visits[i];
    const result=await page.evaluate(at=>window.renderVisit(at),at);
    const {image,...stats}=result;
    captured.push({...at,...stats,image});
    console.log(at.label,stats.draw,stats.tri,Math.round(stats.submitMs)+" ms submit");
    if(["front-relay","202-bath","312","312-bath","CCTV","ห้องช่าง","พื้นที่ไฟไหม้","parking","roof-tanks","roof-plant","lobby"].includes(at.key)){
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
}finally{await browser?.close();await rm(temp,{recursive:true,force:true});}
