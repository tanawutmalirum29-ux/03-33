import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {createMalphasCuePresenter} from "../src/malphas-release-cue.js";
import * as T from "three";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {scoreSnapshot} from "../src/score-system.js";
import {clear,sight} from "../src/floor.js";
const idle={yaw:0,pitch:0,viewMode:1,viewYaw:0,viewPitch:0,forward:0,right:0,light:false};
const chargeYaw=-Math.PI;
// Actual Lobby recipient transport and client presenter, with deterministic
// 25ms host physics and explicit simulated one-way transit delay. The
// WebRTC channel is the existing reliable in-memory local surrogate, not
// WAN/ICE/device latency. A 75ms deliberate guest response after rendering
// the cue is modeled (not a claim about human reaction time).
export async function runMalphasNetwork({host,guests,inputs,until}){
 const raven=guests[0],behind=guests[1],otherFloor=guests[2];assert(raven&&behind&&otherFloor);
 const report=[];let round=10;
 for(const map of ["dorm","hospital"])for(const trial of [
   {priority:false,cadence:250,transit:0},{priority:true,cadence:250,transit:0},
   {priority:true,cadence:250,transit:50},{priority:true,cadence:50,transit:50}
 ]){
   round++;host.setEconomy(trial.cadence===250);
   if(trial.cadence===250){host.frameBytesEMA=25000;assert.equal(host.frameInterval(),250);}
   else assert.equal(host.frameInterval(),50);
   const world=newGame([0,raven.slot,behind.slot,otherFloor.slot],{map,dormV2:map==="dorm",mapScope:"full",ghostSlot:0,ghostType:"malphas",careers:{[raven.slot]:"raven"},spawnRandom:()=>.5});
   const p=world.players[raven.slot],h=world.ghost;
   const at=map==="dorm"?{x:-22.5,z:-15.5,floor:3}:{x:0,z:46,floor:11};
   Object.assign(h,{...at,active:true,wakeRemaining:0,delay:0,stun:0,skillLock:0,yaw:0,hearts:4});
   Object.assign(p,{...at,z:at.z+1.1,yaw:0,lives:2,shield:0});
   // Same-floor observer looks away and is not an eligible visual cue
   // recipient. Another observer is on a different floor altogether.
   Object.assign(world.players[behind.slot],{...at,z:at.z+3.5,yaw:Math.PI,shield:0});
   Object.assign(world.players[otherFloor.slot],{...at,floor:at.floor+1,shield:0});
   assert(clear(p.x,p.z,p.floor,true,true,world));assert(sight(h,p,world));
   const beginCounts=guests.map(c=>c.begins.length),cueCounts=guests.map(c=>c.malphasCues.length);
   for(const key of Object.keys(inputs))delete inputs[key];
   inputs[0]={...idle,yaw:chargeYaw,malphasActions:[{kind:"start",revision:0,yaw:chargeYaw,pitch:0}]};
   step(world,inputs,.025);assert(h.malphasCharge);
   inputs[raven.slot]={...idle};inputs[behind.slot]={...idle,yaw:Math.PI,viewYaw:Math.PI};inputs[otherFloor.slot]={...idle};
   for(const c of guests)host.send({type:"begin",game:stateFor(world,c.slot),slot:c.slot,round},c.slot);
   await until(()=>guests.every((c,i)=>c.begins.length>beginCounts[i]));
   const camera={mode:1,yaw:0,pitch:0},present=createMalphasCuePresenter();present.reset(round);
   const model=makeGhostModel({plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()},"malphas");
   const weapon=()=>model.userData.rig.arms[0].shoulder.rotation.y;
   const draw=(world,t)=>{const h=world.ghost;const state=present.modelState(world,world.players[raven.slot],round,t,camera,0,h);poseGhost(model,state,.025,t/1000);return {state,weapon:weapon()};};
   let guestWorld=raven.begins.at(-1).game,release=null,rendered=null,inputReceipt=null,contact=null,responseAt=null,cueArrival=null;
   let inserted=0,fullFrames=0;
   const deliveries=[],frameIndex=raven.frames.length;let seenFrames=frameIndex,seenCues=cueCounts[0];
   async function snapshot(t){
     const count=raven.frames.length;assert(host.send({type:"frame",game:stateFor(world,raven.slot)},raven.slot,performance.now()));
     await until(()=>raven.frames.length>count);fullFrames++;
     const frame=raven.frames.at(-1).game;
     deliveries.push({kind:"frame",at:t+trial.transit,data:frame});
     seenFrames=raven.frames.length;
   }
   await snapshot(0);
   for(let t=25;t<=750;t+=25){
     // Cue is released one tick after an economy snapshot at t250.
     if(t===275)inputs[0]={...idle,yaw:chargeYaw,malphasActions:[{kind:"release",revision:h.malphasChargeSeq,yaw:chargeYaw,pitch:0}]};
     // Deliver modeled guest-to-host command on the next host slice.
     if(responseAt===t){
       raven.lobby.send({type:"input",input:{...idle,right:1,skill:true,clientTime:-999}});
       await until(()=>inputs[raven.slot]?.skill===true);
       inputReceipt=t;
     }
     step(world,inputs,.025);
     if(h.attack?.charged&&release==null){release=t;assert.equal(h.attack.phase,"strike");}
     if(h.attack?.charged&&h.attack.outcome&&contact==null)contact=t;
     if(trial.priority){
       const sent=host.publishMalphasReleaseCues(world,round,performance.now());
       inserted+=sent;
       if(sent){await until(()=>raven.malphasCues.length>seenCues);const cue=raven.malphasCues.at(-1);
         deliveries.push({kind:"cue",at:t+trial.transit,data:cue});seenCues=raven.malphasCues.length;
       }
     }
     if(t%trial.cadence===0)await snapshot(t);
     for(const delivery of deliveries.filter(d=>!d.done&&d.at<=t)){
       delivery.done=true;
       if(delivery.kind==="frame"){
         guestWorld=delivery.data;
         // Baseline visual renderer could observe a charged strike only
         // from the actual guest snapshot (not the host's hidden state).
         if(rendered==null&&guestWorld.ghost?.attack?.charged&&guestWorld.ghost.attack.phase==="strike"){const pose=draw(guestWorld,t);assert(pose.weapon>0);rendered=t;}
       }else{
         cueArrival=t;
         const before=draw(guestWorld,t);
         const visible=present.accept(delivery.data,guestWorld,guestWorld.players[raven.slot],round,t,camera);
         const after=draw(guestWorld,t);
         if(visible&&rendered==null){rendered=t;assert(before.weapon<0&&after.weapon>0);assert(after.state.attack.charged&&after.state.attack.phase==="strike");assert(!guestWorld.ghost.attack,"actual old snapshot still has no strike");}
       }
     }
     draw(guestWorld,t);
     if(rendered!=null&&responseAt==null&&!contact)responseAt=rendered+75+trial.transit;
   }
   assert.equal(release,275);assert.equal(contact,475);
   const row={map,priority:trial.priority,cadence:trial.cadence,oneWayModeledMs:trial.transit,modeledDeliberateResponseMs:75,releaseMs:release,cueArrivalMs:cueArrival,guestRenderedWeaponPoseMs:rendered,inputReceiptMs:inputReceipt,contactMs:contact,hearts:p.lives,perfect:scoreSnapshot(world,p).skill||0,priorityPackets:inserted,fullFrames};
   if(!trial.priority){assert.equal(rendered,null);assert.equal(inputReceipt,null);assert.equal(p.lives,1);assert.equal(inserted,0);}
   else {
     assert.equal(inserted,1,"one tiny eligible cue, not extra full snapshots");
     assert.equal(cueArrival,release+trial.transit);assert(rendered!=null&&rendered<contact);assert(inputReceipt!=null&&inputReceipt<contact);
     assert.equal(p.lives,2);assert.equal(scoreSnapshot(world,p).skill,1);
     assert.equal(behind.malphasCues.length,cueCounts[1]);assert.equal(otherFloor.malphasCues.length,cueCounts[2]);
     // Same round/sequence deduped even if repeated after the final frame.
     assert(!present.accept(raven.malphasCues.at(-1),guestWorld,guestWorld.players[raven.slot],round,800,camera));
   }
   report.push(row);
 }
 console.log("MALPHAS_NETWORK_PASS",JSON.stringify({transport:"actual local Lobby ordered in-memory RTC; modeled one-way latency, no actual WAN or human reaction",report}));
}
