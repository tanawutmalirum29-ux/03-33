import assert from "node:assert/strict";
import {build} from 'esbuild';
import path from "node:path";
import fs from "node:fs/promises";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const bundle=await build({stdin:{contents:`
import * as T from 'three';
import {makeHuman,poseHuman} from './human-models.js';
const scene=new T.Scene();scene.background=new T.Color(0x263039);
const camera=new T.PerspectiveCamera(38,1,0.02,30);const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(520,520);document.body.append(renderer.domElement);
scene.add(new T.HemisphereLight(0xf4f6ff,0x6a5747,2.1));const sun=new T.DirectionalLight(0xffe7ce,2.1);sun.position.set(2,4,3);scene.add(sun);
const model=makeHuman({plain:new T.MeshStandardMaterial({vertexColors:true,roughness:.9}),neon:new T.MeshBasicMaterial({vertexColors:true})},'psychologist');scene.add(model);
// The production shader reads the authored sRGB 'tint' attribute; the
// standalone standard-material preview converts that exact attribute to color.
model.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.tint)return;const tint=o.geometry.attributes.tint,colors=tint.clone(),c=new T.Color();for(let i=0;i<tint.count;i++){c.fromBufferAttribute(tint,i).convertSRGBToLinear();colors.setXYZ(i,c.r,c.g,c.b);}o.geometry.setAttribute('color',colors);});
const bounds=new T.Box3().setFromObject(model),center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
window.renderAngle=(a)=>{for(let i=0;i<24;i++)poseHuman(model,{moving:0,therapy:a===0},i*.025,.025);camera.position.set(center.x+Math.sin(a)*size.y*1.9,center.y+size.y*.12,center.z+Math.cos(a)*size.y*1.9);camera.lookAt(center);renderer.render(scene,camera);return {height:size.y,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};};`,resolveDir:path.resolve("src")},bundle:true,write:false,format:"iife"});
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE,args:binary?binary.args:[],headless:true,timeout:20000});
try{
 const p=await browser.newPage({viewport:{width:520,height:520}});const errors=[];p.on("pageerror",e=>errors.push(e.message));await p.setContent("<body style='margin:0'></body>");await p.addScriptTag({content:bundle.outputFiles[0].text});
 await fs.mkdir("docs/qa/psychologist",{recursive:true});
 for(const [name,angle] of [["front",0],["side",Math.PI/2],["back",Math.PI],["three-quarter",Math.PI/4]]){
  const info=await p.evaluate(a=>renderAngle(a),angle);assert(info.triangles>0&&Number.isFinite(info.height));console.log(name,info);
  // Read back actual WebGL canvas and encode to compact WebP.
  const data=await p.locator("canvas").evaluate(c=>c.toDataURL("image/webp",.84));await fs.writeFile("docs/qa/psychologist/"+name+".webp",Buffer.from(data.split(",")[1],"base64"));
 }
 assert.deepEqual(errors,[]);console.log("PASS psychologist WebGL reassurance/rest");
}finally{await browser.close();}
