import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {jobs,ghosts} from "../src/abilities.js";
import {makeHuman,poseHuman} from "../src/human-models.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {ROMAN_WALL as R,vaultLift,vaultPhase} from "../src/roman-wall-geometry.js";
import {breakBeat,obstacleYaw} from "../src/break-pose.js";
import {createObstacleArms} from "../src/hunter-obstacle.js";
import {foldingPallet} from "../src/chase-visual.js";
import {smoothRoundActor} from "../src/hunter-life-presentation.js";

const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial(),wood:new T.MeshBasicMaterial()};
const pos=o=>o.getWorldPosition(new T.Vector3());
function traversal(t,sill,hunter,from=.85){
 const duration=hunter?R.hunterVault:R.humanVault;
 return Object.freeze({wallId:1,fromX:0,fromZ:-from,toX:0,toZ:.85,crest:from/(from+.85),
  edge:0,sill,duration,remaining:duration*(1-t)});
}
const striking=(type,t,reach=.85)=>({type,active:true,floor:1,x:0,z:-reach,
 breakWall:Object.freeze({id:3,reach,bearing:0,yaw:.83,duration:R.breakTime,remaining:R.breakTime*(1-t)})});

test("the crest is at the actual crossing, including a short takeoff and a broken sill",()=>{
 for(const from of [.36,.85,1.24]){
  const v=traversal(0,.65,false,from),state={vault:traversal(v.crest,.65,false,from)};
  assert(Math.abs(vaultPhase(state)-.5)<1e-8);
  assert(Math.abs(vaultLift(state)-.42)<1e-8);
  for(const t of [0,1])assert.equal(vaultLift({vault:traversal(t,.65,false,from)}),0);
 }
});

// Use the hem in the original sewing pattern. A rigid rotation puts
// its front edge near the waist, while a frozen panel stays at rest.
function checkDrape(r,id){
 const panel=r.cloth||r.dollGait?.cloth[0];
 const attr=panel.position||panel.attr;
 let bottom=Infinity,low=Infinity,high=-Infinity;
 for(let i=0;i<attr.count;i++)bottom=Math.min(bottom,panel.base[i*3+1]);
 for(let i=0;i<attr.count;i++){
  if(panel.base[i*3+1]>bottom+.012)continue;
  low=Math.min(low,attr.getY(i));high=Math.max(high,attr.getY(i));
 }
 assert(low>bottom+.025,"the cloth follows the knees");
 assert(high-low>.025,"the hem slopes across the lap");
 assert(high<(id==="novice"?-.32:-.09),"the hem falls below the lap");
}

for(const id of [...Object.keys(jobs),...Object.keys(ghosts)]){
 test(id+" braces, clears the rail and lands on the original skeleton",()=>{
  const hunter=!!ghosts[id],model=hunter?makeGhostModel(mats,id):makeHuman(mats,id);
  const r=model.userData.rig,legs=r.limbs||r.legs,arms=r.limbs||r.arms;
  const pose=hunter?poseGhost:poseHuman,geo=[];
  model.traverse(o=>{if(o.isMesh)geo.push(o.geometry);});
  const lengths=legs.map(l=>[l.knee.position.length(),(l.foot||l.ankle).position.length()]);
  for(const sill of [.65,.85,1.05]){
   for(let i=0;i<=32;i++){
    const t=i/32,vault=traversal(t,sill,hunter);
    const state=Object.freeze({active:true,...(hunter?{type:id}:{job:id}),vault});
    const root=new T.Vector3(0,vaultLift(state),1.7*t-.85);
    model.position.copy(root);pose(model,state,vault.duration/32,t*vault.duration);
    model.updateMatrixWorld(true);
    assert(model.position.equals(root));assert.equal(model.rotation.y,0);
    assert(pos(r.head).toArray().every(Number.isFinite));
    if(i===8&&id!=="blackout"){
     const d=arms.filter(a=>a.wrist).map(a=>pos(a.wrist)).map(p=>Math.hypot(p.z,p.y-sill-.052));
     assert(Math.min(...d)<.12,"plant on actual sill "+sill+" at "+d);
    }
    if(i===16){
     assert(pos(r.pelvis).y>sill+.28);
     if(["medic","novice","blind","doll","warden"].includes(id)){
      assert(pos(legs[0].knee).distanceTo(pos(legs[1].knee))<.25,"gathered knees");
      if(id!=="warden")checkDrape(r,id);
     }
     if(r.photoCamera){
      const chest=r.spine.worldToLocal(pos(r.photoCamera));
      assert(Math.abs(chest.z-.157)<.001,"camera follows the folded torso");
     }
     if(sill<1)assert(pos(r.head).y<2.4,"lintel clearance");
     if(id==="blackout")assert(r.smoke.every(p=>p.scale.y<.65));
    }
    for(const l of legs){
     const ankle=pos(l.foot||l.ankle);
     if(i===16)assert(ankle.y>sill+.07,"ankle over rail");
     assert(ankle.y>-.012,"no foot under floor");
     if(i===32)assert(ankle.y<.15,"landed");
    }
   }
  }
  pose(model,{active:true,type:id},0,0);
  if(id==="blackout")assert(r.smoke.every(p=>p.scale.y===1));
  assert.deepEqual(legs.map(l=>[l.knee.position.length(),(l.foot||l.ankle).position.length()]),lengths);
  model.traverse(o=>{if(o.isMesh)assert.equal(o.geometry,geo.shift());});
  assert.equal(geo.length,0);
 });
}

