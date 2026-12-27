// Actual scene renderer, not a device performance or full-escape playtest.
import {build} from "esbuild";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const out=process.argv[2];assert(out);await fs.mkdir(out,{recursive:true});
const temp=await fs.mkdtemp(path.join(os.tmpdir(),"hope-render-"));
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const bin=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const source=`
import {createScene} from "./src/scene.js";
import {newGame,step} from "./src/game.js";
import {completePrereqFixture} from "./test/hospital-case-fixture.js";
const canvas=document.querySelector('canvas'),scene=createScene(canvas);
let g=newGame([0,1,2],{map:"hospital",ghostSlot:2,ghostType:"warden",ghostPerk:"hopeExtinguished",questEnabled:true,spawnRandom:()=>.5});
const p=g.players[0],h=g.ghost;
Object.assign(p,{x:0,z:1.75,floor:11,yaw:0,light:false,pitch:0,camera:null});
Object.assign(h,{x:0,z:.20,floor:11,yaw:0,active:true,wakeRemaining:0,skillLock:0,stun:0});
const view={yaw:0,pitch:.04,perspective:1,light:false,exposure:1.1,reduceHaunt:true,speakers:[]};
window.capture=active=>{
 if(active){completePrereqFixture(g.hospital,["hospital:chapter:9:0"]);step(g,{2:{yaw:-Math.PI,pitch:0,forward:0,right:0,run:false}},.025);if(!h.hopeExtinguished)throw Error("phase failed");}
 scene.resize(true,"low");scene.render(1000,g,0,view);scene.render(1000,g,0,view);
 return canvas.toDataURL("image/png").split(",")[1];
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
  for(const active of [false,true]){const img=await page.evaluate(active=>window.capture(active),active);assert(img.length>1000);await fs.writeFile(path.join(out,(active?"active":"before")+".png"),Buffer.from(img,"base64"));}
  assert.deepEqual(errors,[]);console.log("Hospital renderer: Hope inactive/active both rendered.");
 }finally{await browser.close();}
}finally{await fs.rm(temp,{recursive:true,force:true});}
