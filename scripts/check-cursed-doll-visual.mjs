import assert from "node:assert/strict";
import {build} from "esbuild";
import path from "node:path";
import fs from "node:fs/promises";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const bundle=await build({stdin:{contents:`
import * as T from 'three';
import {makeGhostModel,poseGhost} from './ghost-models.js';
import {createCursedDollProps} from './cursed-doll-visual.js';
const scene=new T.Scene();scene.background=new T.Color(0x292724);
const camera=new T.PerspectiveCamera(36,1,.025,30);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(540,540);document.body.append(renderer.domElement);
scene.add(new T.HemisphereLight(0xe1ded7,0x514538,1.7));
const sun=new T.DirectionalLight(0xffe2c1,2.4);sun.position.set(2,4,3);scene.add(sun);
const mats={plain:new T.MeshStandardMaterial({vertexColors:true,roughness:.92}),neon:new T.MeshBasicMaterial({vertexColors:true})};
const model=makeGhostModel(mats,'cursedDoll');scene.add(model);
const placed=createCursedDollProps(scene,mats);
let seen=new WeakSet();
function colours(){scene.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.tint||seen.has(o.geometry))return;
 seen.add(o.geometry);const tint=o.geometry.attributes.tint,colors=tint.clone(),c=new T.Color();
 for(let i=0;i<tint.count;i++){c.fromBufferAttribute(tint,i).convertSRGBToLinear();colors.setXYZ(i,c.r,c.g,c.b);}
 o.geometry.setAttribute('color',colors);
});}
window.renderAngle=(a,action)=>{
 const state={type:'cursedDoll',active:true,moving:0};
 if(action==='strike')state.attack={phase:'strike',remaining:.03};
 if(action==='wipe')state.attack={phase:'recovery',outcome:'hit',duration:2.8,remaining:1.65};
 model.visible=action!=='placed';
 placed.hide();
 if(action==='placed')placed.update([{id:'a',x:-.40,z:0,floor:3,yaw:.15},{id:'b',x:.40,z:0,floor:3,yaw:-.30},{id:'other',x:0,z:0,floor:2,yaw:0}],{floor:3});
 for(let i=0;i<20;i++)poseGhost(model,state,.025,i*.025);
 colours();const center=new T.Vector3(0,.57,0);
 camera.position.set(Math.sin(a)*2.2,.78,Math.cos(a)*2.2);camera.lookAt(center);
 if(action==='placed'){camera.position.set(.15,.90,2.5);camera.lookAt(center);}
 renderer.render(scene,camera);return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,visible:placed.group.visible?placed.group.children.filter(x=>x.visible).length:0};
};`,resolveDir:path.resolve("src")},bundle:true,write:false,format:"iife"});
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:[],headless:true,timeout:30000});
try{
 const p=await browser.newPage({viewport:{width:540,height:540}}),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.setContent("<body style='margin:0'></body>");await p.addScriptTag({content:bundle.outputFiles[0].text});
 await fs.mkdir("docs/qa/cursed-doll",{recursive:true});
 for(const [name,a,action] of [["front",0,"idle"],["side",Math.PI/2,"idle"],["back",Math.PI,"idle"],["strike",.40,"strike"],["wipe",.40,"wipe"],["stationary",0,"placed"]]){
  const info=await p.evaluate(([a,s])=>renderAngle(a,s),[a,action]);assert(info.triangles>0);
  if(action==="placed")assert.equal(info.visible,2);
  const data=await p.locator("canvas").evaluate(c=>c.toDataURL("image/webp",.84));await fs.writeFile("docs/qa/cursed-doll/"+name+".webp",Buffer.from(data.split(",")[1],"base64"));
  console.log(name,info);
 }
 assert.deepEqual(errors,[]);console.log("PASS cursed doll WebGL rig, attack, wipe and stationary props");
}finally{await browser.close();}
