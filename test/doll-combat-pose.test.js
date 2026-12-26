import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {newGame} from "../src/game.js";
import {beginAttack,tickAttack,GHOST_ATTACKS} from "../src/ghost-combat.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const make=()=>makeGhostModel(mats,"doll"),v=()=>new T.Vector3(),rules=GHOST_ATTACKS.doll;
function pose(root,phase,age,{duration=3.5,strikeElapsed=0,outcome="hit",dt=1/120,moving=0,stun=0}={}){
 const remaining=phase==="windup"?rules.windup-age:phase==="strike"?rules.strike-age:duration-age;
 poseGhost(root,{type:"doll",active:true,modelYaw:0,moving,motionZ:moving,stun,
 delay:phase==="recovery"&&outcome==="hit"?remaining:0,
 attack:{phase,remaining,...(phase==="recovery"?{outcome,duration,strikeElapsed}:{})}},dt,age);
 root.updateMatrixWorld(true);
}
const needle=r=>r.syringe.localToWorld(new T.Vector3(0,-.232,0));
test("doll draws needle low then thrusts forward and upward near belly height with prop held",()=>{
 const root=make(),r=root.userData.rig,records=[],anchor=r.syringe.position.clone();
 for(let i=0;i<=54;i++){
  const t=i/120,phase=t<rules.windup?"windup":"strike";
  pose(root,phase,phase==="windup"?t:t-rules.windup,{moving:2.92});
  const tip=needle(r),bounds=new T.Box3().setFromObject(root,true);
  records.push(tip);
  assert(r.syringe.parent===r.arms[0].wrist&&r.syringe.position.equals(anchor));assert(root.position.equals(v()));
  assert(bounds.min.y>-.01&&bounds.max.y<2.5);assert(!r.tongue.visible);
 }
 const load=records[21],contact=records[36];
 assert(load.y<.88);assert(contact.y>1.02&&contact.y<1.34,"needle aims near belly, not head");
 assert(contact.y-load.y>.26&&contact.z-load.z>.20,"visible forward-upward thrust");
 assert(records.every((p,i)=>!i||p.distanceTo(records[i-1])<.18),"no major teleport between frames");
});
test("doll late hit metadata continues exact thrust phase unchanged",()=>{
 const game=newGame([0,1],{ghostSlot:1,ghostType:"doll"}),g=game.ghost,p=game.players[0];
 Object.assign(g,{active:true,delay:0,x:0,z:-9,floor:3,yaw:0});Object.assign(p,{x:0,z:-5,floor:3,shield:0});
 assert(beginAttack(g));assert(!tickAttack(game,.3));assert(!tickAttack(game,.06));p.z=-7.8;
 assert(tickAttack(game,.005));assert(Math.abs(g.attack.strikeElapsed-.06)<1e-8);
 for(const age of [0,.05,.10,.145]){
  const root=make(),r=root.userData.rig;pose(root,"strike",age,{dt:0});
  const before=r.spine.worldToLocal(needle(r));pose(root,"recovery",0,{strikeElapsed:age,dt:0});
  assert(before.distanceTo(r.spine.worldToLocal(needle(r)))<.002);
 }
});
test("doll performs two tongue contacts on the actual needle tip outside the mask and cleans stain",()=>{
 for(const duration of [3.5,5]){
  const root=make(),r=root.userData.rig,geos=[];root.traverse(o=>{if(o.isMesh)geos.push(o.geometry);});
  let strokes=0,was=false,worst=0,peaks=0,p=v();
  for(let i=0;i<=duration*120;i++){
   const e=i/120;pose(root,"recovery",e,{duration,strikeElapsed:0});
   const bounds=new T.Box3().setFromObject(root,true);assert(bounds.min.y>-.01&&bounds.max.y<2.5);
   assert(root.position.equals(v()));assert.equal(r.syringe.parent,r.arms[0].wrist);
   const shown=r.tongue.visible;
   if(shown&&!was)strokes++;
   was=shown;
   if(shown){
    const tip=needle(r),local=r.head.worldToLocal(tip.clone());assert(local.z>.15,"needle always outside porcelain face");
    if(r.tongue.scale.z>.95){
     peaks++;let d=Infinity;r.tongue.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position;for(let j=0;j<a.count;j++){p.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);d=Math.min(d,p.distanceTo(tip));}}});
     worst=Math.max(worst,d);assert(d<.008,"actual tongue-tip surface contact");
    }
   }
  }
  assert.equal(strokes,2);assert(peaks>12);assert(worst>0);
  assert(!r.tongue.visible);assert.equal(r.needleStain.last,0);
  assert(r.needleStain.tint.array.every((x,i)=>x===r.needleStain.base[i]));
  const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry);});assert.deepEqual(after,geos);
 }
});
test("missed, blocked and interrupted strikes never show tongue or fresh stain; frozen pose holds exact tongue",()=>{
 const root=make(),r=root.userData.rig;
 for(const outcome of ["miss","blocked","interrupted"]){pose(root,"recovery",.45,{outcome,duration:rules.recovery});assert(!r.tongue.visible);assert(!r.needleStain);}
 for(let i=0;i<180;i++)pose(root,"recovery",i/120);
 assert(r.tongue.visible);const tip=needle(r),scale=r.tongue.scale.toArray(),stain=Array.from(r.needleStain.tint.array);
 poseGhost(root,{type:"doll",active:true,frozen:true,attack:{phase:"recovery",outcome:"hit",remaining:0,duration:3.5}},.12,3.5);
 assert.deepEqual(r.tongue.scale.toArray(),scale);assert.deepEqual(Array.from(r.needleStain.tint.array),stain);assert(tip.distanceTo(needle(r))<1e-8);
 pose(root,"recovery",1.5,{stun:1});assert(!r.tongue.visible);
});

