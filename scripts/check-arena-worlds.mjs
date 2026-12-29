// Exercise the real renderer when the watched hunter has no network slot.
// Run with the same optional Chromium settings as check-round-setup-smoke.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {mkdir,writeFile} from "node:fs/promises";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const chromium=pw.chromium??pw.default.chromium;
const out=process.argv[2],testMap=process.env.QA_ARENA_MAP||"arena";
assert(["arena","dorm","hospital"].includes(testMap));
if(out)await mkdir(out,{recursive:true});
const source=`
import {createScene} from "./src/scene.js";
import {BotArena} from "./src/bot-arena.js";
import {audioSnapshot} from "./src/audio.js";
const canvas=document.querySelector("canvas"),scene=createScene(canvas);
let s=1415;
Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
const a=new BotArena({map:${JSON.stringify(testMap)},mapScope:"full",survivorCount:8,hunterCount:2,hunters:[
 {role:"shadow",perk:"silent"},{role:"osman",perk:"silent"}]});
const game=a.game;
scene.resize(true,"low");
a.select(9);
for(let i=0;i<${testMap==="arena"?1200:3000}&&!game.partner.worldId;i++)a.advance(.025);
if(!game.partner.worldId)throw Error("Osman did not enter the photograph");
if(a.index!==9||a.waiting)throw Error("Camera failed to follow Osman into the photo");
const copy=document.createElement("canvas");copy.width=100;copy.height=60;
const ctx=copy.getContext("2d",{willReadFrequently:true});
window.observe=(slot)=>{
 if(slot===-1){
   for(const t of a.tracks)t.actor.worldId=game.partner.worldId;
 }else{
   a.select(slot);
   a.advance(.125);
 }
 if(slot===9&&a.index!==9)throw Error("Osman photo focus unavailable");
 return a.withView((world,p,id)=>{
  if(!a.waiting)audioSnapshot(world,p,{ghost:!!p.type});
  const camera={...a.camera,exposure:1.4,suppressHaunt:true,reduceHaunt:true,speakers:[]};
  scene.render(game.team.time*1000,world,id,camera,null);
  ctx.drawImage(canvas,0,0,100,60);
  const pixels=ctx.getImageData(0,0,100,60).data;
  let min=255,max=0;
  for(let i=0;i<pixels.length;i+=4){const v=(pixels[i]+pixels[i+1]+pixels[i+2])/3;min=Math.min(min,v);max=Math.max(max,v);}
  return {x:p.x,z:p.z,t:game.team.time,inside:world.osman.inside,echoes:world.osman.echoes?.length,
    role:p.job??p.type??"tripod",technique:a.technique,activity:{work:!!p.work,quest:!!p.questPose,heal:!!p.firstAidPose,rescue:p.rescuing!=null,exit:!!p.exitPose,transit:!!p.transit,hidden:!!p.hidden,down:!!p.downed},contrast:max-min,image:canvas.toDataURL().split(",")[1]};
 });
};
`;
const bundle=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:"iife",write:false});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox","--enable-unsafe-swiftshader"]});
try{
 const page=await browser.newPage({viewport:{width:640,height:360}}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.on("console",m=>{if(m.type()==="error"&&/shader|WebGL|THREE/i.test(m.text()))errors.push(m.text());});
 await page.setContent('<style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>');
 await page.addScriptTag({content:bundle.outputFiles[0].text});
 let last=0,real;
 for(const [i,slot] of [9,6,8,9,6,-1].entries()){
   const {image,...frame}=await page.evaluate(n=>window.observe(n),slot);
   console.log(slot,frame);
   if(out)await writeFile(out+"/"+i+"-"+frame.role+".png",Buffer.from(image,"base64"));
   assert.equal(frame.inside,slot===9);
   if(slot===9){assert.equal(frame.role,"osman");assert(frame.echoes>0);assert.match(frame.technique,/โลกภาพถ่าย/);}
   else{assert.equal(frame.echoes,undefined);assert.notEqual(frame.role,"osman");}
   assert(Number.isFinite(frame.x)&&frame.contrast>12&&(slot===-1?frame.t===last:frame.t>last));
   last=frame.t;
   if(slot===6){
     if(real)assert(Math.hypot(real.x-frame.x,real.z-frame.z)>.05 || Object.values(frame.activity).some(Boolean), "stationary selected bot must be in a real interaction or state");
     real=frame;
   }
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
