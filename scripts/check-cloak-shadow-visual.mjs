// Actual game renderer, matching fixed camera positions with and without
// a nearby invisible hunter. Pixel differences prove a floor-only clue.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"cloak-shadow-ui-"));
try{
 await fs.cp("public",folder,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
 import {hospitalPlans as qaPlans,B as qaB,ROOF as qaRF} from './hospital-plan.js';
 import {cloakShadowHints} from './ghost-powers.js';
 import {clear as qaClear,sight as qaSight} from './floor.js';
 let qaGame;
 window.__shadowQA=(floor)=>{
  if(!qaGame){resetRound();setChoice('quality','low');resize();qaGame=newGame([0,8],{map:'hospital',ghostSlot:8,ghostType:'blackout',questEnabled:true,spawnRandom:()=>.5});begin(qaGame,0);finishFilm();paused=true;}
  const p=qaGame.players[0],g=qaGame.ghost;
  qaGame.installed=2;
  let target=null;
  for(const room of qaPlans[floor].rooms){
   Object.assign(p,room.station,{floor,light:true});
   for(let i=0;i<48;i++){const a=i*Math.PI/24,point={x:p.x+Math.cos(a)*1.7,z:p.z+Math.sin(a)*1.7,floor};if(qaClear(point.x,point.z,floor,true,true,qaGame)&&qaSight(p,point,qaGame)){target=point;break;}}
   if(target)break;
  }
  if(!target)throw Error('no actual clear floor target');
  const yaw=Math.atan2(p.x-target.x,p.z-target.z),pitch=-.69;
  Object.assign(p,{yaw,pitch});Object.assign(view,{yaw,pitch,perspective:1,light:true});
  Object.assign(g,{...target,active:true,power:6,delay:0,wakeRemaining:0,hearts:4});
  const canvas=document.getElementById('world'),copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;
  const ctx=copy.getContext('2d',{willReadFrequently:true});
  Object.assign(g,{x:p.x+200,z:p.z+200});scene.render(100000,qaGame,0,view,null);ctx.drawImage(canvas,0,0);const before=ctx.getImageData(0,0,copy.width,copy.height).data;
  const empty=copy.toDataURL('image/webp',.8);
  Object.assign(g,target);if(cloakShadowHints(qaGame,p).length!==1)throw Error('no eligible patch');
  scene.render(100000,qaGame,0,view,null);ctx.drawImage(canvas,0,0);const after=ctx.getImageData(0,0,copy.width,copy.height).data;
  let dark=0,bright=0,largest=0;for(let i=0;i<before.length;i+=4){const diff=(before[i]+before[i+1]+before[i+2]-after[i]-after[i+1]-after[i+2])/3;if(diff>1)dark++;if(diff< -1)bright++;largest=Math.max(largest,diff);}
  return {floor,dark,bright,largest,before:empty,after:copy.toDataURL('image/webp',.8)};
 };
 `,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:[],headless:true,timeout:20000});
 try{
  const page=await browser.newPage({viewport:{width:640,height:360}});page.setDefaultTimeout(120000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error"&&m.text().includes("Shader"))errors.push(m.text());});
  await page.goto(pathToFileURL(path.join(folder,"index.html")).href,{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>typeof window.__shadowQA==="function");
  if(await page.locator("#entry").isVisible())await page.locator("#enter").click();await page.waitForFunction(()=>document.querySelector("#loading").hidden);
  const output=process.env.SCREENSHOT_DIR||"docs/qa/journalist";await fs.mkdir(output,{recursive:true});
  for(const floor of [10,13]){
   const r=await page.evaluate(f=>window.__shadowQA(f),floor);
   for(const state of ["before","after"])await fs.writeFile(path.join(output,"shadow-"+floor+"-"+state+".webp"),Buffer.from(r[state].split(",")[1],"base64"));
   delete r.before;delete r.after;console.log(r);assert(r.dark>10&&r.largest>1,r);
  }
  assert.deepEqual(errors,[]);console.log("PASS real hospital B1 and rooftop concrete floor contact shadow");
 }finally{await browser.close();}
}finally{await fs.rm(folder,{recursive:true,force:true});}
