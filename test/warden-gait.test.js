import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {sampleWardenStep} from "../src/warden-gait.js";
import {newGame,step, RULES, stateFor} from "../src/game.js";
import {botSpeed,botChaseSpeed, GHOST_PROFILES} from "../src/hunt-tuning.js";
import {walkingDistance,waypoint} from "../src/floor.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
test("Warden walk/run/back/strafe are planted distance-driven cycles, with no floor penetration or stretched bones",()=>{
 for(const speed of [1.3,3.65,5.8])for(const [dx,dz] of [[0,1],[0,-1],[1,0]]){
  const model=makeGhostModel(mats,"warden"),r=model.userData.rig;
  let prev=[],contacts=0;
  for(let i=0;i<150;i++){
   model.position.x+=speed/60*dx;model.position.z+=speed/60*dz;
   poseGhost(model,{active:true,moving:speed,motionX:speed*dx,motionZ:speed*dz},1/60,i/60);
   model.updateMatrixWorld(true);
   if(i<55)continue;
   for(let j=0;j<2;j++){
    const l=r.legs[j],f=sampleWardenStep(r.gait.phase+j*.5,r.gait.speed),at=l.foot.getWorldPosition(new T.Vector3());
    const sole=new T.Box3().setFromObject(l.foot,true);
    assert(sole.min.y>-.015,"shoe below floor");
    assert(l.knee.rotation.x>=0&&l.knee.rotation.x<1.9);
    assert.equal(l.knee.position.length(),l.upperLen);
    assert.equal(l.foot.position.length(),l.lowerLen);
    const contact=f.contact&&Math.abs(f.roll)<.03;
    if(contact){contacts++;assert(sole.min.y<.023,"planted sole floats");
      if(prev[j]?.contact)assert(Math.hypot(at.x-prev[j].x,at.z-prev[j].z)<.012,"planted foot slid");}
    prev[j]={x:at.x,z:at.z,contact};
   }
   assert(new T.Box3().setFromObject(r.skirt,true).min.y>-.015,"cloth below floor");
  }
  assert(contacts>35);
  assert(Math.abs(model.position.x-speed*150/60*dx)<1e-8);
  assert(Math.abs(model.position.z-speed*150/60*dz)<1e-8);
 }
});
test("Warden rig blends start, turn, run, stop, stun and attack; never mutates root or reallocates cloth",()=>{
 const model=makeGhostModel(mats,"warden"),r=model.userData.rig;
 const cloth=r.gait.cloth.map(c=>c.attr.array);
 const root=model.position.clone();
 const sequence=[{moving:0},{moving:3.65,motionX:0,motionZ:3.65},{moving:5.8,motionX:5.8,motionZ:0},{moving:3.65,motionX:0,motionZ:-3.65},{moving:0},{stun:3},{windup:.4}];
 for(const s of sequence){
  for(let i=0;i<45;i++){poseGhost(model,{active:true,...s},1/30,i/30);model.updateMatrixWorld(true);}
  assert(model.position.equals(root));
  assert(r.chain.getWorldQuaternion(new T.Quaternion()).toArray().every(Number.isFinite));
  assert(Math.abs(r.gait.pendulumX)<=.22&&Math.abs(r.gait.pendulumZ)<=.18);
  for(let i=0;i<cloth.length;i++)assert.equal(r.gait.cloth[i].attr.array,cloth[i]);
  assert(r.gait.cloth.every(c=>c.attr.array.every(Number.isFinite)));
 }
 assert(r.gait.weight<.01&&r.gait.speed<.01);
});
test("all ghost types and difficulty settings outrun ordinary humans while moving, with measured host motion",()=>{
 assert(RULES.ghostSpeed>RULES.walk&&RULES.ghostSprint>RULES.sprint);
 for(const type of ["warden","doll","blackout"])for(const run of [false,true]){
  const game=newGame([0,1],{ghostSlot:1,ghostType:type});
  Object.assign(game.players[0],{floor:3,x:14.2,z:-4,light:false,job:"runner",power:0});
  Object.assign(game.ghost,{floor:3,x:0,z:-4,active:true,delay:0,stun:0,frozen:false});
  const command={yaw:0,pitch:0,forward:1,right:0,run,light:false};
  step(game,{0:{...command},1:{...command}},.025);
  assert(game.ghost.motion>game.players[0].motion);
  assert(Math.abs(game.ghost.motionZ+game.ghost.motion)<1e-7);
  assert.equal(stateFor(game,1).ghost.motionZ,game.ghost.motionZ);
 }
 for(const difficulty of Object.keys(GHOST_PROFILES)){
   const g=newGame([0,1],{difficulty});
   assert(botSpeed(g)>RULES.walk);
   g.ghost.trail={x:0,z:-5,floor:3,ttl:2};
   assert(botChaseSpeed(g)>RULES.sprint);
 }
});
test("route finds a legal local corner after sliding past bed edge",()=>{
 const at={x:18.165183716863854,z:-.4393800514},goal={x:18.2,z:-3.65};
 assert(waypoint(at,goal));assert(Number.isFinite(walkingDistance(at,goal)));
});
test("Warden closes a sprinting survivor gap, but capture still requires a valid timed hit",()=>{
 const game=newGame([0,1],{ghostSlot:1,ghostType:"warden"});
 const p=game.players[0],g=game.ghost;
 Object.assign(p,{x:0,z:-10,floor:3,job:"runner",power:0,shield:0,light:false});
 Object.assign(g,{x:0,z:-7,floor:3,active:true,delay:0,stun:0,frozen:false});
 const run={yaw:0,pitch:0,forward:1,right:0,run:true,light:false};
 for(let i=0;i<60;i++)step(game,{0:{...run},1:{...run}},.025);
 assert(Math.hypot(p.x-g.x,p.z-g.z)<1.5,"hunter must close initial 3 m gap");
 assert.equal(g.catches,0,"contact alone cannot capture");
 const still={...run,forward:0,run:false};
 step(game,{0:{...still},1:{...still,attack:true}},.025);
 for(let i=0;i<26;i++)step(game,{0:{...still},1:{...still}},.025);
 assert.equal(g.catches,1,"valid windup and impact captures when target remains in reach");
});

