import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs/promises";
import {build} from "esbuild";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
// Isolated WebGL exercise of production geometry, materials and view
// restrictions. Synthetic stations/wall for repeatable pixel assertions;
// this is deliberately not a full browser gameplay or network claim.
const bundle=await build({stdin:{contents:`
import * as T from "three";
import {createTaskLinkVisual} from "./task-link-visual.js";
import {newGame} from "./game.js";
const game=newGame([0,1,8,9],{map:"hospital",ghostSlot:8,ghostType:"warden",secondGhost:{slot:9,type:"doll"},rescuePilot:true});
const scene=new T.Scene();scene.background=new T.Color(0x17212a);
const camera=new T.PerspectiveCamera(55,16/9,.02,50);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(800,450);document.body.append(renderer.domElement);
const solid=(x,y,z,w,h,d,color)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.85}));m.position.set(x,y,z);scene.add(m);return m;};
scene.add(new T.HemisphereLight(0xcbdbe8,0x373d44,2.35));
solid(0,-.06,0,14,.12,12,0x3a4547);
solid(0,1.6,-4,14,3.2,.22,0x506066);
const a={id:"a",x:-3,z:0,floor:11},b={id:"b",x:3,z:0,floor:11};
for(const q of [a,b]){solid(q.x,.45,q.z,1,.90,.65,0x303f49);solid(q.x,.91,q.z,.72,.12,.48,0x5f7378);solid(q.x,.985,q.z+.07,.44,.05,.28,0x374656);}
const wall=solid(0,1.6,1.8,2.5,3.2,.22,0x6d7476);wall.visible=false;
const fx=createTaskLinkVisual(scene),v={role:"human",links:[{owner:0,id:1,source:a,target:b,applied:0}]};
const active={...v,links:[{...v.links[0],applied:1}]};
const hunter={role:"hunter",endpoints:[a]};
const self={x:-3,z:-.1,floor:11},ally={x:3,z:-.1,floor:11};
const fxState=()=>({cable:scene.getObjectByName("taskLinkCables").geometry.drawRange.count,sparks:scene.getObjectByName("taskLinkSparks").geometry.drawRange.count});
window.renderState=(which)=>{
 wall.visible=which==="occluded";
 if(which==="teammate")camera.position.set(3,2.4,5.8);else camera.position.set(-3,2.8,6.9);
 camera.lookAt(0,1.1,0);camera.updateMatrixWorld();
 const role=which==="hunter";
 const viewer=which==="teammate"?ally:self;
 if(which==="pulse"){fx.update(game,viewer,camera,active,{time:1.4});fx.update(game,viewer,camera,active,{time:1.7});}
 else if(role)fx.update(game,self,camera,hunter,{time:2,hunter:true});
 else fx.update(game,viewer,camera,v,{time:1});
 renderer.render(scene,camera);
 const gl=renderer.getContext(),rgba=new Uint8Array(800*450*4);
 gl.readPixels(0,0,800,450,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
 let cyan=0;for(let i=0;i<rgba.length;i+=4)if(rgba[i+2]>155&&rgba[i+1]>99&&rgba[i+2]>rgba[i]+35&&rgba[i+1]>rgba[i]+20)cyan++;
 return {...fxState(),cyan,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
};`,resolveDir:path.resolve("src")},bundle:true,write:false,format:"iife"});
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:[],headless:true,timeout:25000});
try{
 const page=await browser.newPage({viewport:{width:800,height:450}});const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
 await page.setContent("<body style='margin:0'></body>");await page.addScriptTag({content:bundle.outputFiles[0].text});
 const results={};await fs.mkdir("docs/qa/task-link-fx",{recursive:true});
 for(const state of ["engineer","teammate","pulse","occluded","hunter"]){
   results[state]=await page.evaluate(s=>window.renderState(s),state);console.log(state,results[state]);
   const data=await page.locator("canvas").evaluate(c=>c.toDataURL("image/webp",.84));
   await fs.writeFile("docs/qa/task-link-fx/"+state+".webp",Buffer.from(data.split(",")[1],"base64"));
 }
 assert.deepEqual(errors,[]);
 assert(results.engineer.cable>0&&results.engineer.cyan>30);
 assert(results.teammate.cable>0&&results.teammate.cyan>30);
 assert(results.occluded.cyan<results.engineer.cyan*.8,"depth-tested opaque wall occludes cable");
 assert.equal(results.hunter.cable,0);assert(results.hunter.sparks>0&&results.hunter.cyan>3);
 assert(results.hunter.cyan<results.engineer.cyan*.5,"hunter renders only local endpoint sparks");
 await fs.writeFile("docs/qa/task-link-fx/results.json",JSON.stringify(results,null,2)+"\n");
 console.log("PASS production Task Link WebGL shader, human perspectives, opaque-wall occlusion & hunter endpoint only");
}finally{await browser.close();}
