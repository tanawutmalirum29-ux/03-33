import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame} from "../src/game.js";
import {createShadowVisual} from "../src/shadow-visual.js";
import {inShadowZone,shadowIndex,shadowChunkRevision,shadowChunkCells,shadowRenderChunkCells,SHADOW_CHUNK_CELLS,SHADOW_CELL,SHADOW_WIDTH,SHADOW_RADIUS,inspectShadowDash} from "../src/shadow-zone.js";
import {hospitalPlans} from "../src/hospital-plan.js";
const make=(options)=>newGame([0,8],{...options,ghostSlot:8,ghostType:"shadow",spawnRandom:()=>.5});
const key=(x,z)=>Math.round(x*100)+":"+Math.round(z*100);
function cells(mesh,at,radius){
 const m=new T.Matrix4(),out=new Map(),alpha=mesh.geometry.getAttribute("shadowAlpha"),c=new T.Color();
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,m);const e=m.elements;if(!e[0]&&!e[5]&&!e[10])continue;
  if(Math.hypot(e[12]-at.x,e[14]-at.z)>radius)continue;
  mesh.getColorAt(i,c);out.set(key(e[12],e[14]),{x:e[12],z:e[14],floor:at.floor,alpha:alpha.getX(i),r:c.r,g:c.g,b:c.b});
 }
 return out;
}
test("dark actual shadow stays near the player across chunk boundaries, remote updates and test-mode toggle",()=>{
 const game=make({dormV2:true}),p=game.ghost;game.practice=true;Object.assign(p,{x:-3.95,z:-15.55,floor:2,shadowActive:true});
 const scene=new T.Scene(),v=createShadowVisual(scene),view={shadowDebug:{zones:true}};
 const group=scene.getObjectByName("shadow-zones-local");
 for(let i=0;i<80;i++)v.update(game,p,view,p.slot);
 const mesh=group.children.find(c=>c.isInstancedMesh);assert(mesh);const before=cells(mesh,p,3);assert(before.size>100);
 const values=[...before.values()];assert(Math.min(...values.map(c=>c.alpha))<.7);assert(Math.max(...values.map(c=>c.alpha))>.85);
 let playable=0,apron=0;
 for(const c of values.filter((_,i)=>i%11===0)){
  const x=Math.floor(c.x),z=Math.floor(c.z),render=shadowRenderChunkCells(game,shadowIndex(game,c.floor),x,z).find(q=>key(q.x,q.z)===key(c.x,c.z));
  assert(render,"rendered tile must originate from exact collision-derived footprint");
  if(inShadowZone(game,c))playable++;else{assert.equal(render.status,"apron");apron++;}
  assert(c.r<.1&&c.g<.1&&c.b<.1);
 }
 assert(playable>0&&apron>0,"physical wall apron is visible, but not extra traversable area");
 // Player crosses chunk boundaries. Adjacent completed chunks must
 // still be visible on the very first frame, not progressively recreated.
 p.x+=2.15;const common=[...before].filter(([,c])=>Math.hypot(c.x-p.x,c.z-p.z)<1.5);assert(common.length>10);
 v.hide();v.update(game,p,view,p.slot);assert(group.visible);assert.equal(group.children.find(c=>c.isInstancedMesh),mesh);
 const after=cells(mesh,p,1.5);for(const [k] of common)assert(after.has(k),k);
 game.dorm.cartZ+=1;v.update(game,p,view,p.slot);const remote=cells(mesh,p,1.5);for(const [k] of common)assert(remote.has(k));
 p.shadowActive=false;v.update(game,p,view,p.slot);assert(group.visible);assert.equal(group.children.find(c=>c.isInstancedMesh),mesh);
 view.shadowDebug.zones=false;v.update(game,p,view,p.slot);assert(!group.visible);
 view.shadowDebug.zones=true;v.update(game,p,view,p.slot);assert(group.visible);assert.equal(group.children.find(c=>c.isInstancedMesh),mesh);
});
test("changing an actual hospital door invalidates only nearby chunk, not far stable region",()=>{
 const g=make({map:"hospital"}),f=11,d=hospitalPlans[f].doors[0];g.hospital.closed[d.id]=true;
 const size=SHADOW_CHUNK_CELLS*SHADOW_CELL,cx=Math.floor(d.x/size),cz=Math.floor(d.z/size),a=shadowIndex(g,f);
 const nearby=shadowChunkRevision(a,cx,cz,g),far=shadowChunkRevision(a,cx+20,cz+20,g);
 g.hospital.closed[d.id]=false;const b=shadowIndex(g,f);
 assert.notEqual(shadowChunkRevision(b,cx,cz,g),nearby);assert.equal(shadowChunkRevision(b,cx+20,cz+20,g),far);
 for(const c of shadowChunkCells(g,b,cx,cz))assert(inShadowZone(g,c));
});

