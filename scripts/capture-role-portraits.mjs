// Refresh stills whenever character geometry/pose/wardrobe changes.
// Real game role rig factories, wardrobe/shaders and menu portrait camera,
// but no map allocation or animation loop. Output is content-addressed.
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {build} from "esbuild";
import {jobs,ghosts} from "../src/abilities.js";
import {ROLE_PORTRAITS} from "../src/role-portrait-assets.js";
const only=process.argv.find(a=>a.startsWith("--only="))?.slice(7);
if(only&&!Object.hasOwn(jobs,only)&&!Object.hasOwn(ghosts,only))throw Error("Unknown role: "+only);
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const temp=await fs.mkdtemp(path.join(os.tmpdir(),"0333-role-portraits-"));
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const source=`
import * as T from "three";
import {makeHuman,poseHuman} from "./human-models.js";
import {makeGhostModel,poseGhost} from "./ghost-models.js";
import {loadWardrobe} from "./survivors/textures.js";
import {surface,surfaces} from "./materials.js";
import {blackoutMaterials} from "./blackout-weave.js";
import {dollAtlas} from "./doll-atlas.js";
import {dollEnamel} from "./cursed-doll-surface.js";
const renderer=new T.WebGLRenderer({canvas:document.querySelector("canvas"),antialias:true,preserveDrawingBuffer:true,powerPreference:"low-power"});
const scene=new T.Scene();scene.background=new T.Color(0x101d1e);
const u={roomMask:{value:new T.Vector2()},lamp:{value:.85},time:{value:0},restored:{value:0},power:{value:1},exposure:{value:1.3},dorm:{value:new T.Vector3()},hospital:{value:0},
 hospitalRoomRects:{value:Array.from({length:4},()=>new T.Vector4())},hospitalRoomLayers:{value:new T.Vector4()},hospitalSignal:{value:new T.Vector4()},glowGain:{value:1},storm:{value:0},shadowPass:{value:-1},
 cloakShadow:{value:new T.Vector4()},cloakShadow2:{value:new T.Vector4()},blind:{value:0},ghostSight:{value:0},menuKey:{value:new T.Vector4()},pulse:{value:new T.Vector4()},
 playerView:{value:0},playerEye:{value:new T.Vector3()},playerLook:{value:new T.Vector3(0,0,-1)},voicePulses:{value:Array.from({length:4},()=>new T.Vector4())},voiceFloors:{value:new T.Vector4()},
 hauntDimA:{value:new T.Vector4()},hauntDimB:{value:new T.Vector4()}};
const tex=surfaces(),materials={};loadWardrobe(materials,u);
for(const [name,mode] of Object.entries({plain:0,wall:1,tile:2,plaster:3,wood:0,neon:4,window:5}))materials[name]=surface(tex[name]||tex.plain,mode,u);
const lens=new T.PerspectiveCamera(42,4/5,.045,52);
renderer.setPixelRatio(1);renderer.setSize(240,300,false);
let previous;
window.captureRole=(type,human)=>{
 if(previous){previous.removeFromParent();previous.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
 let obj; if(human)obj=makeHuman(materials,type);
 else if(type==="blackout")obj=makeGhostModel(blackoutMaterials(u,tex.plain),type);
 else{
  if(type==="doll")materials.doll??=surface(dollAtlas(),0,u);
  if(type==="cursedDoll")materials.cursedDoll??=surface(dollEnamel(),0,u);
  obj=makeGhostModel(materials,type);
 }
 scene.add(obj);previous=obj;
 const center=human?.96:type==="cursedDoll"?.61:1.15,z=human?.35:type==="cursedDoll"?-.82:.80;
 lens.position.set(0,center,z);lens.lookAt(0,center,-2.55);
 obj.position.set(0,0,-2.55);obj.rotation.y=.15;
 if(human)poseHuman(obj,{moving:0,light:true,photoAiming:type==="journalist",therapy:type==="psychologist",action:type==="novice"?"skill":type==="engineer"?"taskLink":"",actionProgress:.5},0,.1);
 else poseGhost(obj,{active:true,moving:0,type},1,.1);
 renderer.render(scene,lens);
 return {url:renderer.domElement.toDataURL("image/webp",.87),draws:renderer.info.render.calls,triangles:renderer.info.render.triangles};
};
`;
try{
 await build({stdin:{contents:source,resolveDir:path.join(root,"src"),loader:"js"},bundle:true,format:"iife",outfile:path.join(temp,"capture.js")});
 await fs.writeFile(path.join(temp,"index.html"),'<meta charset="utf-8"><canvas></canvas><script src="capture.js"></script>');
 const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:["--no-sandbox","--enable-unsafe-swiftshader"],headless:true});
 try{
  const p=await browser.newPage({viewport:{width:240,height:300},deviceScaleFactor:1});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error"&&/shader|WebGL|THREE/.test(m.text()))errors.push(m.text());});
  await p.goto(pathToFileURL(path.join(temp,"index.html")).href,{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>typeof window.captureRole==="function",null,{timeout:60000});
  const dir=path.join(root,"public/portraits");await fs.mkdir(dir,{recursive:true});
  const images=only?{...ROLE_PORTRAITS}:{};
  for(const [keys,human] of [[Object.keys(jobs),true],[Object.keys(ghosts),false]]){
   for(const key of keys){
    if(only&&key!==only)continue;
    const {url,draws,triangles}=await p.evaluate(([k,h])=>window.captureRole(k,h),[key,human]);
    if(!url.startsWith("data:image/webp;base64,")||draws<1||triangles<100)throw Error("Invalid real model render: "+key);
    const bytes=Buffer.from(url.split(",")[1],"base64"),hash=createHash("sha256").update(bytes).digest("hex").slice(0,12);
    const name=key+"."+hash+".webp";await fs.writeFile(path.join(dir,name),bytes);images[key]="portraits/"+name;
    console.log("CAPTURED",key,bytes.length,draws,triangles);
   }
  }
  if(errors.length)throw Error(errors.join("\n"));
  const current=new Set(Object.values(images).map(s=>path.basename(s)));
  for(const file of await fs.readdir(dir))if(/^[A-Za-z]+\.[a-f0-9]{12}\.webp$/.test(file)&&!current.has(file))await fs.unlink(path.join(dir,file));
  await fs.writeFile(path.join(root,"src/role-portrait-assets.js"),'// Generated by scripts/capture-role-portraits.mjs; filenames hash the actual rendered assets.\nexport const ROLE_PORTRAITS=Object.freeze('+JSON.stringify(images,null,2)+');\n');
  const htmlPath=path.join(root,"public/index.html");let html=await fs.readFile(htmlPath,"utf8");
  html=html.replace(/^  <link rel="preload" as="image" href="portraits\/[^"]+" data-role-portrait>\n/gm,"");
  html=html.replace('  <meta name="theme-color"',["runner","warden"].map(k=>'  <link rel="preload" as="image" href="'+images[k]+'" data-role-portrait>\n').join("")+'  <meta name="theme-color"');
  await fs.writeFile(htmlPath,html);
  console.log("PORTRAITS_COMPLETE",Object.keys(images).length);
 }finally{await browser.close();}
}finally{await fs.rm(temp,{recursive:true,force:true});}
