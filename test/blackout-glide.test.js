import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {HUNTER_FAST_GAIT} from "../src/movement-speeds.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.ShaderMaterial({uniforms:{glowGain:{value:1}}})};
const directions=[[0,1],[0,-1],[1,0],[-1,0],[Math.SQRT1_2,Math.SQRT1_2]];
const bounds=root=>{root.updateMatrixWorld(true);return new T.Box3().setFromObject(root,true);};

test("Blackout's smoke trails the real travel direction at glide and sprint speeds without floor penetration",()=>{
 for(const speed of [1.3,3.65,5.8])for(const [dx,dz] of directions){
   const root=makeGhostModel(mats,"blackout"),r=root.userData.rig;
   const arrays=r.blackoutGlide.cloth.map(c=>c.attr.array);
   let min=Infinity,max=-Infinity,shapes=new Set();
   const tip=r.blackoutGlide.cloth[0];let tipIndex=0;for(let j=3;j<tip.base.length;j+=3)if(tip.base[j+1]<tip.base[tipIndex+1])tipIndex=j;
   for(let i=0;i<150;i++){
     root.position.x+=dx*speed/60;root.position.z+=dz*speed/60;
     poseGhost(root,{active:true,moving:speed,motionX:dx*speed,motionZ:dz*speed,modelYaw:0},1/60,i/60);
     if(i<45)continue;
     const box=bounds(root),g=r.blackoutGlide;
     min=Math.min(min,box.min.y);max=Math.max(max,box.max.y);
     assert(g.tailX*dx+g.tailZ*dz<-.045,"smoke should trail opposing motion, not player facing");
     assert(g.localX*dx+g.localZ*dz>0,"body leans into actual motion");
     shapes.add(tip.attr.array[tipIndex].toFixed(3));
   }
   assert(min>.07&&max<2.65,`airborne rig vertical bounds ${min} ${max}`);
   assert(shapes.size>15,"continuous smoke deformation");
   assert(r.blackoutGlide.cloth.every((c,i)=>c.attr.array===arrays[i]&&c.attr.array.every(Number.isFinite)));
   assert(Math.abs(root.position.x-speed*150/60*dx)<1e-8&&Math.abs(root.position.z-speed*150/60*dz)<1e-8);
   assert.equal(r.legs.length,0,"do not invent footsteps or a human gait");
 }
});

test("Blackout keeps the old world-space wake during a fast ninety degree pivot, then settles and freezes exactly",()=>{
 const root=makeGhostModel(mats,"blackout"),r=root.userData.rig;
 for(let i=0;i<100;i++)poseGhost(root,{active:true,moving:HUNTER_FAST_GAIT,motionX:0,motionZ:HUNTER_FAST_GAIT,modelYaw:0},1/60,i/60);
 const g=r.blackoutGlide,oldWake=g.wakeVZ;
 assert(oldWake>5);
 root.rotation.y=Math.PI/2;poseGhost(root,{active:true,moving:HUNTER_FAST_GAIT,motionX:HUNTER_FAST_GAIT,motionZ:0,modelYaw:Math.PI/2},1/60,2);
 assert(g.wakeVZ>oldWake*.85&&g.wakeVX<1,"smoke retains the old world path at the pivot");
 for(let i=0;i<120;i++)poseGhost(root,{active:true,moving:HUNTER_FAST_GAIT,motionX:HUNTER_FAST_GAIT,motionZ:0,modelYaw:Math.PI/2},1/60,2+i/60);
 assert(g.tailZ<-.35&&Math.abs(g.tailX)<.025);
 for(let i=0;i<150;i++)poseGhost(root,{active:true,moving:0,motionX:0,motionZ:0,modelYaw:Math.PI/2},1/60,4+i/60);
 assert(Math.hypot(g.tailX,g.tailZ)<.01,"wake settles after braking");
 assert(bounds(root).min.y>.07);
 const before=g.cloth.map(c=>Array.from(c.attr.array)),pose=()=>{const out=[];root.traverse(o=>out.push(...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()));return out;};
 const transforms=pose(),gain=r.glowGain.value;
 poseGhost(root,{active:true,frozen:true,moving:HUNTER_FAST_GAIT,motionX:0,motionZ:HUNTER_FAST_GAIT,windup:.4,power:2},.12,10);
 assert.deepEqual(g.cloth.map(c=>Array.from(c.attr.array)),before);
 assert.deepEqual(pose(),transforms);assert.equal(r.glowGain.value,gain);
});

test("Blackout attack, cloak feedback and stun blend without detaching the claws or rebuilding geometry",()=>{
 const root=makeGhostModel(mats,"blackout"),r=root.userData.rig;const arm=r.arms[0],g=r.blackoutGlide;
 const geos=[];root.traverse(o=>{if(o.isMesh)geos.push(o.geometry);});
 const start=arm.fingers.rotation.x;
 for(let i=0;i<80;i++)poseGhost(root,{active:true,moving:5.8,motionX:0,motionZ:5.8,attack:{phase:"strike"},power:2},1/60,i/60);
 assert(arm.fingers.rotation.x>start+.25,"claws curl on real strike");
 assert(r.glowGain.value>1);assert.equal(arm.fingers.parent,arm.wrist);
 for(let i=0;i<120;i++)poseGhost(root,{active:true,moving:5.8,motionX:0,motionZ:5.8,stun:2},1/60,2+i/60);
 assert(g.speed<.02&&Math.hypot(g.tailX,g.tailZ)<.01);
 assert(bounds(root).min.y>.07);const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry);});assert.deepEqual(after,geos);
});
