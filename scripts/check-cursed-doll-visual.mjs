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
import {dollEnamel} from './cursed-doll-surface.js';
const scene=new T.Scene();scene.background=new T.Color(0x77716f);
const camera=new T.PerspectiveCamera(36,1,.025,30);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(720,720);document.body.append(renderer.domElement);
scene.add(new T.HemisphereLight(0xfff7ea,0xb0a29d,1.8));
const sun=new T.DirectionalLight(0xffedd2,2.3);sun.position.set(-3,5,4);scene.add(sun);
const rim=new T.DirectionalLight(0xfff0dd,2.6);rim.position.set(3,3,-5);scene.add(rim);
const plane=new T.Mesh(new T.PlaneGeometry(25,25),new T.MeshStandardMaterial({color:0x807b78,roughness:1}));
plane.rotation.x=-Math.PI/2;plane.position.y=-.002;scene.add(plane);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-1,right:1,top:1,bottom:-1,near:.1,far:18});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0002;plane.receiveShadow=true;
scene.fog=new T.Fog(0x77716f,2.4,6);
const atlas=dollEnamel();atlas.colorSpace=T.SRGBColorSpace;
const mats={cursedDoll:new T.MeshStandardMaterial({vertexColors:true,roughness:.74,map:atlas}),plain:new T.MeshStandardMaterial({vertexColors:true,roughness:.92}),neon:new T.MeshBasicMaterial({vertexColors:true})};
const model=makeGhostModel(mats,'cursedDoll');scene.add(model);
const placed=createCursedDollProps(scene,mats);
let seen=new WeakSet();
function colours(){scene.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.tint)return;
 o.castShadow=o.receiveShadow=true;if(seen.has(o.geometry))return;
 seen.add(o.geometry);const tint=o.geometry.attributes.tint,colors=tint.clone(),c=new T.Color();
 for(let i=0;i<tint.count;i++){c.fromBufferAttribute(tint,i).convertSRGBToLinear();colors.setXYZ(i,c.r,c.g,c.b);}
 o.geometry.setAttribute('color',colors);
});}
window.renderAngle=(a,action)=>{
 model.position.x=0;
 const state={type:'cursedDoll',active:true,moving:0};
 if(action==='windup')state.attack={phase:'windup',remaining:.12};
 if(action==='hit')state.attack={phase:'recovery',outcome:'hit',duration:2.8,remaining:2.7};
 if(action==='miss')state.attack={phase:'recovery',outcome:'miss',duration:1.35,remaining:1.14};
 if(action==='stun')state.stun=1;
 if(action==='swap'){
   state.cursedSwapRemaining=.63;model.position.x=-.45;
 }
 if(action==='strike')state.attack={phase:'strike',remaining:.03};
 if(action==='wipe')state.attack={phase:'recovery',outcome:'hit',duration:2.8,remaining:1.65};
 model.visible=action!=='placed';
 placed.hide();
 if(action==='swap')placed.update([{id:'a',x:.45,z:0,floor:3,yaw:-.31,swapRemaining:state.cursedSwapRemaining}],{floor:3});
 if(action==='placed')placed.update([{id:'a',x:-.40,z:0,floor:3,yaw:.15},{id:'b',x:.40,z:0,floor:3,yaw:-.30},{id:'other',x:0,z:0,floor:2,yaw:0}],{floor:3});
 for(let i=0;i<20;i++)poseGhost(model,state,.025,i*.025);
 colours();const center=new T.Vector3(0,.608,0);
 camera.position.set(Math.sin(a)*2.13,.73,Math.cos(a)*2.13);camera.lookAt(center);
 if(action==='placed'){camera.position.set(.15,.90,2.5);camera.lookAt(center);}
 if(action==='detail'){camera.position.set(.1,1.075,.845);camera.lookAt(0,1.045,0);}
 if(action==='swap'){camera.position.set(0,.89,3.72);camera.lookAt(0,.8,0);}
 renderer.render(scene,camera);return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,visible:placed.group.visible?placed.group.children.filter(x=>x.visible).length:0};
};`,resolveDir:path.resolve("src")},bundle:true,write:false,format:"iife"});
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:['--enable-unsafe-swiftshader'],headless:true,timeout:30000});
try{
 const p=await browser.newPage({viewport:{width:720,height:720}}),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.setContent("<body style='margin:0'></body>");await p.addScriptTag({content:bundle.outputFiles[0].text});
 await fs.mkdir("docs/qa/cursed-doll",{recursive:true});
 for(const [name,a,action] of [["front",0,"idle"],["side",Math.PI/2,"idle"],["back",Math.PI,"idle"],["face",0,"detail"],
  ["windup",.62,"windup"],["strike",.68,"strike"],["hit",-.92,"hit"],["wipe",-.68,"wipe"],
  ["miss",.46,"miss"],["stun",-.66,"stun"],["stationary",0,"placed"],["swap",0,"swap"]]){
  const info=await p.evaluate(([a,s])=>renderAngle(a,s),[a,action]);assert(info.triangles>0);
  if(action==="placed")assert.equal(info.visible,2);
  if(action==="swap")assert.equal(info.visible,1);
  const data=await p.locator("canvas").evaluate(c=>c.toDataURL("image/webp",.91));await fs.writeFile("docs/qa/cursed-doll/"+name+".webp",Buffer.from(data.split(",")[1],"base64"));
  console.log(name,info);
 }
 assert.deepEqual(errors,[]);console.log("PASS cursed doll WebGL rig, attack, wipe and stationary props");
}finally{await browser.close();}