test("needle hand rests lower at the waist while the authored thrust and lick remain at their intended contact heights",()=>{
 const root=make(),r=root.userData.rig;
 for(const speed of [0,3.65]){
  for(let i=0;i<120;i++)poseGhost(root,{type:"doll",active:true,moving:speed,motionZ:speed},1/60,i/60);
  root.updateMatrixWorld(true);const y=r.arms[0].wrist.getWorldPosition(v()).y;
  assert(y>.76&&y<.92,"relaxed lower grip");
 }
 pose(root,"strike",0,{moving:2.92});assert(needle(r).y>1.02&&needle(r).y<1.26,"thrust still aims at abdomen");
 assert(r.syringe.parent===r.arms[0].wrist);
});

test("doll holds the rear barrel in an opposed four-finger grip and carries the entire syringe lower",()=>{
 const root=make(),r=root.userData.rig,a=r.arms[0],p=v(),dir=new T.Vector3(0,1,0).applyQuaternion(r.syringe.quaternion);
 assert(Math.abs(dir.x)>.8,"barrel crosses the palm instead of lying along the fingers");
 for(const speed of [0,3.65]){
  for(let i=0;i<120;i++)poseGhost(root,{type:"doll",active:true,moving:speed,motionZ:speed},1/60,i/60);
  root.updateMatrixWorld(true);
  const mid=r.syringe.localToWorld(new T.Vector3(0,.060,0));
  const tip=needle(r),back=r.syringe.localToWorld(new T.Vector3(0,.260,0));
  assert(mid.y<.79&&tip.y<.65&&back.y<.91,"whole prop relaxed below waist");
  assert(mid.y<back.y&&tip.y<mid.y,"needle points down at rest/walk");
  for(const [joint,minContacts] of [[a.wrist,15],[a.fingers,60]]){
   let near=0,deep=0,total=0;
   for(const mesh of joint.children.filter(o=>o.isMesh)){
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
     p.fromBufferAttribute(pos,i);mesh.localToWorld(p);r.syringe.worldToLocal(p);
     if(p.y<-.067||p.y>.187)continue;
     const gap=Math.hypot(p.x,p.z)-.037;total++;
     if(gap<-.007)deep++;
     if(Math.abs(gap)<.004){near++;assert(p.y>.05,"contact lies on rear barrel, not plunger or needle");}
    }
   }
   assert(near>=minContacts&&deep/total<.012,"thumb and curled fingers contact without deep intersection");
  }
 }
});
