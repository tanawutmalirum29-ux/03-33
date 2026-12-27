// Focused actual renderer fixture. Software Chromium is not an iPad FPS test.
import {build} from "esbuild";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const out=process.argv[2];if(!out)throw Error("Specify output directory");await fs.mkdir(out,{recursive:true});
const temp=await fs.mkdtemp(path.join(os.tmpdir(),"osman-render-"));
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const bin=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const source=`
import {createScene} from "./src/scene.js";
import {newGame,step} from "./src/game.js";
import {cameraControl,cameraPortal,osmanState,resetOsmanCooldown,crossOsmanPortal,hitOsmanEcho,protectOsmanEcho,osmanReturnSkill} from "./src/osman-world.js";
const scene=createScene(document.querySelector('canvas'));
const game=newGame([0,1,2],{map:"hospital",ghostSlot:0,ghostType:"osman",osmanPreview:true,careers:{1:"runner",2:"medic"},spawnRandom:()=>.5});
const c=game.photoCameras.find(c=>c.floor===11&&c.x===-7),g=game.ghost,p=game.players[1],q=game.players[2];
Object.assign(g,cameraControl(c),{active:true,wakeRemaining:0,skillLock:0,type:"osman",yaw:c.yaw});resetOsmanCooldown(game,g);
Object.assign(q,{floor:c.floor,x:c.x+1.2,z:c.z-2.8,yaw:0});
Object.assign(p,{floor:11,x:0,z:1.75,yaw:0});
const input=(v={})=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,...v});
for(let i=0;i<60;i++)step(game,{0:input({yaw:c.yaw-Math.PI,skill:i===0}),1:input(),2:input()},.025);
if(!osmanState(game).world)throw Error("No shutter world");
const portal=cameraPortal(c);
const cross=actor=>{const before={...actor,x:portal.x,z:portal.z-.2,floor:c.floor};Object.assign(actor,{x:portal.x,z:portal.z+.2,floor:c.floor});if(!crossOsmanPortal(game,actor,before,{valid:()=>true}))throw Error("Cross failed");};
const view={yaw:0,pitch:-.08,perspective:1,light:true,exposure:1.3,reduceHaunt:true,speakers:[]};
window.capture=mode=>{
 if(mode==="photo"){cross(p);cross(g);Object.assign(p,{x:c.x,z:c.z+3.5});Object.assign(g,{x:c.x-1.1,z:c.z+.55,floor:c.floor,yaw:0});Object.assign(q,{x:c.x+7,z:c.z+4});}
 if(mode==="downed"){
   const entry=osmanState(game).world.echoes.get("1");
   Object.assign(g,{x:entry.pose.x,z:entry.pose.z-1.2,floor:entry.pose.floor,yaw:0});
   Object.assign(p,{x:entry.pose.x,z:entry.pose.z+1.3,floor:entry.pose.floor});
   if(!hitOsmanEcho(game,g,entry.id)||!hitOsmanEcho(game,g,entry.id)||!entry.downed||p.lives!==2)throw Error("Deferred photo down failed");
 }
 if(mode==="revived"){
   if(!protectOsmanEcho(game,"1",3,true)||p.lives!==2)throw Error("Photo revival failed");
 }
 if(mode==="returned"){
   const before={x:g.x,z:g.z,floor:g.floor};if(!osmanReturnSkill(game,g)||g.worldId!==0||Math.hypot(g.x-before.x,g.z-before.z)>.001)throw Error("Return position changed");
 }

 scene.resize(true,"low");
 scene.render(1000+(mode==="real"?0:100),game,1,view);
 scene.render(1030+(mode==="real"?0:100),game,1,view);
 return document.querySelector("canvas").toDataURL("image/png").split(",")[1];
};`;
try{
 await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:"iife",outfile:path.join(temp,"app.js")});
 await fs.writeFile(path.join(temp,"index.html"),'<meta charset="utf-8"><style>html,body{margin:0;width:100%;height:100%}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas><div id="dot"></div><script src="app.js"></script>');
 const browser=await chromium.launch({headless:true,executablePath:bin?await bin.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:bin?bin.args:["--no-sandbox","--enable-unsafe-swiftshader"]});
 try{
  const page=await browser.newPage({viewport:{width:900,height:506},deviceScaleFactor:1});const errors=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error"&&/shader|WebGL|THREE/i.test(m.text()))errors.push(m.text());});
  await page.goto(pathToFileURL(path.join(temp,"index.html")).href,{waitUntil:"domcontentloaded",timeout:120000});
  await page.waitForFunction(()=>typeof window.capture==="function",null,{timeout:120000});
  for(const mode of ["real","photo","downed","revived","returned"]){const img=await page.evaluate(mode=>window.capture(mode),mode);assert(img.length>1000);await fs.writeFile(path.join(out,mode+".png"),Buffer.from(img,"base64"));}
  assert.deepEqual(errors,[]);console.log("Actual hospital scene rendered two dimensions, downed/revived echo and Osman return without WebGL errors.");
 }finally{await browser.close();}
}finally{await fs.rm(temp,{recursive:true,force:true});}
