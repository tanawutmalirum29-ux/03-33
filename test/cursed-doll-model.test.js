import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { makeGhostModel,poseGhost } from "../src/ghost-models.js";
import {createCursedDollProps} from "../src/cursed-doll-visual.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
test("possessed doll has a distinct ceramic rig and a budgeted gait/strike/wipe",()=>{
 const root=makeGhostModel(mats,"cursedDoll"),r=root.userData.rig;
 assert.equal(r.type,"cursedDoll");assert.equal(root.name,"cursedDoll");
 assert.equal(r.arms.length,2);assert.equal(r.legs.length,2);
 const parts=[];let triangles=0;
 root.traverse(o=>{if(!o.isMesh)return;parts.push(o.geometry);triangles+=o.geometry.index.count/3;for(const attr of ["position","normal","tint"])assert(o.geometry.attributes[attr].array.every(Number.isFinite));});
 assert(parts.length<=24&&triangles<30000);
 const b=new T.Box3().setFromObject(root,true);assert(b.min.y>-.03&&b.max.y>1&&b.max.y<1.4);
 const base={active:true,type:"cursedDoll",moving:0};
 poseGhost(root,base,.1,0);
 const idle=r.arms.map(a=>a.shoulder.rotation.x);
 poseGhost(root,{...base,attack:{phase:"windup",remaining:.04}},.1,.3);
 const wind=r.arms.map(a=>a.elbow.rotation.x);
 assert(wind.some(x=>x<-1));
 poseGhost(root,{...base,attack:{phase:"strike",remaining:.01}},.1,.5);
 assert(r.arms.every((a,i)=>a.shoulder.rotation.x<idle[i]-1));
 poseGhost(root,{...base,attack:{phase:"recovery",outcome:"hit",duration:2.8,remaining:1.5}},.1,1);
 const wipe=r.arms.map(a=>a.elbow.rotation.x);
 poseGhost(root,{...base,attack:{phase:"recovery",outcome:"miss",duration:1.5,remaining:.2}},.1,1);
 assert(r.arms.some((a,i)=>Math.abs(a.elbow.rotation.x-wipe[i])>.5));
 poseGhost(root,{...base,cursedSwapSeq:1},.016,2);poseGhost(root,{...base,cursedSwapSeq:2},.016,2.016);
 assert(r.swapFX>0);assert(root.position.length()===0);
 const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry);});assert.deepEqual(after,parts);
});
test("static placed markers render same-floor only at authoritative positions, share idle geometry and hide on other floors",()=>{
 const scene=new T.Scene(),fx=createCursedDollProps(scene,mats);
 const markers=[{id:"0:1",floor:3,x:2,z:4,yaw:.7},{id:"0:2",floor:3,x:8,z:2,yaw:0},{id:"1:1",floor:2,x:0,z:0,yaw:0}];
 fx.update(markers,{floor:3});
 const visible=fx.group.children.filter(x=>x.visible);assert.equal(visible.length,2);
 assert.equal(visible[0].position.x,2);assert.equal(visible[0].position.z,4);assert.equal(visible[0].rotation.y,.7);
 assert.equal(visible[0].children[0].geometry,visible[1].children[0].geometry);
 assert(!visible[0].userData.rig);
 fx.update([{...markers[0],x:9,z:5}],{floor:3});assert.equal(fx.group.children[0].position.x,9);
 assert.equal(fx.group.children.filter(x=>x.visible).length,1);
 fx.update(markers,{floor:4});assert(!fx.group.visible);
 fx.hide();assert(!fx.group.visible);
});

test("the left stump carries four tines, only a damaging hit stains them and both ends animate on the same clock",()=>{
 const root=makeGhostModel(mats,"cursedDoll"),r=root.userData.rig;
 assert(!root.getObjectByName("wrist.L"));
 assert.equal(r.weapon.parent,r.arms[1].elbow);
 assert.equal(r.stains.parent,r.weapon);assert(r.arms[0].fingers);
 const pose=state=>poseGhost(root,{type:"cursedDoll",active:true,...state},.05,1);
 for(const outcome of ["hit","miss","blocked","interrupted"]){
   pose({attack:{phase:"recovery",outcome,duration:2.8,remaining:2.71}});
   assert.equal(r.stains.visible,outcome==="hit");assert.equal(r.drops.visible,outcome==="hit");
 }
 pose({attack:{phase:"recovery",outcome:"hit",duration:2.8,remaining:.3}});
 assert(!r.stains.visible&&!r.drops.visible);
 const fx=createCursedDollProps(new T.Scene(),mats),viewer={floor:3};
 const marks=[1,2].map(id=>({id:"1:"+id,x:id,z:0,yaw:0,floor:3}));
 fx.update(marks,viewer);
 const [a,b]=fx.group.children;
 for(const remaining of [.87,.5,.12]){
   pose({cursedSwapRemaining:remaining});
   fx.update([{...marks[0],swapRemaining:remaining},marks[1]],viewer);
   const rig=a.children.find(c=>c.userData.rig).userData.rig;
   assert(!a.children[0].visible&&b.children[0].visible);
   assert(rig.binding.visible&&r.binding.visible);
   assert.equal(rig.motion.position.y,r.motion.position.y);
   assert.equal(rig.motion.rotation.y,-r.motion.rotation.y);
 }
 fx.update(marks,viewer);pose({stun:1});
 assert(!r.binding.visible&&a.children[0].visible&&a.children.every(c=>c.isMesh||!c.visible));
});
