import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {sampleDollStep} from "../src/doll-gait.js";
const mats={plain:new T.MeshBasicMaterial({side:T.DoubleSide}),neon:new T.MeshBasicMaterial()};
const directions=[[0,1],[0,-1],[1,0],[-1,0],[Math.SQRT1_2,Math.SQRT1_2]];

test("nurse's asymmetric stride plants each shoe during forward/back/side/diagonal motion without knee stretch or floor intersection",()=>{
 for(const speed of [1.3,3.65,5.8])for(const [dx,dz] of directions){
  const root=makeGhostModel(mats,"doll"),r=root.userData.rig;let prev=[],contacts=0,headRoll=new Set();
  for(let i=0;i<150;i++){
   root.position.x+=speed/60*dx;root.position.z+=speed/60*dz;
   poseGhost(root,{active:true,moving:speed,motionX:speed*dx,motionZ:speed*dz},1/60,i/60);root.updateMatrixWorld(true);
   if(i<55)continue;
   for(let j=0;j<2;j++){
    const l=r.legs[j],f=sampleDollStep(r.dollGait.phase+j*.5,r.dollGait.speed,j);
    const at=l.foot.getWorldPosition(new T.Vector3()),sole=new T.Box3().setFromObject(l.foot,true);
    assert(sole.min.y>-.012,"shoe penetrates floor");
    assert(l.knee.rotation.x>=0&&l.knee.rotation.x<1.95,"joint angle");
    assert.equal(l.knee.position.length(),l.upperLen);assert.equal(l.foot.position.length(),l.lowerLen);
    const contact=f.contact&&Math.abs(f.roll)<.03;
    if(contact){contacts++;assert(sole.min.y<.024,"planted foot floats");
     if(prev[j]?.contact)assert(Math.hypot(at.x-prev[j].x,at.z-prev[j].z)<.012,"planted foot slipped");}
    prev[j]={x:at.x,z:at.z,contact};
   }
   headRoll.add(r.head.rotation.z.toFixed(2));
   assert(new T.Box3().setFromObject(r.skirt,true).min.y>.40);
  }
  assert(contacts>36);assert(headRoll.size>=5);
  assert(Math.abs(root.position.x-speed*150/60*dx)<1e-8);assert(Math.abs(root.position.z-speed*150/60*dz)<1e-8);
 }
 assert.notEqual(sampleDollStep(.2,3.65,0).duty,sampleDollStep(.2,3.65,1).duty);
});

test("nurse pockets and dress stay continuous and enclose the upper thighs in five travel directions at each speed",()=>{
 const ray=new T.Raycaster(),pt=new T.Vector3(),local=new T.Vector3(),dir=new T.Vector3();
 for(const speed of [1.3,3.65,5.8])for(const [dx,dz] of directions){
  const root=makeGhostModel(mats,"doll"),r=root.userData.rig,skirt=r.skirt.children[0];
  for(let i=0;i<160;i++){
   poseGhost(root,{active:true,moving:speed,motionX:dx*speed,motionZ:dz*speed},1/60,i/60);
   if(i<50||i%2)continue;root.updateMatrixWorld(true);skirt.geometry.computeBoundingSphere();
   for(const l of r.legs)for(const depth of [.09,.16,.21]){
    pt.set(0,-depth,0);l.hip.localToWorld(pt);local.copy(pt);r.skirt.worldToLocal(local);
    if(local.y<-.245)continue;
    dir.set(local.x,0,local.z).normalize();if(!dir.lengthSq())dir.set(0,0,1);
    local.addScaledVector(dir,.035);pt.copy(local);r.skirt.localToWorld(pt);
    dir.transformDirection(r.skirt.matrixWorld);ray.set(pt,dir);ray.far=1;
    assert(ray.intersectObject(skirt).length>0,"thigh escapes through covered skirt above hem");
   }
   for(let a=0;a<12;a++){
    const theta=a*Math.PI/6+.017; // avoid exact triangle-edge precision at the sewn seam
    pt.set(0,-.16,0);r.skirt.localToWorld(pt);
    dir.set(Math.sin(theta),0,Math.cos(theta)).transformDirection(r.skirt.matrixWorld);
    ray.set(pt,dir);ray.far=1;assert(ray.intersectObject(skirt).length>0,"open dress seam");
   }
  }
 }
});

test("nurse changes pace and direction, keeps prop attached and bent fingers toward grip; frozen pose includes cloth, stun settles",()=>{
 const root=makeGhostModel(mats,"doll"),r=root.userData.rig;
 const skirt=r.dollGait.cloth.map(c=>c.attr.array);
 const initial=root.position.clone(),anchor=r.syringe.position.clone();
 for(const state of [{moving:0},{moving:3.65,motionX:0,motionZ:3.65},{moving:5.8,motionX:5.8,motionZ:0},{moving:3.65,motionX:0,motionZ:-3.65},{moving:5.8,motionX:-5.8,motionZ:0},{moving:0,windup:.4},{stun:3,moving:5.8},{moving:0}]){
  for(let i=0;i<60;i++){
   poseGhost(root,{active:true,...state,lookYaw:.25,lookPitch:.1},1/60,i/60);root.updateMatrixWorld(true);
   assert(root.position.equals(initial));assert(r.syringe.position.equals(anchor));assert.equal(r.syringe.parent,r.arms[0].wrist);
   assert(r.arms[0].fingers.rotation.x<0,"finger bend must close toward +Z palm and syringe");
   assert(r.dollGait.cloth.every((c,i)=>c.attr.array===skirt[i]&&c.attr.array.every(Number.isFinite)));
   for(const l of r.legs)assert(new T.Box3().setFromObject(l.foot,true).min.y>-.022);
  }
 }
 assert(r.dollGait.weight<.01&&r.dollGait.speed<.01);
 const pose=()=>{const a=[];root.traverse(o=>a.push(...o.position.toArray(),...o.quaternion.toArray()));return a;};
 const old=pose(),cloth=skirt.map(a=>Array.from(a));poseGhost(root,{active:true,frozen:true,moving:5.8},.12,10);
 assert.deepEqual(pose(),old);assert.deepEqual(skirt.map(a=>Array.from(a)),cloth);
});