const impacts={warden:[.37,.88],doll:[.26,.46,.86],blackout:[.42,.85],
 cursedDoll:[.21,.39,.57,.88],shadow:[.28,.55,.87],malphas:[.32,.81],velcross:[.31,.84],osman:[.34,.86]};
function impactPoint(r,index){
 const tip=new T.Vector3();
 if(r.keys)return r.keys.localToWorld(tip.set(0,-.157,0));
 if(r.syringe)return r.syringe.localToWorld(tip.set(0,-.232,0));
 if(r.weapon)return r.weapon.localToWorld(tip.set(0,-.217,0));
 if(r.slide)return r.slide.localToWorld(tip.set(0,-.302,0));
 if(r.blade)return r.blade.localToWorld(tip.set(0,-.33,.012));
 return r.arms[index%2].wrist.localToWorld(tip.set(0,-.18,0));
}
for(const type of Object.keys(ghosts)){
 test(type+" contacts the correct plank, without moving the hitbox or leaving the prop behind",()=>{
  const model=makeGhostModel(mats,type),r=model.userData.rig;
  const scene=new T.Scene(),view=createObstacleArms(scene);scene.add(model);
  for(const [index,t] of impacts[type].entries()){
   const s=striking(type,t),beat=breakBeat(s);
   assert.equal(beat.index,index);assert(beat.hit>.999);
   assert(Math.abs(obstacleYaw(s,0))<.001);
   poseGhost(model,s,0,t*R.breakTime);
   model.updateMatrixWorld(true);
   const hit=impactPoint(r,index);
   assert(Math.abs(hit.z-s.breakWall.reach)<.052,"contact depth "+hit.z);
   assert(Math.abs(hit.y-(type==="cursedDoll"&&!beat.last?.60:.96))<.112,"contact height "+hit.y);
   assert.equal(model.position.length(),0);
   view.show(r);scene.updateMatrixWorld(true);
   const group=scene.getObjectByName("obstacle-arms");
   assert(group.visible);
   const real=r.arms[0].shoulder.children.find(c=>c.isMesh);
   const copy=group.children.find(c=>c.geometry===real.geometry);
   assert(copy.matrixWorld.equals(real.matrixWorld));
   assert(!group.children.some(c=>c.geometry===r.head.children.find(h=>h.isMesh)?.geometry));
   view.hide();assert(!group.visible);
  }
  for(const depth of [.35,1.25])for(const t of [.05,.31,.64,.88,.96]){
   const s=striking(type,t,depth);
   poseGhost(model,s,.1,t*R.breakTime);model.updateMatrixWorld(true);
   model.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
  }
  assert.equal(breakBeat({...striking(type,.5),stun:1}),null);
  poseGhost(model,{type,active:true},0,0);
  assert.equal(model.position.length(),0);
 });
}

test("remote break clocks interpolate, cancel and restart without replaying a swing",()=>{
 const a=striking("warden",.25),b=striking("warden",.5);
 const c=smoothRoundActor(a,b,.5);
 assert.equal(c.breakWall.remaining,R.breakTime*.625);
 assert.equal(smoothRoundActor(b,a,.5).breakWall.remaining,a.breakWall.remaining);
 const stop={...b};delete stop.breakWall;
 assert(!smoothRoundActor(b,stop,.5).breakWall);
 assert.equal(a.breakWall.remaining,R.breakTime*.75);
});

test("a hit flexes the board, cancellation restores it, and debris falls only after confirmation",()=>{
 const model=foldingPallet({axis:"x",x:0,z:0,width:1.45,code:"P",floor:1},mats);
 const [rail,debris,chips]=model.children.filter(o=>o.isGroup);
 const sync=model.userData.sync,down={remaining:0},broken={broken:true};
 sync(down,striking("warden",.39));
 assert(chips.visible&&rail.visible&&!debris.visible);
 const matrix=new T.Matrix4(),size=new T.Vector3();
 const flecks=chips.children[0];
 for(let i=0;i<flecks.count;i++){
  flecks.getMatrixAt(i,matrix);size.setFromMatrixScale(matrix);
  assert(size.x>0&&size.x<.01&&size.y<.09&&size.z<.01,"wood splinters stay small");
 }
 assert(Math.abs(rail.rotation.y)>.001);
 sync(down);
 assert(!chips.visible&&rail.visible&&!debris.visible);
 assert.equal(Math.abs(rail.rotation.y),0);
 sync(broken,null,.025);
 assert(!rail.visible&&debris.visible);
 const batch=debris.children[0];
 const elevation=()=>{batch.getMatrixAt(2,matrix);return matrix.elements[13];};
 assert(elevation()>.9);
 for(let i=0;i<batch.count;i++){
  batch.getMatrixAt(i,matrix);size.setFromMatrixScale(matrix);
  assert(size.x>.2&&size.x<.35&&size.y<.04&&size.z<.10,"broken rails keep their thickness");
 }
 sync(broken,null,1);
 assert(elevation()<.1);
 sync(down);sync(broken,null,.01,5);
 assert(elevation()<.1,"entering another world does not replay the collapse");
});
