// Real browser renderer resource regression, no gameplay state claims.
// node scripts/check-hospital-material-release.mjs [checkout]
// PLAYWRIGHT_MODULE/CHROMIUM_MODULE/CHROMIUM_EXECUTABLE optional like
// check-hospital-render-perf.mjs. Requires software or hardware WebGL.
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const root=path.resolve(process.argv[2]||".");
const out=await fs.mkdtemp(path.join(os.tmpdir(),"hospital-material-release-"));
const {build}=await import(pathToFileURL(path.join(root,"node_modules/esbuild/lib/main.js")));
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(path.resolve(process.env.PLAYWRIGHT_MODULE)):"playwright");
const binary=process.env.CHROMIUM_MODULE?(await import(pathToFileURL(path.resolve(process.env.CHROMIUM_MODULE)))).default:null;
const options=binary?{executablePath:await binary.executablePath(),args:binary.args}:process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{};
const source=`
import {createScene} from ${JSON.stringify(root+"/src/scene.js")};
import {newGame} from ${JSON.stringify(root+"/src/game.js")};
import {B,F1,hospitalClear} from ${JSON.stringify(root+"/src/hospital-plan.js")};
const scene=createScene(document.querySelector("canvas"));
const view={yaw:Math.PI,pitch:-.12,perspective:1,light:false,exposure:1.05,reduceHaunt:true,speakers:[],spectateZoom:2.5};
let clock=0;
window.sample=(round)=>{
 const type=round%2?"doll":"blackout";
 const g=newGame([0,1,2,3,4,5,6,7,8,9],{map:"hospital",questEnabled:true,ghostSlot:8,ghostType:"warden",secondGhost:{slot:9,type},spawnRandom:()=>.5});
 // Only a renderer fixture: deliberately place actors, not a gameplay simulation.
 for(const p of Object.values(g.players)){p.floor=B;p.active=false;}
 g.installed=2;g.hospital.lights={"F1-009":true};
 const stand=(p,x,z)=>{if(!hospitalClear(x,z,F1,g)){let found=false;for(let i=-1;i<=1&&!found;i+=.25)for(let j=-1;j<=1&&!found;j+=.25)if(hospitalClear(x+i,z+j,F1,g)){x+=i;z+=j;found=true;}if(!found)throw Error("No clear fixture");}Object.assign(p,{x,z,floor:F1,yaw:0,pitch:0,motion:.72,running:false,active:true,delay:0,wakeRemaining:0,light:false,hidden:0,eliminated:false,downed:0,camera:null,transit:null});};
 stand(g.ghost,-3.5,1.3);stand(g.partner,-2,4);
 scene.resize(true,"low");
 for(let i=0;i<3;i++){clock+=33;scene.render(clock,g,8,view);scene.qaFinish();}
 return {round,type,...scene.qaInfo()};
};
window.ready=true;
`;
let server,browser;
try{
 const seam="return { resize, render, lobbyPortraits };";
 await build({stdin:{contents:source,resolveDir:out,loader:"js"},bundle:true,format:"iife",outfile:path.join(out,"main.js"),plugins:[{name:"read-only-qa-renderer-references",setup(b){b.onLoad({filter:/\/src\/scene\.js$/},async args=>{const s=await fs.readFile(args.path,"utf8");assert(s.includes(seam));return {contents:s.replace(seam,"return { resize, render, lobbyPortraits, qaFinish:()=>renderer.getContext().finish(), qaInfo:()=>({renders:{...renderer.info.render},memory:{...renderer.info.memory},programs:renderer.info.programs.length,programRefs:renderer.info.programs.reduce((n,p)=>n+p.usedTimes,0)}) };"),loader:"js"};});}}]});
 await fs.writeFile(path.join(out,"index.html"),'<!doctype html><meta charset="utf-8"><style>html,body,canvas{width:100%;height:100%;margin:0;display:block}</style><canvas></canvas><script src="main.js"></script>');
 server=http.createServer(async(req,res)=>{try{const file=req.url==="/main.js"?"main.js":"index.html";res.setHeader("content-type",file.endsWith(".js")?"application/javascript":"text/html");res.end(await fs.readFile(path.join(out,file)));}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));browser=await chromium.launch({...options,headless:true});
 const page=await browser.newPage({viewport:{width:760,height:428},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
 await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"load"});await page.waitForFunction(()=>window.ready);
 const rows=[];
 for(let round=1;round<=18;round++){const sample=await page.evaluate(n=>window.sample(n),round);rows.push(sample);console.log(JSON.stringify(sample));}
 assert.deepEqual(errors,[]);
 assert(rows[1].renders.calls!==rows[0].renders.calls,"fixture must render different partner rigs");
 for(const type of ["doll","blackout"]){
  const same=rows.filter(x=>x.type===type).slice(1);
  assert(same.length>=8);
  const first=same[0];
  for(const row of same){assert.equal(row.programRefs,first.programRefs,`shader reference leaked on ${type} round ${row.round}`);assert.equal(row.renders.calls,first.renders.calls);assert.equal(row.renders.triangles,first.renders.triangles);assert.deepEqual(row.memory,first.memory);}
 }
 console.log(JSON.stringify({passed:true,rounds:rows.length,errors}));
}finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));await fs.rm(out,{recursive:true,force:true});}
