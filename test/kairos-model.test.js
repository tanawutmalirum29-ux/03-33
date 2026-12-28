import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeHuman,poseHuman} from "../src/human-models.js";
import {patterns} from "../src/survivors/patterns.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};

test("Kairos is an independent human rig with tailored coat, original face and pocket watch",()=>{
 const root=makeHuman(mats,"kairos"),r=root.userData.rig;
 assert.equal(root.name,"kairos");
 assert.equal(r.job,"kairos");
 assert.equal(r.p.stature,1.79);
 assert.notEqual(patterns.kairos.torso,patterns.magician.torso);
 assert.notEqual(r.p.shirt,patterns.runner.shirt);
 const watch=root.getObjectByName("temporal-pocket-watch");
 assert.equal(watch.parent,r.spine);
 assert(watch.children.some(o=>o.isMesh));
 assert.equal(r.limbs.length,2);
 for(const l of r.limbs)for(const joint of ["thigh","knee","ankle","shoulder","upper","elbow","wrist","fingers","thumb"])assert(l[joint],"missing "+joint);
 const bounds=new T.Box3().setFromObject(root,true);
 assert(bounds.max.y>1.70&&bounds.max.y<1.88);
 assert(Math.abs(bounds.min.y)<.02);
});

test("Kairos follows live walk, sprint, crouch, fall, interaction and vault poses without allocating new geometry",()=>{
 const root=makeHuman(mats,"kairos"),r=root.userData.rig;
 const geometries=new Set();
 root.traverse(o=>{if(o.isMesh)geometries.add(o.geometry);});
 const steady={moving:0,light:true,yaw:.2,pitch:.1};
 const states=[steady,{...steady,moving:3.8,motionX:0,motionZ:3.8},
  {...steady,moving:6.08,motionX:0,motionZ:6.08,running:true},
  {...steady,crouch:true,moving:.6},{...steady,downed:true,hurt:1},
  {...steady,action:"dormCable",actionProgress:.5},
  {...steady,rescuing:true,action:"rescue",actionProgress:.5},
  {...steady,vault:{duration:1,remaining:.5,sill:.85,crest:.5,edge:0,yaw:0}}];
 for(const [i,s] of states.entries()){
   for(let t=0;t<10;t++)poseHuman(root,s,.016,i+t*.016);
   root.updateMatrixWorld(true);
   const bb=new T.Box3().setFromObject(root,true);
   assert([bb.min.x,bb.min.y,bb.min.z,bb.max.x,bb.max.y,bb.max.z].every(Number.isFinite));
   root.traverse(o=>{if(o.isMesh)assert(geometries.has(o.geometry));});
   assert.equal(root.getObjectByName("temporal-pocket-watch").parent,r.spine);
   for(const l of r.limbs)assert(Number.isFinite(l.knee.rotation.x)&&Number.isFinite(l.elbow.rotation.x));
 }
});
