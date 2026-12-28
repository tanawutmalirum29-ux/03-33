import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {sampleDollStep} from "../src/doll-gait.js";
import {newGame} from "../src/game.js";
import {stunGhost} from "../src/abilities.js";
import {BASE_SPEED,HUNTER_FAST_GAIT} from "../src/movement-speeds.js";

const make=()=>makeGhostModel({plain:new T.MeshBasicMaterial()},"doll");
const move=(root,speed)=>poseGhost(root,{active:true,moving:speed,motionX:0,motionZ:speed},1/60);

test("doll lifts before swinging at a walk, then runs with flight, forward lean and a larger free-arm arc",()=>{
  const walk=sampleDollStep(0,BASE_SPEED);
  const lift=sampleDollStep(walk.duty+.18*(1-walk.duty),BASE_SPEED);
  assert(lift.raise>.08&&Math.abs(lift.z+walk.z)<1e-6);
  const root=make(),r=root.userData.rig;
  function cycle(speed){
    let air=0,lean=0,high=-Infinity,low=Infinity;
    for(let i=0;i<100;i++){
      move(root,speed);
      if(i<40)continue;
      if(r.dollGait.contacts.every(c=>!c))air++;
      lean+=r.spine.rotation.x;
      const arm=r.arms[1].shoulder.rotation.x;
      high=Math.max(high,arm);low=Math.min(low,arm);
    }
    return {air,lean:lean/60,arc:high-low};
  }
  const slow=cycle(BASE_SPEED),fast=cycle(HUNTER_FAST_GAIT);
  assert.equal(slow.air,0);assert(fast.air>0);
  assert(fast.lean>slow.lean+.15&&fast.arc>slow.arc*1.45);
});

test("stun kicks back, catches on one shoe, buckles and releases on the host countdown",()=>{
  const root=make(),r=root.userData.rig;
  for(const [seconds,perk,hz] of [[3,"lightborn",20],[3,null,60],[5,"lightborn",60],[5,null,120]]){
    const game=newGame([0,1],{ghostSlot:1,ghostType:"doll"}),g=game.ghost;
    game.installed=2;Object.assign(g,{active:true,delay:0,perk});
    for(let i=0;i<60;i++)move(root,HUNTER_FAST_GAIT);
    assert(stunGhost(game,seconds));
    const duration=g.stun;
    for(let i=1;i<=Math.ceil(duration*hz);i++){
      const age=i/hz;
      g.stun=Math.max(0,duration-age);
      poseGhost(root,{...g,moving:HUNTER_FAST_GAIT},1/hz,age);
      if(i===hz/10){
        assert(r.spine.rotation.x<-.18&&r.arms[1].shoulder.rotation.z>.88);
        assert(r.head.rotation.x<-.15);
      }
      if(i===hz/2){
        assert(r.pelvis.position.y<.8&&r.spine.rotation.x>.48);
        assert(r.head.rotation.z<-.3&&r.arms[1].wrist.rotation.x>.45);
        assert(r.legs.every(l=>l.knee.rotation.x>.85));
        root.updateMatrixWorld(true);
        const feet=r.legs.map(l=>l.foot.getWorldPosition(new T.Vector3()));
        assert(feet[0].z-feet[1].z>.12);
        for(const l of r.legs)assert(Math.abs(new T.Box3().setFromObject(l.foot,true).min.y)<.003);
        assert.equal(r.syringe.parent,r.arms[0].wrist);assert.equal(r.arms[0].link.position.length(),0);
      }
      if(g.stun>0&&g.stun<.07)assert(r.pelvis.position.y>.91);
    }
    assert.equal(r.dollGait.stun.age,0);
    assert(r.dollGait.weight>.07,"locomotion resumes immediately");
  }
});

test("hair tips and hem lag a stop, keep the mask, cap and belt rigid, freeze exactly and settle to rest",()=>{
  const root=make(),r=root.userData.rig;
  const head=r.head.children.find(o=>o.isMesh).geometry.attributes;
  const hair=head.position.array,original=hair.slice(),normals=head.normal.array.slice();
  const [{attr,base}]=r.dollGait.cloth,skirt=attr.array;
  const {start,end}=r.bobRange;
  const offset=(a,b)=>a.reduce((peak,x,i)=>Math.max(peak,Math.abs(x-b[i])),0);
  for(let i=0;i<65;i++)move(root,HUNTER_FAST_GAIT);
  const moving=hair.slice(),hem=skirt.slice();
  assert(offset(hair,original)>.012&&offset(skirt,base)>.04);
  poseGhost(root,{frozen:true,stun:1},.1);
  assert.deepEqual(hair,moving);assert.deepEqual(skirt,hem);
  for(let i=0;i<8;i++)move(root,0);
  assert(offset(hair,moving)>.01&&offset(hair,original)>.003);
  assert(offset(skirt,hem)>.02&&offset(skirt,base)>.003);
  for(let i=0;i<hair.length;i+=3){
    if(i>=3*start&&i<3*end&&original[i+1]<.065)continue;
    assert(hair[i]===original[i]&&hair[i+1]===original[i+1]&&hair[i+2]===original[i+2]);
  }
  for(let i=0;i<skirt.length;i+=3)if(base[i+1]>.2){
    assert(skirt[i]===base[i]&&skirt[i+1]===base[i+1]&&skirt[i+2]===base[i+2]);
  }
  for(let i=0;i<80;i++)move(root,0);
  assert.equal(head.position.array,hair);assert.equal(attr.array,skirt);
  assert.deepEqual(hair,original);assert.deepEqual(head.normal.array,normals);assert.deepEqual(skirt,base);
});

test("front folds clear the raised porcelain knees through a sprint, backpedal and stagger",()=>{
  const root=make(),r=root.userData.rig,skirt=r.dollGait.cloth[0].attr;
  const p=new T.Vector3(),nearest=new T.Vector3(),axis=new T.Line3();
  for(const direction of [1,-1,0]){
    for(let i=0;i<45;i++){
      poseGhost(root,{active:true,moving:HUNTER_FAST_GAIT,motionX:0,motionZ:direction*HUNTER_FAST_GAIT,
        stun:direction===0?1-i/60:0},1/60);
      for(const {hip,knee} of r.dollGait.legs){
        axis.set(hip,knee);
        for(let j=0;j<skirt.count;j++){
          p.fromBufferAttribute(skirt,j).add(r.skirt.position);
          if(p.y>0)continue;
          axis.closestPointToPoint(p,true,nearest);
          assert(p.distanceToSquared(nearest)>.044**2,"cloth enters knee or thigh");
        }
      }
    }
  }
});