test("practice audit never paints successful shadow green, and uses the same mesh as normal shadow",()=>{
 const g=make({dormV2:true});g.practice=true;const p=g.ghost;Object.assign(p,{x:-3.95,z:-15.55,floor:2,shadowActive:true});
 const scene=new T.Scene(),v=createShadowVisual(scene),view={shadowDebug:{zones:false,audit:false}};
 for(let i=0;i<20;i++)v.update(g,p,view,p.slot);const group=scene.getObjectByName("shadow-zones-local"),tiles=group.children.find(c=>c.isInstancedMesh);
 view.shadowDebug.zones=true;view.shadowDebug.audit=true;v.update(g,p,view,p.slot);
 assert.equal(group.children.find(c=>c.isInstancedMesh),tiles);
 const c=new T.Color();
 for(const m of group.children.filter(x=>x.isInstancedMesh&&x!==tiles))for(let i=0;i<m.count;i++){
   m.getColorAt(i,c);assert(!(c.g>c.r*1.15&&c.g>c.b*1.15),"no green valid audit indicator");
 }
});

test("automatic blue/red preview is owner-only, without rings in normal play; practice debug cannot leak",()=>{
 for(const [opts,at] of [[{dormV2:true},{x:-3.95,z:-15.55,floor:2}],[{map:"hospital"},{x:0,z:-39.5,floor:12}]]){
  const g=make(opts),p=g.ghost;Object.assign(p,at,{shadowActive:true,yaw:Math.PI/2});
  const scene=new T.Scene(),v=createShadowVisual(scene),view={shadowAimYaw:Math.PI/2};
  const group=scene.getObjectByName("shadow-zones-local"),line=group.getObjectByName("shadow-dash-preview"),geometry=line.geometry;
  v.update(g,p,view,p.slot);
  assert(group.visible&&line.visible);assert.equal(line.material.color.getHex(),0xb1ecff);assert.equal(group.children.filter(c=>c.visible&&c.isLineSegments).length,1);
  const version=line.geometry.getAttribute("position").version;v.update(g,p,view,p.slot);assert.equal(line.geometry.getAttribute("position").version,version,"stationary preview reuses buffer and does not recalc");
  view.shadowAimYaw=0;v.update(g,p,view,p.slot);assert(line.visible);assert.equal(line.material.color.getHex(),0xff4b50);assert.equal(line.geometry,geometry);
  // Very small pose/aim changes must not be quantized away.
  view.shadowAimYaw=.001;v.update(g,p,view,p.slot);assert(line.geometry.getAttribute("position").version>version+1);
  g.practice=true;view.shadowDebug={dash:true,audit:false};v.update(g,p,view,p.slot);assert(group.children.filter(c=>c.visible&&c.isLineSegments).length>=2);
  delete g.practice;v.update(g,p,view,p.slot);assert.equal(group.children.filter(c=>c.visible&&c.isLineSegments).length,1);
  v.update(g,p,view,0);assert(!group.visible&&!line.visible);
  const other=g.partner={...p,slot:9};v.update(g,other,view,9);assert(group.visible&&line.visible);
  v.update(g,other,view,8);assert(!group.visible&&!line.visible);
  p.shadowRush={remaining:.1};v.update(g,p,view,p.slot);assert(!line.visible);delete p.shadowRush;
  p.hearts=0;v.update(g,p,view,p.slot);assert(!group.visible&&!line.visible);
  p.hearts=4;p.shadowActive=false;v.update(g,p,view,p.slot);assert(!group.visible&&!line.visible);
 }
});