test("closed dress remains continuous from every side and both visible boot cuffs stay tucked inside the hem",()=>{
 const clothMat=new T.MeshBasicMaterial({side:T.DoubleSide});
 const ray=new T.Raycaster(),pt=new T.Vector3(),local=new T.Vector3(),dir=new T.Vector3();
 const dirs=[[0,1],[0,-1],[1,0],[-1,0],[Math.SQRT1_2,Math.SQRT1_2]];
 for(const speed of [1.3,3.65,5.8])for(const [dx,dz] of dirs){
   const model=makeGhostModel({plain:clothMat,neon:mats.neon},"warden"),r=model.userData.rig;
   const skirt=r.skirt.children[0];
   const cuffs=r.gait.boots.map(c=>c.attr.array);
   for(let i=0;i<112;i++){
     poseGhost(model,{active:true,moving:speed,motionX:speed*dx,motionZ:speed*dz},1/60,i/60);
     if(i<36||i%4)continue;
     model.updateMatrixWorld(true);skirt.geometry.computeBoundingSphere();
     // No split seam/panel opening from any camera direction at the knee
     // and lower skirt. The top ends of both cuffs are concealed.
     for(const y of [-.51,-.86])for(let a=0;a<16;a++){
       const angle=a*Math.PI/8;
       pt.set(0,y,0);r.skirt.localToWorld(pt);
       dir.set(Math.sin(angle),0,Math.cos(angle)).transformDirection(r.skirt.matrixWorld);
       ray.set(pt,dir);ray.far=1;
       assert(ray.intersectObject(skirt).length>0,"open skirt seam");
     }
     for(let j=0;j<r.legs.length;j++){
       const l=r.legs[j],cuff=r.gait.boots[j];
       for(const [x,z] of [[0,0],[.020,0],[-.020,0],[0,.020],[0,-.020]]){
         pt.copy(cuff.top);pt.x+=x;pt.z+=z;l.foot.localToWorld(pt);
         local.copy(pt);r.skirt.worldToLocal(local);
         dir.set(local.x,0,local.z).normalize().transformDirection(r.skirt.matrixWorld);
         ray.set(pt,dir);ray.far=1;
         assert(ray.intersectObject(skirt).length>0,"boot cuff must overlap the opaque hem, not detach or project through cloth");
       }
       assert.equal(cuff.attr.array,cuffs[j]);
       assert(cuff.attr.array.every(Number.isFinite));
     }
   }
 }
 clothMat.dispose();
});
