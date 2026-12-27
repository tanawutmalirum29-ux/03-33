import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {jobs,ghosts} from "../src/abilities.js";
import {ROLE_PORTRAITS} from "../src/role-portrait-assets.js";

test("every playable role has a unique content-addressed WebP portrait of the actual model",()=>{
 const keys=[...Object.keys(jobs),...Object.keys(ghosts)];
 assert.deepEqual(Object.keys(ROLE_PORTRAITS).sort(),keys.sort());
 const hashes=new Set();
 for(const [role,url] of Object.entries(ROLE_PORTRAITS)){
  assert.match(url,new RegExp("^portraits/"+role+"\\.[a-f0-9]{12}\\.webp$"));
  const bytes=readFileSync(new URL("../public/"+url,import.meta.url));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.equal(bytes.toString("ascii",8,12),"WEBP");
  assert.ok(bytes.length>=1500&&bytes.length<=30000,"unexpected compressed portrait size: "+role);
  const hash=createHash("sha256").update(bytes).digest("hex").slice(0,12);
  assert.ok(url.includes(hash));hashes.add(hash);
 }
 assert.equal(hashes.size,keys.length);
});

test("default role portraits are preloaded before the first setup; picker uses the same assets",()=>{
 const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8"),source=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
 for(const id of ["runner","warden"])assert.ok(html.includes('<link rel="preload" as="image" href="'+ROLE_PORTRAITS[id]+'"'));
 assert.match(source,/function setupPortrait\(id,key\)[\s\S]*?ROLE_PORTRAITS\[key\]/);
 const roleItems=source.match(/function roleItems\(data\)\{[\s\S]*?\n\}/)?.[0]||"";
 assert.match(roleItems,/image:ROLE_PORTRAITS\[key\]/);assert.doesNotMatch(roleItems,/lobbyPortraits/);
});

test("portrait outer edges contain the lit corridor, not the old solid-color void",async()=>{
 const {createCanvas,loadImage}=await import("@napi-rs/canvas");
 for(const [role,url] of Object.entries(ROLE_PORTRAITS)){
  const image=await loadImage(readFileSync(new URL("../public/"+url,import.meta.url)));
  assert.equal(image.width,320);assert.equal(image.height,400);
  const ctx=createCanvas(image.width,image.height).getContext("2d");
  ctx.drawImage(image,0,0);
  const edge=Array.from({length:2},(_,side)=>ctx.getImageData(side?285:0,0,35,400).data);
  // Character is centered: sample only the left/right strips. A uniform
  // backdrop compresses to almost flat luminance, while actual scenery has
  // wall/ceiling/floor and door detail in every portrait.
  const luminance=[];
  for(const strip of edge)for(let i=0;i<strip.length;i+=4)
   luminance.push((strip[i]+strip[i+1]+strip[i+2])/3);
  luminance.sort((a,b)=>a-b);
  const range=luminance[Math.floor(luminance.length*.95)]-luminance[Math.floor(luminance.length*.05)];
  assert.ok(range>22,"missing corridor detail behind "+role+": "+range);
 }
});

test("all role portraits use one camera and one floor anchor, regardless of height",async()=>{
 const source=readFileSync(new URL("../src/scene.js",import.meta.url),"utf8");
 const stage=source.slice(source.indexOf("function lobbyPortraits()"),source.indexOf("function profileStart()"));
 const beforeTake=stage.slice(0,stage.indexOf("const take=(type,human)"));
 const take=stage.slice(stage.indexOf("const take=(type,human)"));
 assert.match(beforeTake,/lens\.position\.set\(0,1\.15,\.80\)/);
 assert.match(beforeTake,/lens\.lookAt\(0,1\.15,-2\.55\)/);
 assert.doesNotMatch(take,/lens\.(?:position|lookAt|fov|zoom)/);
 assert.match(take,/obj\.position\.set\(0,0,-2\.55\)/);
 const {createCanvas,loadImage}=await import("@napi-rs/canvas");
 const edges=async url=>{
  const im=await loadImage(readFileSync(new URL("../public/"+url,import.meta.url)));
  const ctx=createCanvas(320,400).getContext("2d");
  ctx.drawImage(im,0,0);
  return [ctx.getImageData(0,0,18,400).data,ctx.getImageData(302,0,18,400).data];
 };
 const reference=await edges(ROLE_PORTRAITS.runner);
 for(const [role,url] of Object.entries(ROLE_PORTRAITS)){
  const actual=await edges(url);
  let error=0,count=0;
  for(let j=0;j<2;j++)for(let i=0;i<reference[j].length;i++){
   if(i%4===3)continue;
   error+=Math.abs(reference[j][i]-actual[j][i]);count++;
  }
  assert.ok(error/count<=6,"corridor/camera shifts behind "+role+": "+(error/count).toFixed(2));
 }
});