test("preview vertices follow swept legal positions and actual stair tread top heights, both maps",async()=>{
 const {shadowSurfaceHeight}=await import("../src/shadow-stairs.js");
 for(const [opts,at] of [[{dormV2:true},{x:20,z:-5.4,floor:1,v2:true,yaw:Math.PI}],[{map:"hospital"},{x:-42.35,z:21.2,floor:11,yaw:0}]]){
  const g=make(opts),p=g.ghost;Object.assign(p,at,{shadowActive:true});
  const scene=new T.Scene(),v=createShadowVisual(scene);v.update(g,p,{shadowAimYaw:p.yaw},p.slot);
  const line=scene.getObjectByName("shadow-dash-preview"),r=inspectShadowDash(g,p,p.yaw),a=line.geometry.getAttribute("position");
  assert(r.success&&line.visible);assert.equal(line.geometry.drawRange.count,(r.path.length-1)*2);
  for(let i=1,n=0;i<r.path.length;i++)for(const q of [r.path[i-1],r.path[i]]){
   assert(Math.abs(a.getX(n)-q.x)<1e-5);assert(Math.abs(a.getY(n)-shadowSurfaceHeight(q)-.028)<1e-5);assert(Math.abs(a.getZ(n)-q.z)<1e-5);n++;
  }
 }
});

test("physical wall apron touches the wall without making blocked player centres legal; stair overlay uses authored tread tops",async()=>{
 const {shadowStairSurfaces,shadowSurfaceHeight}=await import("../src/shadow-stairs.js");
 const g=make({dormV2:true}),p=g.ghost;Object.assign(p,{x:-3.95,z:-15.55,floor:2,v2:true,shadowActive:true});
 const idx=shadowIndex(g,2),tiles=shadowRenderChunkCells(g,idx,-4,-16);
 assert(tiles.some(c=>c.status==="apron"&&c.bandDistance<.075&&!inShadowZone(g,c)));
 Object.assign(p,{x:20,z:-6.2,floor:1,v2:true});const stairs=shadowStairSurfaces(g,p);
 assert(stairs.surfaces.length>=22);assert(stairs.surfaces.some(s=>s.floor===2));
 const first=stairs.surfaces.find(s=>s.floor===1&&s.kind==="tread");assert(first);assert(Math.abs(shadowSurfaceHeight({...first,v2:true})-first.y)<1e-6);
 const scene=new T.Scene(),v=createShadowVisual(scene);v.update(g,p,{},p.slot);
 const group=scene.getObjectByName("shadow-zones-local"),mesh=group.getObjectByName("shadow-stair-treads");assert(mesh&&mesh.count>22);
 // Crossing the logical midpoint retains the same physical stair overlay.
 Object.assign(p,{z:-10.1,floor:2});v.update(g,p,{},p.slot);assert.equal(group.getObjectByName("shadow-stair-treads"),mesh);
});

// Outer north wall of the dorm is z=-16, depth .16. This open straight
// section is isolated from other colliders, so old wide cells must disappear.
test("exact 0.30m usable band and black wall apron end at the new physical limit",()=>{
 const g=make({dormV2:true}),floor=2,x=-3.95,face=-15.92;
 assert.equal(SHADOW_WIDTH,.30);
 const inside={x,z:-15.55,floor},oldOnly={x,z:-15.15,floor};
 assert(inShadowZone(g,inside));assert(!inShadowZone(g,oldOnly));
 const idx=shadowIndex(g,floor),tiles=shadowRenderChunkCells(g,idx,-4,-16).filter(c=>Math.abs(c.x-x)<1e-8);
 assert(tiles.some(c=>c.bandDistance<.075&&!inShadowZone(g,c)),"apron still touches wall");
 assert(tiles.some(c=>c.playable));
 assert(tiles.every(c=>c.z<=face+SHADOW_RADIUS+SHADOW_WIDTH+1e-7));
 assert(!tiles.some(c=>Math.abs(c.z-oldOnly.z)<1e-8));
});
