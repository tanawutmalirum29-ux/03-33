import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {jobs,activate} from "../src/abilities.js";
import {JOURNALIST,photoUsesLeft,photoFrontFacing,photoReady,journalistBotAim} from "../src/journalist.js";
import {setBotLevels} from "../src/bot-level.js";
import {attackYaw,beginAttack} from "../src/ghost-combat.js";
import {F1,F2} from "../src/hospital-plan.js";
import {distance,sight} from "../src/floor.js";
import {createRoom,chooseAbilities,syncMembers} from "../src/room.js";
import {skillPresentation} from "../src/skill-ui.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {makeHuman,poseHuman} from "../src/human-models.js";
import {visualHuman} from "../src/actor-motion.js";
const idle=extra=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,...extra});
const near=(a,b)=>assert(Math.abs(a-b)<1e-7, a+" != "+b);
const show=(g,slot)=>stateFor(g,slot).teamHitReveal||[];
function setup(map="hospital",target="warden"){
 const g=newGame([0,1,8,9],{map,dormV2:map==="dorm",ghostSlot:8,secondGhost:{slot:9,type:"warden",perk:"silent"},ghostType:target,ghostPerk:"silent",careers:{0:"journalist",1:"runner"},questEnabled:true});
 const p=g.players[0],h=g.ghost,partner=g.partner,floor=map==="dorm"?3:F1,x=map==="dorm"?-22:0,z=map==="dorm"?-10:0;
 Object.assign(p,{x,z,floor,shield:0});Object.assign(g.players[1],{x,z,floor:map==="dorm"?2:F2});
 Object.assign(h,{x,z:z-5,floor,yaw:0,active:true,delay:0,wakeRemaining:0,skillLock:0,stun:0,power:0});
 Object.assign(partner,{x,z,floor:map==="dorm"?2:F2,yaw:0,active:true,delay:0,wakeRemaining:0,skillLock:0,stun:0});
 assert(sight(p,h,g),map+" fixture must have real unobstructed sight");
 const frame=(extra={},dt=.025)=>step(g,{0:idle(extra),1:idle()},dt);
 const advance=(seconds,extra={})=>{for(let t=0;t<seconds-1e-9;t+=.025)frame(extra,Math.min(.025,seconds-t));};
 return {g,p,h,partner,frame,advance};
}

test("lobby selects journalist, two uses and ordinary button activation cannot forge a photo",()=>{
 const room=createRoom();syncMembers(room,[1]);chooseAbilities(room,0,"journalist");
 const g=newGame(room.slots,{...room,ghostSlot:1}),p=g.players[0];
 assert.equal(p.job,"journalist");assert.equal(jobs.journalist.name,"นารา");
 assert.equal(skillPresentation(p).remaining,2);assert(photoReady(p));
 activate(g,p);assert(!p.photoSeq);assert(!p.recharge);assert.equal(photoUsesLeft(p),2);
 const net=sanitizeRemoteInput(idle({photoHold:true,photoProgress:999,photoTarget:8,photoUses:0,stun:99,reveal:99}));
 assert.equal(net.photoHold,true);for(const k of ["photoProgress","photoTarget","photoUses","stun","reveal"])assert.equal(net[k],undefined);
 assert(!sanitizeRemoteInput(idle({photoHold:1})).photoHold);
});

for(const map of ["hospital","dorm"])test(map+": continuous 3.5s aim, forward flash, 10s white team reveal and 40s cooldown",()=>{
 const {g,p,h,frame,advance}=setup(map);
 assert(photoFrontFacing(p,h));advance(3.475,{photoHold:true});
 assert(!p.photoSeq);near(p.photoProgress,3.475);assert.equal(photoUsesLeft(p),2);
 frame({photoHold:true});assert.equal(p.photoSeq,1);assert.equal(photoUsesLeft(p),1);near(p.recharge,40);
 assert(h.stun>1.47&&h.stun<=JOURNALIST.stun);
 const entry=show(g,1)[0];assert.equal(entry.kind,"hunter");assert.equal(entry.slot,8);near(entry.remaining,10);
 assert(!("perk" in entry.actor));assert(!show(g,8).length&&!show(g,9).length);
 h.z-=.2;near(show(g,1)[0].actor.z,h.z);
 advance(9.975);near(show(g,1)[0].remaining,.025);frame();assert(!show(g,1).length);
 advance(29.975);assert(p.recharge>0);
 frame();near(p.recharge,0);
});

