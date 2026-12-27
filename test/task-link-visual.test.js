import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {createTaskLinkVisual,taskLinkFloorBand} from "../src/task-link-visual.js";
import {newGame} from "../src/game.js";
import {sight} from "../src/floor.js";
import {height} from "../src/stairs.js";

const camera=()=>{const c=new T.PerspectiveCamera(70,1,.02,80);c.position.set(-10,5,4);c.lookAt(0,0,0);return c;};
const gameFor=map=>newGame([0,1,8,9],{map,dormV2:map==="dorm",ghostSlot:8,ghostType:"warden",secondGhost:{slot:9,type:"doll"},rescuePilot:true});
function q(x,z,floor,id){return {id,x,z,floor};}
function get(scene,name){return scene.getObjectByName(name);}
function positionRange(mesh){
 const a=mesh.geometry.attributes.position.array,segments=mesh.geometry.drawRange.count/6;let lo=Infinity,hi=-Infinity;
 for(let i=0;i<segments*4;i++){lo=Math.min(lo,a[i*3+1]);hi=Math.max(hi,a[i*3+1]);}
 return [lo,hi];
}
for(const map of ["dorm","hospital"]){
 const floor=map==="dorm"?2:11;
 test(map+" projected human: moving beam has correct real elevation, stable reused buffers and bright pulse",()=>{
  const game=gameFor(map),scene=new T.Scene(),fx=createTaskLinkVisual(scene),c=camera(),self=q(0,0,floor,"viewer");
  const source=q(0,0,floor,"source"),target=q(12,4,floor+1,"target");
  const link={owner:0,id:12,source,target,applied:0,eventSeq:0};
  const view={role:"human",links:[link],shocks:[]};
  fx.update(game,self,c,view,{time:1,range:52});
  const beam=get(scene,"taskLinkCables"),sparks=get(scene,"taskLinkSparks");
  assert(beam.visible&&sparks.visible);
  const geo=beam.geometry,points=geo.attributes.position.array,before=points.slice(0,geo.drawRange.count/6*12);
  assert.equal(geo.attributes.position.count,8*80*4);
  const worldY=height({...source,v2:map==="dorm"})+.95;
  assert(Math.abs(points[1]-worldY)<1e-5);
  const [lo,hi]=positionRange(beam);assert(hi-lo>2,"cross-floor world span");
  assert.deepEqual(beam.material.uniforms.floorBand.value.toArray(),taskLinkFloorBand(game,self));
  assert(beam.material.depthTest&&!beam.material.depthWrite);
  fx.update(game,self,c,view,{time:1.05,range:52});
  assert.equal(beam.geometry,geo);assert.equal(geo.attributes.position.array,points);
  assert.notDeepEqual(points.slice(0,before.length),before,"animated jagged geometry");
  const next={...view,links:[{...link,applied:1,eventSeq:1}]};
  fx.update(game,self,c,next,{time:1.1,range:52});
  fx.update(game,self,c,next,{time:1.25,range:52});
  assert(geo.attributes.ribbon.array.some((n,i)=>i%4===2&&n>.35),"pulse traverses authorized cable");
  fx.dispose();assert.equal(scene.children.length,0);
 });
 test(map+" roles: both hunters never display line, even if human view or raw link graph accidentally forwarded",()=>{
  const game=gameFor(map),scene=new T.Scene(),fx=createTaskLinkVisual(scene),c=camera(),self=q(0,0,floor,"viewer"),source=q(0,0,floor,"source"),target=q(3,0,floor+1,"other");
  const link={owner:0,source,target};
  fx.update(game,self,c,{role:"human",links:[link]},{time:1});
  const beam=get(scene,"taskLinkCables"),sparks=get(scene,"taskLinkSparks");assert(beam.visible);
  fx.update(game,self,c,{role:"human",links:[link]},{time:1.025,hunter:true});
  assert(!beam.visible&&!sparks.visible,"mismatched projection never leaks");
  const hunterView={role:"hunter",links:[link],endpoints:[source,target]};
  assert(sight(self,source,game),"same coordinate endpoint visible");
  fx.update(game,self,c,hunterView,{time:1.05,hunter:true,range:50});
  assert(!beam.visible&&sparks.visible,"only local spark geometry");
  assert.equal(sparks.geometry.drawRange.count,6*2*6,"one same-floor endpoint only");
  fx.update(game,self,c,hunterView,{time:1.1,hunter:true,allowed:false});
  assert(!beam.visible&&!sparks.visible,"spectator/feed/blocked view never renders");
 });
}
test("link removal animates a break, terminal 100% projection pulses before fading, no stale draw calls",()=>{
 const game=gameFor("dorm"),scene=new T.Scene(),fx=createTaskLinkVisual(scene),c=camera(),self=q(0,0,2,"viewer");
 const link={owner:0,id:1,source:q(0,0,2,"a"),target:q(11,0,2,"b"),applied:1};
 const active={role:"human",links:[link]};
 fx.update(game,self,c,active,{time:1});const beam=get(scene,"taskLinkCables");
 const full=beam.geometry.drawRange.count;
 const ended={role:"human",endedLinks:[{...link,applied:2}]};
 fx.update(game,self,c,ended,{time:1.1});fx.update(game,self,c,ended,{time:1.3});
 assert.equal(beam.geometry.drawRange.count,full,"final pulse not immediately removed");
 assert(beam.geometry.attributes.ribbon.array.some((n,i)=>i%4===2&&n>.35));
 fx.update(game,self,c,{role:"human",links:[]},{time:1.8});
 assert(beam.visible&&beam.geometry.drawRange.count<full,"gap in cable while residual energy fades");
 fx.update(game,self,c,{role:"human",links:[]},{time:2.3});
 assert(!beam.visible&&beam.geometry.drawRange.count===0);
});
test("fixed hunter shock pin expires even on stale guest projection; no pin on wrong floor",()=>{
 const game=gameFor("hospital"),scene=new T.Scene(),fx=createTaskLinkVisual(scene),c=camera(),self=q(0,0,11,"viewer");
 const shock={id:1,x:3,z:6,floor:11,remaining:5};
 const v={role:"hunter",shockNotices:[shock]};
 fx.update(game,self,c,v,{time:1,hunter:true});
 const pin=get(scene,"taskLinkShockNotice");assert(pin.visible);
 const pos=pin.position.clone();self.x=1;
 fx.update(game,self,c,v,{time:2,hunter:true});assert(pin.visible&&pin.position.equals(pos));
 fx.update(game,{...self,floor:12},c,v,{time:3,hunter:true});assert(!pin.visible);
 fx.update(game,self,c,v,{time:5.99,hunter:true});assert(pin.visible);
 fx.update(game,self,c,v,{time:6.01,hunter:true});assert(!pin.visible);
});
test("terminal records from repeated or stale snapshots never recreate a dissolved beam",()=>{
 const game=gameFor("dorm"),scene=new T.Scene(),fx=createTaskLinkVisual(scene),c=camera(),self=q(0,0,2,"viewer");
 const link={owner:0,source:q(0,0,2,"a"),target:q(5,0,2,"b"),applied:1};
 const v={role:"human",links:[link]};
 const ended={role:"human",endedLinks:[{...link,endReason:"detached",remaining:5}]};
 const beam=get(scene,"taskLinkCables");
 fx.update(game,self,c,v,{time:1});fx.update(game,self,c,ended,{time:1.1});
 fx.update(game,self,c,ended,{time:1.7});assert(!beam.visible);
 fx.update(game,self,c,{...ended},{time:1.8});assert(!beam.visible);
 fx.update(game,self,c,ended,{time:2.1});assert(!beam.visible);
});
