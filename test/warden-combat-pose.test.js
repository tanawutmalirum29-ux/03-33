import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {beginAttack,tickAttack,attackRules} from "../src/ghost-combat.js";
import {newGame} from "../src/game.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const rules=attackRules({type:"warden"}),base={type:"warden",active:true,moving:0,modelYaw:0};
const q=()=>new T.Quaternion(),v=()=>new T.Vector3();
const make=()=>makeGhostModel(mats,"warden");
function pose(root,phase,time,{outcome="hit",duration=3.5,strikeElapsed=0,dt=1/120,moving=0}={}){
 const remaining=phase==="windup"?rules.windup-time:phase==="strike"?rules.strike-time:duration-time;
 const attack={phase,remaining,...(phase==="recovery"?{outcome,duration,strikeElapsed}:{})};
 poseGhost(root,{...base,moving,motionZ:moving,windup:phase==="windup"?time:0,attack,delay:phase==="recovery"&&outcome==="hit"?remaining:0},dt,time);
 root.updateMatrixWorld(true);
}
test("Warden winds out sideways, reaches front at impact, follows across with the actual ring still in grip",()=>{
 const root=make(),r=root.userData.rig,frames=[],meshes=[];
 root.traverse(o=>{if(o.isMesh)meshes.push(o.geometry);});
 for(let i=0;i<=66;i++){
   const t=i/120,phase=t<rules.windup?"windup":"strike",age=phase==="windup"?t:t-rules.windup;
   pose(root,phase,age,{moving:2.92});
   const wrist=r.arms[0].wrist.getWorldPosition(v()),ring=r.chain.getWorldPosition(v());
   const grip=r.arms[0].fingers.localToWorld(new T.Vector3(0,-.046,.030));
   assert(ring.distanceTo(grip)<1e-6);
   const bounds=new T.Box3().setFromObject(root,true);
   assert(bounds.min.y>-.01&&bounds.max.y<2.65);
   assert(root.position.equals(v()));
   frames.push({wrist,lag:Math.hypot(r.wardenCombat.lag.x,r.wardenCombat.lag.z),twist:r.spine.rotation.y});
 }
 const loaded=frames[32],contact=frames[48],across=frames[65];
 assert(loaded.wrist.x<-.32&&loaded.wrist.z<-.20);
 assert(contact.wrist.z>.60,"keys reach the forward arc at host impact");
 assert(across.wrist.x>.38,"arm continues across the body");
 assert(across.wrist.x-loaded.wrist.x>.80,"substantial lateral sweep");
 assert(loaded.twist<-.37&&across.twist>.22);
 assert(frames.some(f=>f.lag>.34),"metal follows the hand with inertia");
 assert(frames.every((f,i)=>!i||f.wrist.distanceTo(frames[i-1].wrist)<.26),"no large discontinuity at 120Hz");
 const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry);});assert.deepEqual(after,meshes);
});
test("late contact preserves exact strike age for a seamless follow-through without changing hit rules",()=>{
 const g=newGame([0,1],{ghostSlot:1,ghostType:"warden"}),h=g.ghost,p=g.players[0];
 Object.assign(h,{active:true,delay:0,x:0,z:-9,yaw:0,floor:3});
 Object.assign(p,{x:0,z:-5,floor:3,shield:0});
 assert(beginAttack(h));assert(!tickAttack(g,.4));assert.equal(h.attack.phase,"strike");
 assert(!tickAttack(g,.072));p.z=-7.8;
 assert(tickAttack(g,.005));assert.equal(h.attack.outcome,"hit");
 assert(Math.abs(h.attack.strikeElapsed-.072)<1e-9);
 for(const age of [0,.045,.10,.145]){
   const root=make(),r=root.userData.rig;
   pose(root,"strike",age,{dt:0});
   const before=r.spine.worldToLocal(r.arms[0].wrist.getWorldPosition(v()));
   const beforeQ=r.arms[0].wrist.getWorldQuaternion(q());
   pose(root,"recovery",0,{strikeElapsed:age,dt:0});
   const after=r.spine.worldToLocal(r.arms[0].wrist.getWorldPosition(v()));
   assert(before.distanceTo(after)<.002,"contact-to-recovery wrist should be continuous");
   assert(beforeQ.angleTo(r.arms[0].wrist.getWorldQuaternion(q()))<.02);
 }
});
test("wipe gathers keys close to chest, rubs along the real teeth, removes stains in two passes, and lowers hand",()=>{
 for(const duration of [3.5,5]){
 const root=make(),r=root.userData.rig;
 const times=[],geos=[];root.traverse(o=>{if(o.isMesh)geos.push(o.geometry);});
 let maxContact=0,minY=Infinity,maxY=-Infinity,minWrist=Infinity,maxWrist=-Infinity;
 for(let i=0;i<=Math.round(duration*120);i++){
   const t=Math.min(duration,i/120);
   pose(root,"recovery",t,{duration,strikeElapsed:.07});
   if(t>duration*.24&&t<duration*.67){
     const contact=r.spine.localToWorld(r.recoveryIK.contact.clone()),p=v();
     let d=Infinity;r.arms[1].fingers.traverse(o=>{if(o.isMesh){const attr=o.geometry.attributes.position;for(let j=0;j<attr.count;j++){p.fromBufferAttribute(attr,j).applyMatrix4(o.matrixWorld);d=Math.min(d,p.distanceTo(contact));}}});
     maxContact=Math.max(maxContact,d);minY=Math.min(minY,contact.y);maxY=Math.max(maxY,contact.y);
     const wrist=r.arms[1].wrist.getWorldPosition(v());
     minWrist=Math.min(minWrist,wrist.y);maxWrist=Math.max(maxWrist,wrist.y);
     const holding=r.spine.worldToLocal(r.arms[0].wrist.getWorldPosition(v()));
     assert(holding.z<.36&&holding.y>.15,"the key hand is gathered near chest");
   }
   if(i%12===0)times.push([...r.keyStain.last]);
 }
 assert(maxContact<.022,"actual wipe contact kept");
 assert(maxY-minY>.075&&maxWrist-minWrist>.075,"free hand visibly travels up and down");
 assert(times[0].every(v=>v===1),"stains appear after real contact");
 assert(times.some(([a,b])=>a===0&&b>.50),"first half cleaned before second");
 assert(r.keyStain.last.every(v=>v===0));
 assert(r.keyStain.tint.array.every((x,i)=>x===r.keyStain.base[i]),"cleaning restores exact brass tint");
 const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry);});assert.deepEqual(after,geos,"no extra mesh or geometry");
 poseGhost(root,{...base},1/60,0);
 assert(r.arms[0].wrist.getWorldPosition(v()).y<1.1,"low idle hold restored");
 }
});
test("miss and blocked attacks never add blood, frozen pose preserves the current ring and stain",()=>{
 const root=make(),r=root.userData.rig;
 pose(root,"recovery",.4,{outcome:"miss",duration:1.6});
 assert(!r.keyStain);
 pose(root,"recovery",.3,{outcome:"blocked",duration:1.6});
 assert(!r.keyStain);
 pose(root,"recovery",.3);
 const key=r.chain.quaternion.toArray().slice(),tint=Array.from(r.keyStain.tint.array);
 poseGhost(root,{...base,frozen:true,attack:{phase:"recovery",outcome:"hit",duration:3.5,remaining:.1}},.12,2);
 assert.deepEqual(r.chain.quaternion.toArray(),key);assert.deepEqual(Array.from(r.keyStain.tint.array),tint);
});
