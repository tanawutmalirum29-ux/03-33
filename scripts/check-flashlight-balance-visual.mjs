// Real local scene and real torch button, not a physical-device FPS test.
import {build} from "esbuild";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const out=process.argv[2];assert(out);await fs.mkdir(out,{recursive:true});
const temp=await fs.mkdtemp(path.join(os.tmpdir(),"flashlight-render-"));
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const bin=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const source=`
import {createScene} from "./src/scene.js";
import {newGame} from "./src/game.js";
import {activeLight} from "./src/inventory.js";
import {syncTorchButton} from "./src/belt.js";
const canvas=document.querySelector('canvas'),scene=createScene(canvas),button=document.querySelector('#torch');
let games={};
window.capture=(map,mode)=>{
 let game=games[map]??=newGame([0,1,2],{map,dormV2:map==="dorm",ghostSlot:2,questEnabled:true,spawnRandom:()=>.5});
 const p=game.players[0];
 if(map==="hospital")Object.assign(p,{x:0,z:1.75,floor:11,yaw:0,light:false,pitch:0,camera:null});
 else Object.assign(p,{x:8,z:-10,floor:3,yaw:0,light:false,pitch:0,camera:null});
 game.players[1].floor=map==="hospital"?12:2;
 const item=activeLight(p);item.battery=mode==="emergency"?0:140;p.lightStunsLeft=2;p.light=mode!=="off";
 const view={yaw:0,pitch:-.22,perspective:1,light:p.light,exposure:1.1,reduceHaunt:true,speakers:[]};
 syncTorchButton(button,p,p.light);
 scene.resize(true,"low");scene.render(1000,game,0,view);scene.render(1000,game,0,view);
 return {image:canvas.toDataURL('image/png').split(',')[1],state:button.dataset.state,disabled:button.disabled,charge:button.querySelector('#torchCharge').textContent,quota:button.querySelector('#torchStuns').textContent};
};`;
try{
 await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:"iife",outfile:path.join(temp,"app.js")});
 const html=await fs.readFile("public/index.html","utf8"),torch=html.match(/<button id="torch"[\s\S]*?<\/button>/)[0].replace(" hidden> ","> ").replace(" hidden>",">");
 await fs.copyFile("public/style.css",path.join(temp,"style.css"));
 await fs.writeFile(path.join(temp,"index.html"),'<meta charset="utf-8"><link rel="stylesheet" href="style.css"><style>html,body{margin:0;width:100%;height:100%}canvas{width:100vw;height:100vh;display:block}#hud{--action-size:72px}#actionGrid #torch{width:72px;height:72px;display:block}</style><canvas></canvas><div id="dot"></div><div id="hud"><div id="actionGrid">'+torch+'</div></div><script src="app.js"></script>');
 const browser=await chromium.launch({headless:true,executablePath:bin?await bin.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:bin?bin.args:["--no-sandbox","--enable-unsafe-swiftshader"]});
 try{
  const page=await browser.newPage({viewport:{width:900,height:506},deviceScaleFactor:1});const errors=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error"&&/shader|WebGL|THREE/i.test(m.text()))errors.push(m.text());});
  await page.goto(pathToFileURL(path.join(temp,"index.html")).href,{waitUntil:"domcontentloaded",timeout:120000});
  await page.waitForFunction(()=>typeof window.capture==="function",null,{timeout:120000});
  for(const map of ["dorm","hospital"])for(const mode of ["off","normal","emergency"]){
    const result=await page.evaluate(([m,s])=>window.capture(m,s),[map,mode]);
    assert(result.image.length>1000);assert.equal(result.disabled,false);
    assert.equal(result.state,mode==="normal"?"on":mode==="off"?"off":"emergency-on");
    assert.equal(result.charge,mode==="emergency"?"0%":"78%");
    assert.equal(result.quota,mode==="emergency"?"ฉุกเฉิน 3 ม.":"หยุด 2/4");
    await fs.writeFile(path.join(out,map+"-"+mode+".png"),Buffer.from(result.image,"base64"));
    console.log(map,mode,result.state,result.charge,result.quota);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}finally{await fs.rm(temp,{recursive:true,force:true});}