test("rear photo reveals without stun; holding through cooldown never fires again until released, second photo exhausts charges",()=>{
 const {g,p,h,frame,advance}=setup();h.yaw=Math.PI;
 assert(!photoFrontFacing(p,h));advance(3.5,{photoHold:true});
 assert.equal(h.stun,0);assert(show(g,1).length);assert.equal(p.photoSeq,1);
 advance(40,{photoHold:true});assert.equal(p.photoSeq,1);
 frame();advance(3.5,{photoHold:true});assert.equal(p.photoSeq,2);assert.equal(photoUsesLeft(p),0);
 frame();advance(44,{photoHold:true});assert.equal(p.photoSeq,2);
});
test("wrong aim, released input, out-of-range, walls, cloaked, another floor and target switch reset focus instead of charging remotely",()=>{
 const {g,p,h,partner,frame,advance}=setup();
 advance(2,{photoHold:true});near(p.photoProgress,2);frame({photoHold:true,yaw:Math.PI});near(p.photoProgress,0);
 advance(2,{photoHold:true});frame();assert.equal(p.photoProgress,undefined);
 const before={x:h.x,z:h.z,floor:h.floor};h.z=p.z-16;advance(4,{photoHold:true});assert(!p.photoSeq);
 Object.assign(h,before,{floor:F2});advance(4,{photoHold:true});assert(!p.photoSeq);
 Object.assign(h,before,{type:"blackout",power:6});advance(1,{photoHold:true});assert(!p.photoProgress);
 Object.assign(h,{type:"warden",power:0});advance(2,{photoHold:true});near(p.photoProgress,2);
 // Switch to second hunter in the exact same bearing. A different actor
 // cannot inherit the first target's elapsed focus.
 h.floor=F2;Object.assign(partner,before);advance(1.5,{photoHold:true});assert(!p.photoSeq);near(p.photoProgress,1.5);
 advance(2,{photoHold:true});assert.equal(p.photoSeq,1);assert.equal(show(g,1)[0].slot,9);
 assert(!show(g,8).length&&!show(g,9).length);
});
test("solid dorm wall stops camera focus even at five metres and a valid line of sight must be reacquired",()=>{
 const {g,p,h,frame,advance}=setup("dorm");
 advance(2,{photoHold:true});near(p.photoProgress,2);
 Object.assign(p,{x:-16,z:-8});Object.assign(h,{x:-16,z:-13});
 assert(distance(p,h)<JOURNALIST.range);assert(!sight(p,h,g));
 advance(4,{photoHold:true});assert(!p.photoSeq);near(p.photoProgress,0);
 Object.assign(p,{x:-22,z:-10});Object.assign(h,{x:-22,z:-15});
 assert(sight(p,h,g));advance(3.475,{photoHold:true});assert(!p.photoSeq);
 frame({photoHold:true});assert.equal(p.photoSeq,1);
});
test("real attack interrupts focus immediately; resumed hold needs fresh release; committed photo survives photographer leaving",()=>{
 const {g,p,h,frame,advance}=setup();advance(2,{photoHold:true});
 Object.assign(h,{z:p.z-1,yaw:0,active:true,delay:0,attack:null});h.yaw=attackYaw(h,p);
 assert(beginAttack(h));h.attack.remaining=.01;frame({photoHold:true});
 assert.equal(p.hits,1);assert.equal(p.photoProgress,undefined);assert.equal(photoUsesLeft(p),2);
 h.z=p.z-5;advance(4,{photoHold:true});assert(!p.photoSeq);
 frame();advance(3.5,{photoHold:true});assert.equal(p.photoSeq,1);
 const reveal=show(g,1).find(e=>e.kind==="hunter");assert(reveal.remaining>9.9);
 removePlayer(g,0);assert(show(g,1).some(e=>e.kind==="hunter"&&e.remaining>9.9));
});
test("reference-inspired model has actual articulated camera, flash and finite mobile-budget geometry",()=>{
 const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
 const model=makeHuman(mats,"journalist"),r=model.userData.rig;assert.equal(r.job,"journalist");
 assert(model.getObjectByName("journalist-camera"));assert(model.getObjectByName("camera-flash"));
 let n=0,v=0,tr=0;model.traverse(o=>{if(o.isMesh){n++;v+=o.geometry.attributes.position.count;tr+=o.geometry.index.count/3;for(const a of ["position","normal","tint"])assert(o.geometry.attributes[a].array.every(Number.isFinite));}});
 assert(n<=24&&v<20000&&tr<30000,JSON.stringify({n,v,tr}));
 const idle=r.photoCamera.position.clone();
 for(let i=0;i<15;i++)poseHuman(model,{photoAiming:true},.04,i*.04);
 assert(r.photoCamera.position.z>idle.z+.12);assert(r.photoCamera.position.y>idle.y);
 poseHuman(model,visualHuman({job:"journalist",animation:{kind:"photo",remaining:.54,duration:.55}}),.025,1);
 assert(r.photoFlash.visible);
 poseHuman(model,{},.1,2);assert(!r.photoFlash.visible);
 model.updateMatrixWorld(true);const b=new T.Box3().setFromObject(model,true);assert(b.min.y>-.15&&b.max.y<2.1);
});

test("expert Nara preserves exposure for a distant visible swing facing away, never a near windup",()=>{
 for(const map of ["dorm","hospital"]){
  const {g,p,h,partner}=setup(map);
  setBotLevels(g,{survivorsLevel:"expert",huntersLevel:"hard"});
  p.bot=true;
  const at=map==="dorm"?{floor:1,x:-5,z:-19}:{floor:11,x:-6,z:0};
  Object.assign(p,at,{x:at.x+6});Object.assign(h,at,{yaw:-Math.PI/2,motionX:0,motionZ:0});
  partner.floor=map==="dorm"?3:F2;
  h.attack={phase:"windup",remaining:.2,yaw:h.yaw};
  assert(sight(p,h,g),map);
  const value=journalistBotAim(g,p,idle({forward:1}));
  assert.equal(value.photoHold,true,map);
  assert.equal(value.forward,0,map);
  h.x=p.x-3.5;h.yaw=Math.PI/2;
  const original=idle({forward:1});
  assert.equal(journalistBotAim(g,p,original),original,map);
 }
});