test("rapid heading changes use a lifted replant rather than sliding a locked shoe or teleporting the swinging foot",()=>{
 const root=makeGhostModel(mats,"doll"),r=root.userData.rig;
 const maneuvers=[
   [0,0,0,1,30],[3.65,0,0,1,95],[3.65,Math.PI/2,1,0,65],
   [5.8,Math.PI/2,1,0,65],[5.8,Math.PI,0,-1,65],
   [3.65,Math.PI,0,1,65],[0,-.3,0,1,60],[3.65,-.3,1,0,60]
 ];
 let frame=0,last=[],replants=0,locked=0;
 for(const [speed,yaw,dx,dz,count] of maneuvers){
  for(let i=0;i<count;i++){
   root.position.x+=speed*dx/60;root.position.z+=speed*dz/60;root.rotation.y=yaw;
   poseGhost(root,{active:true,moving:speed,motionX:dx*speed,motionZ:dz*speed,modelYaw:yaw},1/60,frame++/60);root.updateMatrixWorld(true);
   const g=r.dollGait;
   for(let j=0;j<2;j++){
    const l=r.legs[j],f=sampleDollStep(g.phase+j*.5,g.speed,j);
    const at=l.foot.getWorldPosition(new T.Vector3()),foot=new T.Box3().setFromObject(l.foot,true);
    const contact=g.plants[j].locked&&f.contact&&Math.abs(f.roll)<.03;
    assert(foot.min.y>-.015,"turn caused foot penetration");
    if(g.plants[j].replant>0){replants++;assert(!g.plants[j].locked);}
    if(last[j]){
      const jump=Math.hypot(at.x-last[j].x,at.z-last[j].z);
      assert(jump<.32,"free foot jumped too far in one 60 Hz frame");
      if(last[j].contact&&contact){locked++;assert(jump<.012,"locked shoe slid during heading change");}
    }
    last[j]={x:at.x,z:at.z,contact};
   }
  }
 }
 assert(locked>100&&replants>0,"actual locks and emergency steps were exercised");
});

test("needle remains cradled in sculpted hand with visible contact, not embedded in fingers; quiet idle has intermittent head recoil",()=>{
 const root=makeGhostModel(mats,"doll"),r=root.userData.rig,arm=r.arms[0],f=arm.fingers.children.find(o=>o.isMesh);
 root.updateMatrixWorld(true);
 const v=new T.Vector3(),pos=f.geometry.attributes.position;let total=0,deep=0,contact=0;
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i);f.localToWorld(v);r.syringe.worldToLocal(v);
  if(v.y<-.067||v.y>.187)continue;
  const gap=Math.hypot(v.x,v.z)-.037;total++;
  if(gap<-.007)deep++;if(Math.abs(gap)<.003)contact++;
 }
 assert(total>500&&contact>60,"visible fingertips must contact the cylinder");
 assert(deep/total<.012,"fingers deeply intersect the cylinder rather than grip it");
 let idleRoll=new Set();for(let i=0;i<300;i++){
  poseGhost(root,{active:true,moving:0},1/60,i/60);idleRoll.add(r.head.rotation.z.toFixed(3));
 }
 assert(idleRoll.size>=8,"subtle intermittent idle motion remains");
 for(let i=0;i<180;i++)poseGhost(root,{active:true,moving:0,stun:3},1/60,i/60);
 assert(Math.abs(r.dollGait.jolt)<.001,"stunned neck should settle, not continue twitching");
});

test("standing nurse measures 1.82 m in shoes and cap and shares the costume atlas",()=>{
 const doll=new T.MeshBasicMaterial();
 const root=makeGhostModel({...mats,doll},"doll"),r=root.userData.rig;
 root.updateMatrixWorld(true);
 const head=new T.Box3().setFromObject(r.head,true);
 for(const {foot} of r.legs){
   const floor=new T.Box3().setFromObject(foot,true).min.y;
   assert(Math.abs(floor)<.002);
   assert(Math.abs(head.max.y-floor-1.82)<.005);
 }
 poseGhost(root,{active:true,hopeExtinguished:true,hopeEyesVisible:true,frozen:true},0,0);
 root.traverse(mesh=>{
   if(!mesh.isMesh)return;
   if(mesh.userData.hopeEye){
     assert.equal(mesh.parent,r.hopeEyes);
     assert(root.userData.ownedMaterials.includes(mesh.material));
     assert(mesh.material.isMeshBasicMaterial&&mesh.material.depthTest&&mesh.material.depthWrite);
   }else assert.equal(mesh.material,doll);
   const {uv,position}=mesh.geometry.attributes;
   assert.equal(uv.count,position.count);
   if(mesh.userData.hopeEye){
     // Untextured sphere seam UVs may extend beyond the atlas at the poles.
     assert.equal(mesh.material.map,null);
     assert(uv.array.every(Number.isFinite));
     assert(mesh.geometry.index.count/3<=128);
   }else assert(uv.array.every(n=>n>=0&&n<=1),mesh.name);
 });
});
