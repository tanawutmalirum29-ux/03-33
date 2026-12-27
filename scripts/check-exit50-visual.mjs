// Chromium production-renderer fixture: exact saved exit progress snapshots.
// This verifies rendering/choreography only; host input and authority are
// tested separately. No game progression is forced into the production UI.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const folder=await fs.mkdtemp(path.join(os.tmpdir(),"exit50-visual-"));
const output=process.env.SCREENSHOT_DIR;
try{
 await fs.cp("public",folder,{recursive:true});
 if(output)await fs.mkdir(output,{recursive:true});
 const source=await fs.readFile("src/main.js","utf8");
 await build({stdin:{contents:source+`
import {sites as qaSites} from './dorm-plan.js';
import {hospitalPlans as qaHosp,F1 as qaF1,B as qaB,ROOF as qaRoof,pad as qaPad} from './hospital-plan.js';
import {exitActorPresentation as qaPose,exitChoreography as qaGate} from './exit-motion.js';
const qaRoutes=[["front",false,qaSites["ประตูหน้า"]],["rear",false,qaSites["รั้วหลัง"]],["fire",false,qaSites["หนีไฟ"]],
[0,true,{...qaHosp[qaF1].props.find(p=>p.kind==="exitControl"&&p.route===0),floor:qaF1}],[1,true,{...qaHosp[qaF1].props.find(p=>p.kind==="exitControl"&&p.route===1),floor:qaF1}],
[2,true,{...qaHosp[qaB].props.find(p=>p.kind==="exitControl"&&p.route===2),floor:qaB}],[3,true,qaPad]];
let qaWorld,qaIndex=-1;
window.__exitVisual=(index,elapsed,active=true,perspective=3)=>{
 const [id,hospital,site]=qaRoutes[index];
 if(qaIndex!==index){
   resetRound();setChoice("quality","low");resize();
   qaWorld=newGame([0],hospital?{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.4}:{dormV2:true,investigation:true,ghostSlot:1,spawnRandom:()=>.4});
   begin(qaWorld,0);finishFilm();paused=true;qaIndex=index;
 }
 const p=qaWorld.players[0],stand=site.stand||{x:site.x+(id===1?.70:0),z:site.z-(id===1?0:.70)};
 const yaw=Math.atan2(stand.x-site.x,stand.z-site.z);
 Object.assign(p,{x:stand.x,z:stand.z,floor:site.floor,yaw,pitch:-.08,motion:0});
 Object.assign(view,{perspective,yaw,pitch:-.08,light:true});
 qaWorld.exitOpenings={};
 qaWorld.exitOpenings[id]={elapsed,owner:active?0:null,open:elapsed>=50,point:{...stand,floor:site.floor}};
 if(qaWorld.hospital)qaWorld.hospital.exitOpenings=qaWorld.exitOpenings;
 else if(qaWorld.dorm){qaWorld.dorm.done=["report"];qaWorld.dorm.power=63;}
 if(active&&elapsed<50)p.exitPose={id,elapsed,total:50,point:{...stand,floor:site.floor}};
 else delete p.exitPose;
 scene.render(100000,qaWorld,0,view,null);
 const canvas=document.getElementById("world"),copy=document.createElement("canvas");
 copy.width=canvas.width;copy.height=canvas.height;copy.getContext("2d").drawImage(canvas,0,0);
 return {route:id,pose:qaPose(qaWorld,p)?.type??null,leaf:qaGate(qaWorld,id).leaf,canvas:copy.toDataURL("image/webp",.73)};
};
`,resolveDir:path.resolve("src")},bundle:true,format:"iife",outfile:path.join(folder,"game.js")});
 const pkg=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:null;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||(pkg?await pkg.executablePath():"/usr/bin/chromium"),args:pkg?pkg.args:["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"],headless:true});
 console.log("Chromium launched");
 try{
 const page=await browser.newPage({viewport:{width:780,height:440}});page.setDefaultTimeout(30000);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.join(folder,"index.html")).href);console.log("Production bundle loaded");await page.waitForFunction(()=>typeof window.__exitVisual==="function");
 if(await page.locator("#entry").isVisible())await page.locator("#enter").click();console.log("Entered app");
 await page.waitForFunction(()=>document.querySelector("#loading").hidden);console.log("Main menu ready");
 const result=[];
 const routes=process.env.EXIT_VISUAL_ROUTES?process.env.EXIT_VISUAL_ROUTES.split(",").map(Number):[0,1,2,3,4,5,6];
 for(const i of routes){
   const active=await page.evaluate(i=>window.__exitVisual(i,28,true,3),i);
   const paused=await page.evaluate(i=>window.__exitVisual(i,28,false,3),i);
   const opened=await page.evaluate(i=>window.__exitVisual(i,50,false,3),i);
   const first=await page.evaluate(i=>window.__exitVisual(i,40,true,1),i);
   assert.equal(active.pose,"exit-opening");assert.equal(paused.pose,null);assert.equal(active.leaf,paused.leaf);assert.equal(opened.leaf,1);assert.equal(first.pose,"exit-opening");
   if(output)for(const [label,row] of [["active",active],["paused",paused],["open",opened],["first-person",first]])await fs.writeFile(path.join(output,i+"-"+label+".webp"),Buffer.from(row.canvas.split(",")[1],"base64"));
   result.push({route:i,active:active.leaf,paused:paused.leaf,opened:opened.leaf,firstPerson:first.pose});console.log("Route "+i+" rendered");
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify(result));console.log("PASS "+routes.length+" route production render fixtures, "+(routes.length*4)+" WebGL renders, no page errors");
 }finally{await browser.close();}
}finally{await fs.rm(folder,{force:true,recursive:true});}
