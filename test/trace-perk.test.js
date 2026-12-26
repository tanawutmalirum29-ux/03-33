import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {PERKS,perkReady,resolvePerk,eligiblePerks} from "../src/ghost-perks.js";
import {activate,stunGhost,canBreakLight} from "../src/abilities.js";
import {damageHunter,tickHunterRespawn} from "../src/ghost-health.js";
import {INITIAL_SKILL_LOCK} from "../src/hunter-skill-lock.js";
import {TRACE,traceTargets,traceAimTarget,traceWarnings,remainingTraces} from "../src/trace-perk.js";
import {height} from "../src/stairs.js";
import {complete} from "../src/dorm-quests.js";
import {rescueDuration} from "../src/rescue.js";
import {clear} from "../src/floor.js";
import {smoothRoundActor} from "../src/hunter-life-presentation.js";
const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
const stepAt=(g,h,input={},dt=.025)=>step(g,{[h.slot]:{...idle,...input}},dt);
function world({dormV2=true,type="warden",perk="trace",second=true,ready=true}={}){
 const g=newGame(second?[0,1,2,3]:[0,1,2],{dormV2,ghostSlot:2,ghostType:type,ghostPerk:perk,secondGhost:second?{slot:3,type:"doll",perk:"trace"}:null,spawnRandom:()=>.38,rescuePilot:true});
 if(ready){g.ghost.active=true;g.ghost.wakeRemaining=0;g.ghost.skillLock=0;}
 if(g.partner)g.partner.wakeRemaining=5000;
 return g;
}
const command=(h,action,token=1,id)=>({action,token,life:h.respawnSeq||0,...(id!==undefined?{id}:{})});
function aim(h,q){const dx=q.x-h.x,dz=q.z-h.z,dy=q.y-height(h)-TRACE.eyeY;return {yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))};}
function start(g,h,token=1){stepAt(g,h,{trace:command(h,"start",token)});assert(h.traceAiming);assert(traceTargets(g,h).length);}
function release(g,h,q,token=1){
 const angles=aim(h,q);assert.equal(traceAimTarget(g,h,angles.yaw,angles.pitch)?.id,q.id);
 stepAt(g,h,{trace:command(h,"release",token,q.id),...angles});return h.traceChannel;
}
function ticks(g,h,seconds,input={}){for(let i=0;i<Math.round(seconds/.025);i++)stepAt(g,h,input);}
test("retired doom cannot change down duration, trace replaces it everywhere including solo",()=>{
 assert.equal(Object.keys(PERKS).length,11);assert(!PERKS.doom);assert(PERKS.trace.active);assert(eligiblePerks("doll",false).includes("trace"));assert.equal(resolvePerk("doom","warden",true),"lightborn");
 const g=world({perk:"doom"});g.ghost.perk="doom";g.partner.perk="doom";assert.equal(rescueDuration(g,g.players[0]),50);
});
test("every active native/perk is blocked until 30 seconds after actual wake; movement and melee remain legal",()=>{
 const variants=[["warden","golden"],["blackout","listen"],["doll","trace"]];
 for(const [type,perk] of variants){
  const g=world({type,perk,ready:false,second:false}),h=g.ghost;
  assert.equal(h.skillLock,30);assert(!perkReady(h));
  ticks(g,h,5,{skill:true,perk:true});assert(h.active);assert.equal(h.skillLock,30);
  // Controlled hunter can walk while powers still unavailable.
  const old={x:h.x,z:h.z};stepAt(g,h,{forward:.5,yaw:Math.PI/2,skill:true,perk:true});assert(Math.hypot(h.x-old.x,h.z-old.z)>0);
  ticks(g,h,29.95,{skill:true,perk:true});assert(h.skillLock>0);assert(!h.dash&&!h.power&&!h.goldTime&&!h.listenTime);assert(!perkReady(h));
  if(type==="blackout"){h.frozen=true;assert(!canBreakLight(h));h.frozen=false;}
  stepAt(g,h);assert.equal(h.skillLock,0);assert(perkReady(h));assert.equal(h.recharge,0);
  if(perk==="trace"){start(g,h);assert(h.traceAiming);}else{
    stepAt(g,h,{perk:true});assert(perk==="golden"?h.goldTime>0:h.listenTime>0);
  }
 }
});
test("host target aim, two hunters, private marker list, static public warning and cross-floor actual arrival",()=>{
 const g=world(),h=g.ghost,other=g.partner;
 other.wakeRemaining=0;other.active=true;other.skillLock=0;
 const old={x:h.x,z:h.z,floor:h.floor};
 start(g,h);
 const rows=traceTargets(g,h),q=rows.find(q=>q.floor!==h.floor);assert(q);
 const owner=stateFor(g,h.slot),ally=stateFor(g,other.slot),human=stateFor(g,0);
 assert.deepEqual(owner.ghost.traceStations,rows);assert(!ally.partner.traceStations);assert(!human.ghost.traceStations);
 const ch=release(g,h,q);assert(ch);assert.equal(ch.remaining,1.5);assert.equal(remainingTraces(h),2);assert.equal(h.perkRecharge,45);
 assert.deepEqual({x:h.x,z:h.z,floor:h.floor},old);
 for(const slot of [0,1,2,3])assert.deepEqual(stateFor(g,slot).traceWarnings,traceWarnings(g));
 assert(!("id" in traceWarnings(g)[0]));assert(!("slot" in traceWarnings(g)[0]));assert(!stateFor(g,0).ghost.traceChannel);
 ticks(g,h,1.475,{forward:1,attack:true,skill:true,perk:true});assert(h.traceChannel);assert.deepEqual({x:h.x,z:h.z,floor:h.floor},old);assert(!h.attack&&!h.dash);
 stepAt(g,h,{attack:true,skill:true});assert.equal(h.traceChannel,undefined);assert.equal(traceWarnings(g).length,0);
 assert.deepEqual({x:h.x,z:h.z,floor:h.floor},{x:ch.x,z:ch.z,floor:ch.floor});assert.equal(h.motion,0);assert.equal(h.traceArrivalSeq,1);
 assert(!h.attack&&!h.dash);assert(clear(h.x,h.z,h.floor,true,true,g));assert.equal(smoothRoundActor({...h,x:h.x+.4,traceArrivalSeq:0},h,.1).x,h.x);
});
test("cancels, forged ID/coordinates/angle, stale hold token and life, interrupted or occupied arrival cannot warp",()=>{
 const g=world(),h=g.ghost,old={x:h.x,z:h.z,floor:h.floor};
 start(g,h);let q=traceTargets(g,h)[0],angles=aim(h,q);
 stepAt(g,h,{trace:command(h,"cancel"),...angles});assert(!h.traceAiming);assert.equal(remainingTraces(h),3);
 stepAt(g,h,{trace:command(h,"start")});assert(!h.traceAiming); // stale token
 start(g,h,2);stepAt(g,h,{trace:{...command(h,"release",2,q.id),x:0,z:0},...angles});assert(h.traceAiming);assert.equal(remainingTraces(h),3);
 stepAt(g,h,{trace:command(h,"release",2,q.id),yaw:angles.yaw+Math.PI,pitch:angles.pitch});assert(!h.traceAiming&&!h.traceChannel);
 start(g,h,3);stepAt(g,h,{trace:command(h,"release",2,q.id),...angles});assert(h.traceAiming);
 const ch=release(g,h,q,3);assert(ch);assert(stunGhost(g,2));assert(!h.traceChannel);assert.deepEqual({x:h.x,z:h.z,floor:h.floor},old);
 assert.equal(remainingTraces(h),2);h.stun=h.stunRest=h.perkRecharge=0;
 start(g,h,4);const ch2=release(g,h,q,4);
 // A survivor standing on the actual warned location blocks unsafe arrival.
 Object.assign(g.players[0],{x:ch2.x,z:ch2.z,floor:ch2.floor});
 ticks(g,h,1.5);assert(!h.traceChannel);assert.deepEqual({x:h.x,z:h.z,floor:h.floor},old);
 h.perkRecharge=0;start(g,h,5);const ch3=release(g,h,q,5);assert(ch3);
 assert(complete(g,q.id));ticks(g,h,1.5);assert(!h.traceChannel);assert.deepEqual({x:h.x,z:h.z,floor:h.floor},old);assert.equal(remainingTraces(h),0);
});
test("both hunters have independent 30s locks after actual death/respawn; old-life command rejected",()=>{
 const g=world(),h=g.ghost,other=g.partner;other.active=true;other.wakeRemaining=0;other.skillLock=0;
 start(g,h);const q=traceTargets(g,h)[0];assert(release(g,h,q));
 for(let i=0;i<4;i++)assert(damageHunter(g,h,1));
 assert(h.hearts===0&&!h.traceChannel);assert(!traceWarnings(g).length);assert.equal(other.skillLock,0);
 assert(tickHunterRespawn(g,h,10,()=>.23));assert.equal(h.skillLock,INITIAL_SKILL_LOCK);assert.equal(h.traceUses,1);assert.equal(h.respawnSeq,1);
 h.perkRecharge=0;stepAt(g,h,{trace:{action:"start",token:3,life:0}});assert(!h.traceAiming);
 h.skillLock=0;stepAt(g,h,{trace:{action:"start",token:4,life:0}});assert(!h.traceAiming);
 start(g,h,1);removePlayer(g,h.slot);assert(!h.traceAiming&&!h.traceChannel);
});
test("classic active quest stations are legal; no arbitrary coordinates or locked stages",()=>{
 const g=world({dormV2:false,second:false}),h=g.ghost;
 start(g,h);const rows=traceTargets(g,h);assert(rows.every(q=>q.id.startsWith("fuse:")));assert(rows.length>=1);
 const q=rows[0],ch=release(g,h,q);assert(ch);ticks(g,h,1.5);assert.equal(h.traceArrivalSeq,1);assert(clear(h.x,h.z,h.floor,false,false,g));
});
