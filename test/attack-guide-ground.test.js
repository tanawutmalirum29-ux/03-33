import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame} from "../src/game.js";
import {attackGuide} from "../src/attack-guide.js";
import {attackGuideClip} from "../src/attack-guide-floor.js";
import {createAttackGuide} from "../src/attack-guide-visual.js";
import {attackRules,beginAttack} from "../src/ghost-combat.js";
import {height,onStair} from "../src/stairs.js";
import {levels as dormLevels,flights} from "../src/dorm-plan.js";
import {levels as hospitalLevels,hospitalPlans,hospitalClear,F1,cores} from "../src/hospital-plan.js";

const make=map=>newGame([0,1],{map,dormV2:map==="dorm",ghostSlot:1,ghostType:"shadow",spawnRandom:()=>.35});
const at=(h,x,z,floor,yaw=0)=>Object.assign(h,{x,z,floor,yaw,active:true,wakeRemaining:0,delay:0,stun:0,attack:null});
const floorGeometry=(g,yaw)=>{
 const scene=new T.Scene(),visual=createAttackGuide(scene),h=g.ghost;
 visual.update(g,h,true,yaw);scene.updateMatrixWorld(true);
 return {root:scene.children[0],visual};
};
function vertices(mesh){
 const a=mesh.geometry.getAttribute("position");
 return Array.from({length:a.count},(_,i)=>mesh.localToWorld(new T.Vector3().fromBufferAttribute(a,i)));
}
test("F2 dorm atrium reproduction: floor arc uses true V2 elevation, never legacy stair height or courtyard void",()=>{
 const g=make("dorm"),h=g.ghost;
 at(h,0,9.6,2,Math.PI);
 assert.equal(height(h),-3.8);
 assert.equal(height({x:h.x,z:h.z,floor:h.floor}),-1.9); // Original bug: +1.9m near old V1 stair.
 const spec=attackGuide(g,h,true,h.yaw);assert.equal(spec.groundY,-3.8);
 assert.equal(spec.reach,2.1);assert.equal(spec.angle,130);
 const clip=attackGuideClip(g,spec);assert(clip(Math.PI)<1.6);
 const {root,visual}=floorGeometry(g,h.yaw);assert(root.visible);
 assert(Math.abs(root.position.y-(height(h)+.035))<1e-6);
 const prior=root.children.map(m=>m.geometry);
 for(const mesh of root.children)for(const v of vertices(mesh)){
   assert(Math.abs(v.y-root.position.y)<1e-6);
   assert(v.z>=8.06,"no fill/rim above the open atrium or through its rail");
   assert(Math.hypot(v.x-h.x,v.z-h.z)<=spec.reach+1e-6);
 }
 // Turn away from the atrium: the authored 2.1m radius returns and the
 // two buffers are reused, rather than allocating a new mesh per frame.
 visual.update(g,h,true,0);root.updateMatrixWorld(true);
 assert.deepEqual(root.children.map(m=>m.geometry),prior);
 assert(vertices(root.children[1]).some(v=>Math.abs(Math.hypot(v.x-h.x,v.z-h.z)-spec.reach)<1e-5));
});
test("all 8 live map floors use actor height and preserve exact authored attack arc",()=>{
 for(const map of ["dorm","hospital"]){
  const g=make(map),h=g.ghost,levels=map==="dorm"?dormLevels:hospitalLevels;
  for(const floor of levels){
   const p=map==="dorm"?{x:0,z:10}:hospitalPlans[floor].rooms.map(r=>r.station).find(p=>!onStair(p)&&hospitalClear(p.x,p.z,p.floor,g));
   assert(p);at(h,p.x,p.z,floor);
   const spec=attackGuide(g,h,true,.4);assert(spec);
   const attack=attackRules(h);assert.equal(spec.reach,attack.reach);assert.equal(spec.angle,attack.angle);
   const {root}=floorGeometry(g,.4);assert(root.visible);
   assert(Math.abs(root.position.y-height(h)-.035)<1e-6);
   assert(root.children.every(m=>m.material.depthTest&&!m.material.depthWrite));
   assert(beginAttack(h));const locked=attackGuide(g,h,true,2);
   assert.equal(locked.yaw,h.attack.yaw);assert.equal(locked.phase,"windup");
  }
 }
});
test("hospital closed doors truncate the ground preview without changing its authored reach",()=>{
 const g=make("hospital"),h=g.ghost;
 const d=hospitalPlans[F1].doors.find(d=>d.w<d.d&&d.w<.3);
 assert(d);
 at(h,d.x-.65,d.z,F1,Math.PI/2);
 const spec=attackGuide(g,h,true,h.yaw);assert(spec);
 g.hospital.closed[d.id]=true;
 const blocked=attackGuideClip(g,spec)(h.yaw);
 assert(blocked<.65&&blocked>.1,blocked);
 g.hospital.closed[d.id]=false;
 assert(attackGuideClip(g,spec)(h.yaw)>blocked+.05);
 assert.equal(spec.reach,attackRules(h).reach);
});
test("actual dorm and hospital stair flights hide the flat preview",()=>{
 const d=make("dorm"),ds=flights[0];at(d.ghost,ds.x,ds.z-1,2);
 assert(onStair(d.ghost));assert.equal(attackGuide(d,d.ghost,true,0),null);assert(!floorGeometry(d,0).root.visible);
 const h=make("hospital"),hs=cores[0];at(h.ghost,hs.x-1,hs.z+hs.dir*2,F1);
 assert(onStair(h.ghost));assert.equal(attackGuide(h,h.ghost,true,0),null);assert(!floorGeometry(h,0).root.visible);
});
