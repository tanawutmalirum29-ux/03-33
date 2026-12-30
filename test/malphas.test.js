import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,snapshotBatch} from "../src/game.js";
import {MALPHAS,malphasBindPreview,placeMalphasBind,malphasMarksFor,applyMalphasMarks,tickMalphasMarks} from "../src/malphas.js";
import {attackRules} from "../src/ghost-combat.js";
import {RAVEN,ravenView,ravenDodgeLane} from "../src/raven.js";
import {stunGhost} from "../src/abilities.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {mergeMalphasActions} from "../src/malphas-input.js";
import {canCoalesceInput,expireRemoteInput} from "../src/remote-input.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import * as T from "three";
const idle={yaw:-Math.PI,pitch:0,forward:0,right:0};
const close=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+" vs "+b);
function fixture(map="dorm",raven=false,remote=false){
 const ghostSlot=remote?1:0,slot=remote?0:1;
 const game=newGame([0,1,2],{map,dormV2:map==="dorm",ghostSlot,ghostType:"malphas",careers:raven?{[slot]:"raven"}:{},spawnRandom:()=>.5});
 const g=game.ghost,p=game.players[slot],at=map==="dorm"?{x:-22.5,z:-15.5,floor:3}:{x:0,z:46,floor:11};
 Object.assign(g,{...at,active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,yaw:0,pitch:0});
 Object.assign(p,{...at,z:g.z+2,shield:0,lives:2});
 Object.assign(game.players[2],{...at,floor:g.floor+1,shield:0,lives:2});
 const tick=(input={},time=.025,survivor={})=>step(game,{[ghostSlot]:{...idle,...input},[slot]:{...idle,...survivor},2:{...idle}},time);
 const command=(kind,yaw=-Math.PI,pitch=0)=>({kind,revision:kind==="bind"?g.malphasBindSeq||0:g.malphasChargeSeq||0,yaw,pitch});
 const tap=(kind,yaw=-Math.PI,pitch=0,dt=.025,survivor={})=>tick({malphasActions:[command(kind,yaw,pitch)]},dt,survivor);
 return {game,g,p,tick,tap,command};
}
for(const map of ["dorm","hospital"]){
 test(map+" held attack has real 3.4m/s cap, no damage before manual release, ordinary visible hit",()=>{
  const f=fixture(map),{g,p,tick,tap}=f,z=g.z;
  assert.equal(attackRules(g).reach,2.2);assert.equal(attackRules(g).angle,130);
  tap("start");assert(g.malphasCharge);tick({forward:1},.25);
  close(g.z-z,MALPHAS.chargeSpeed*.25);assert.equal(p.lives,2);close(g.malphasCharge.elapsed,.25);
  tap("release");assert(g.attack?.charged);assert.equal(g.attack.phase,"strike");assert.equal(p.lives,2);
  tick({},.175);assert.equal(p.lives,2);tick({},.025);assert.equal(p.lives,1);assert.equal(g.attack.outcome,"hit");close(g.attack.duration,2.8);assert(g.malphasChargeCooldown>11.7);
 });
 test(map+" Soul Bind actual visible radius slow, no damage or skill block, owner max two and strict TTL",()=>{
  const {game,g,p,tap,tick}=fixture(map),at=malphasBindPreview(game,g,0,-.5);assert(at);
  tap("bind",-Math.PI,-.5);const marks=malphasMarksFor(game,g);assert.equal(marks.length,1);close(marks[0].remaining,15);assert.equal(g.recharge,25);
  Object.assign(p,{...at});const z=p.z;tick({},.25,{forward:1});close(p.z-z,3.8*.8*.25);
  assert(p.malphasSlow>1.7);assert.equal(p.lives,2);
  assert.equal(stateFor(game,2).malphasMarks.length,0);assert.equal(snapshotBatch(game).shared,undefined);
  tick({},2);assert.equal(p.malphasSlow,undefined);assert.equal(applyMalphasMarks(game,p),false);
  g.recharge=0;assert(placeMalphasBind(game,g,Math.PI/2,-.65));g.recharge=0;assert(!placeMalphasBind(game,g,Math.PI,-.65));
  assert.equal(malphasMarksFor(game,g).length,2);
  tickMalphasMarks(game,15);assert.equal(malphasMarksFor(game,g).length,0);
 });
}
test("early release, stale revision, stun, overhold cancel rather than queueing hit",()=>{
 const {game,g,p,tap,tick,command}=fixture();
 const start=command("start");tap("start");tap("release");assert(!g.malphasCharge&&!g.attack);assert.equal(p.lives,2);assert.equal(g.malphasChargeCooldown,12);
 g.malphasChargeCooldown=0;tick({malphasActions:[start]});assert(!g.malphasCharge);
 tap("start");tick({},.25);assert(stunGhost(game,2));assert(!g.malphasCharge);assert.equal(p.lives,2);
 g.stun=0;g.stunRest=0;g.malphasChargeCooldown=0;tap("start");tick({},1.5);assert(g.malphasCharge);tick({},.025);assert(!g.malphasCharge);assert.equal(p.lives,2);assert(!g.attack);
});
test("charged miss is 1.8s, actual wall blocks contact and placement",()=>{
 const {game,g,p,tap,tick}=fixture();
 game.romanWalls=[{id:99,floor:g.floor,ax:g.x-2,az:g.z+1,bx:g.x+2,bz:g.z+1,pallet:true}];
 assert.equal(malphasBindPreview(game,g,0,-.5),null);
 tap("start");tick({},.25);tap("release");tick({},.35);
 assert.equal(p.lives,2);assert.equal(g.attack.outcome,"miss");assert.equal(g.attack.duration,1.8);
});
test("Raven real perfect dodge still works; premature dodge can be punished by delayed release",()=>{
 const a=fixture("dorm",true);a.tap("start");a.tick({},.25);a.tap("release");a.tick({},.05);a.tick({},.15,{yaw:0,right:1,skill:true});
 assert.equal(a.p.lives,2);assert.equal(a.g.attack.outcome,"miss");assert(ravenView(a.game,a.p)?.effects.length);
 const b=fixture("dorm",true);b.p.z=b.g.z+1;b.tap("start");b.tick({},.25,{yaw:0,right:1,skill:true});b.tick({},.25);
 assert(b.p.ravenStagger>0);b.tap("release");b.tick({},.20);
 assert.equal(b.p.lives,1,"early dodge has no lingering perfect window");assert.equal(b.g.attack.outcome,"hit");
});
test("remote queued release keeps button aim against later opposite movement; private cooldown and forged time excluded",()=>{
 const {game,g,p,tick,command}=fixture("dorm",false,true);
 const start=command("start");const first=sanitizeRemoteInput({...idle,malphasActions:[start]});assert(!canCoalesceInput(first));
 assert.deepEqual(first.malphasActions,[start]);assert.equal(sanitizeRemoteInput({...idle,malphasActions:[{...start,elapsed:1}]}).malphasActions,undefined);
 const queue=mergeMalphasActions(first.malphasActions,sanitizeRemoteInput({...idle,yaw:0}).malphasActions);tick({...idle,yaw:0,malphasActions:queue});tick({},.25);
 const release=command("release");tick({...idle,yaw:0,malphasActions:mergeMalphasActions([],release)});tick({},.2);
 assert.equal(p.lives,1);assert.equal(g.attackSeq,1);assert.equal(stateFor(game,0).ghost.malphasChargeCooldown,undefined);assert(stateFor(game,1).ghost.malphasChargeCooldown>0);
 const stale={1:{...idle,malphasActions:[release]}};assert(expireRemoteInput(stale,new Map([["1",0]]),1,501));assert(!stale[1]);
});
test("distinct articulated model with finite charged and release poses",()=>{
 const model=makeGhostModel({plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()},"malphas");
 assert.equal(model.userData.rig.type,"malphas");assert(model.getObjectByName("ritual-robe.-1"));
 for(const state of [{malphasCharge:{elapsed:.5}},{attack:{phase:"strike",remaining:.1,charged:true}},{active:true}]){
  poseGhost(model,{type:"malphas",active:true,...state},.025,.2);model.updateMatrixWorld(true);
  model.traverse(n=>assert(n.matrixWorld.elements.every(Number.isFinite)));
 }
});
test("Soul Bind slows Raven's ordinary walk without removing or shortening a valid dodge",()=>{
 const {game,g,p,tap,tick}=fixture("dorm",true);
 const mark=malphasBindPreview(game,g,0,-.5);assert(mark);Object.assign(p,mark);
 tap("bind",-Math.PI,-.5);tick();assert.equal(p.malphasSlow,2);
 const z=p.z;close(ravenDodgeLane(game,p,0,1),RAVEN.distance);tick({},.25,{yaw:-Math.PI,forward:1,skill:true});
 close(p.z-z,RAVEN.distance);assert.equal(p.lives,2);assert.equal(ravenView(game,p).own.charges,1);
 assert(p.malphasSlow>0,"movement skill does not cancel the slow or gain extra charge");
});
test("a disconnected remote hold is cancelled; no delayed release or hidden damage",()=>{
 const {game,g,p,tap,tick,command}=fixture("dorm",false,true);
 tap("start");tick({},.25);const release=command("release");
 step(game,{0:{...idle},2:{...idle}},.025);
 assert(!g.malphasCharge);assert.equal(g.malphasChargeCooldown,12);
 tick({malphasActions:[release]},.4);assert.equal(p.lives,2);assert.equal(g.attackSeq,0);
});
