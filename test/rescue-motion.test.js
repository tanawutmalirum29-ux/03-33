import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {jobs} from "../src/abilities.js";
import {makeHuman,poseHuman} from "../src/human-models.js";
import {rescuePair} from "../src/survivors/rescue-motion.js";
import {visualHuman} from "../src/actor-motion.js";
import {RESCUE_RULES,beginDown,startRescue,tickRescue} from "../src/rescue.js";
import {newGame,stateFor} from "../src/game.js";

const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const pos=(o,y=0)=>o.localToWorld(new T.Vector3(0,y,0));
const roles=Object.keys(jobs);

test("every role can brace, take a hand and stand as either participant without moving the collision root",()=>{
 const models=roles.map(id=>makeHuman(mats,id)),signatures=new Set();
 for(const [i,helper] of models.entries()){
  const patient=models[(i+4)%roles.length];
  for(const d of [0,1.1,RESCUE_RULES.reach]){
   const players=[{x:0,z:0,floor:1,job:roles[i],rescuing:"1"},
     {x:d*.6,z:d*.8,floor:1,job:patient.userData.rig.job,downed:{helper:"0",progress:0,remaining:15}}];
   let crouched;
   for(const u of [.05,.28,.42,.55,.66,.73,.8,.98]){
    players[1].downed.progress=u*RESCUE_RULES.help;
    const hands=[],heads=[];
    for(const [j,model] of [helper,patient].entries()){
     const p=players[j],pair=rescuePair(players,j),root=new T.Vector3(p.x,0,p.z);
     model.position.copy(root);model.rotation.y=pair.yaw;
     poseHuman(model,{...visualHuman(p),rescuing:false,rescuePair:pair},0,u*RESCUE_RULES.help);
     model.updateMatrixWorld(true);
     const r=model.userData.rig;
     hands.push(pos(r.limbs[1].wrist,-.064));heads.push(pos(r.head));
     assert(model.position.equals(root));assert.equal(model.rotation.y,pair.yaw);
     for(const l of r.limbs){
      assert(pos(l.ankle).y>0);assert(pos(l.knee).y>0);
      assert(Math.abs(pos(l.wrist).distanceTo(pos(l.elbow))-r.p.foreArm)<1e-6);
      if(l.can)assert(!l.can.visible);
     }
     if(r.cane)assert(pos(r.cane,-1.087).y>-.001);
     if(j===0&&u===.42&&d===1.1)signatures.add(pos(r.limbs[0].wrist).toArray().map(n=>n.toFixed(3)).join());
    }
    if(u>=.28&&u<=.8){
     assert(hands[0].distanceTo(hands[1])<.085,roles[i]+" palms meet at "+u);
     assert(heads[0].distanceTo(heads[1])>.31,roles[i]+" heads separate");
    }
    if(u===.42)crouched=pos(patient.userData.rig.pelvis).y;
    if(u===.98)assert(pos(patient.userData.rig.pelvis).y>crouched+.26);
   }
   for(const model of [helper,patient]){
    poseHuman(model,{},0,0);
    assert(!model.userData.rig.motion.assist);
    if(model.userData.rig.limbs[0].can)assert(model.userData.rig.limbs[0].can.visible);
   }
  }
 }
 assert.equal(signatures.size,roles.length);
});

test("queued, paused and concealed players do not show a phantom assistance pose",()=>{
 const g=newGame([0,1,2,3],{ghostSlot:3,rescuePilot:true});
 const [p,q,r]=Object.values(g.players);
 for(const [i,a] of [p,q,r,g.ghost].entries())Object.assign(a,{x:i*.3,z:-7,floor:3});
 Object.assign(g.ghost,{active:true,z:-8});
 beginDown(g,p,{x:p.x,z:p.z,floor:p.floor});startRescue(g,q,0);startRescue(g,r,0);tickRescue(g,1,()=>{});
 assert.equal(rescuePair(g.players,0).progress,1/RESCUE_RULES.help);
 assert(rescuePair(g.players,1));assert(!rescuePair(g.players,2));
 const visible=stateFor(g,3).players;
 assert(rescuePair(visible,1));assert(rescuePair(visible,0));assert(!rescuePair(visible,2));
 assert(!visible[0].downed.helper);assert(!visible[0].downed.progress);
 q.hidden=123;
 const hidden=stateFor(g,3).players;
 assert(!rescuePair(hidden,0));assert(!hidden[0].rescueGesture);
 r.x=10;tickRescue(g,.1,()=>{});
 for(const id of [0,1,2])assert(!rescuePair(g.players,id));
});
