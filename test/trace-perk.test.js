import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {PERKS,perkReady,resolvePerk,eligiblePerks,tickPerks} from "../src/ghost-perks.js";
import {activate,stunGhost,canBreakLight} from "../src/abilities.js";
import {damageHunter,tickHunterRespawn} from "../src/ghost-health.js";
import {INITIAL_SKILL_LOCK} from "../src/hunter-skill-lock.js";
import {TRACE,traceTargets,traceAimTarget,traceWarnings,traceLanding,traceStationLanding,botTrace} from "../src/trace-perk.js";
import {height} from "../src/stairs.js";
import {complete,target} from "../src/dorm-quests.js";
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
 assert.equal(Object.keys(PERKS).length,13);assert(!PERKS.doom);assert(PERKS.trace.active);assert(eligiblePerks("doll",false).includes("trace"));assert.equal(resolvePerk("doom","warden",true),"lightborn");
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
 const rows=traceTargets(g,h),q=rows.find(q=>q.floor!==h.floor&&traceStationLanding(g,q.id)&&(()=>{const a=aim(h,q);return traceAimTarget(g,h,a.yaw,a.pitch)?.id===q.id})());assert(q);
 const owner=stateFor(g,h.slot),ally=stateFor(g,other.slot),human=stateFor(g,0);
 assert.deepEqual(owner.ghost.traceStations,rows);assert(!ally.partner.traceStations);assert(!human.ghost.traceStations);
 const ch=release(g,h,q);assert(ch);assert.equal(ch.remaining,1.5);assert.equal(h.perkRecharge||0,0);
 assert.deepEqual({x:h.x,z:h.z,floor:h.floor},old);
 for(const slot of [0,1,2,3])assert.deepEqual(stateFor(g,slot).traceWarnings,traceWarnings(g));
 assert(!("id" in traceWarnings(g)[0]));assert(!("slot" in traceWarnings(g)[0]));assert(!stateFor(g,0).ghost.traceChannel);
 ticks(g,h,1.475,{forward:1,attack:true,skill:true,perk:true});assert(h.traceChannel);assert.deepEqual({x:h.x,z:h.z,floor:h.floor},old);assert(!h.attack&&!h.dash);
 stepAt(g,h,{attack:true,skill:true});assert.equal(h.traceChannel,undefined);assert.equal(traceWarnings(g).length,0);
 assert.deepEqual({x:h.x,z:h.z,floor:h.floor},{x:ch.x,z:ch.z,floor:ch.floor});assert.equal(h.motion,0);assert.equal(h.traceArrivalSeq,1);assert.equal(h.perkRecharge,150);
 assert(!h.attack&&!h.dash);assert(clear(h.x,h.z,h.floor,true,true,g));assert.equal(smoothRoundActor({...h,x:h.x+.4,traceArrivalSeq:0},h,.1).x,h.x);
});
test("cancels, forged ID/coordinates/angle, stale token, stun, alternate landing and objective completion obey new cooldown",()=>{
 const g=world(),h=g.ghost,old={x:h.x,z:h.z,floor:h.floor};
 start(g,h);let q=traceTargets(g,h).find(q=>traceStationLanding(g,q.id)&&(()=>{const a=aim(h,q);return traceAimTarget(g,h,a.yaw,a.pitch)?.id===q.id})()),angles=aim(h,q);
 stepAt(g,h,{trace:command(h,"cancel"),...angles});assert(!h.traceAiming);assert.equal(h.perkRecharge||0,0);
 stepAt(g,h,{trace:command(h,"start")});assert(!h.traceAiming);
 start(g,h,2);stepAt(g,h,{trace:{...command(h,"release",2,q.id),x:0,z:0},...angles});assert(h.traceAiming);assert.equal(h.perkRecharge||0,0);
 stepAt(g,h,{trace:command(h,"release",2,q.id),yaw:angles.yaw+Math.PI,pitch:angles.pitch});assert(!h.traceAiming&&!h.traceChannel);assert.equal(h.perkRecharge||0,0);
 start(g,h,3);stepAt(g,h,{trace:command(h,"release",2,q.id),...angles});assert(h.traceAiming);
 assert(stunGhost(g,2));assert(!h.traceAiming);assert.equal(h.perkRecharge||0,0);h.stun=h.stunRest=0;
 start(g,h,4);const ch=release(g,h,q,4);assert(ch);assert(stunGhost(g,2));assert(!h.traceChannel);assert.deepEqual({x:h.x,z:h.z,floor:h.floor},old);assert.equal(h.perkRecharge,150);h.stun=h.stunRest=0;tickPerks(h,150);
 start(g,h,5);const ch2=release(g,h,q,5);Object.assign(g.players[0],{x:ch2.x,z:ch2.z,floor:ch2.floor});
 const expected=traceLanding(g,h,ch2);assert(expected);ticks(g,h,1.5);assert(!h.traceChannel);assert.equal(h.floor,ch2.floor);assert(Math.hypot(h.x-ch2.x,h.z-ch2.z)>=.85-1e-8&&Math.hypot(h.x-ch2.x,h.z-ch2.z)<=2);assert.equal(h.perkRecharge,150);assert(!h.attack);
 tickPerks(h,150);start(g,h,6);const tools=target(g,"tools");q=traceTargets(g,h).find(r=>r.x===tools.x&&r.z===tools.z&&r.floor===tools.floor);
 // Move the fixture to a different valid floor, ensuring an unambiguous aim at tools.
 Object.assign(h,{x:0,z:-9.8,floor:2,v2:true});assert(q);const ch3=release(g,h,q,6);assert(ch3);
 const markers=traceTargets(g,{...h,traceAiming:true});assert(complete(g,"tools"));assert.deepEqual(traceTargets(g,{...h,traceAiming:true}),markers);ticks(g,h,1.5);assert(!h.traceChannel);assert.equal(h.floor,ch3.floor);assert(Math.hypot(h.x-ch3.x,h.z-ch3.z)<=2);assert.equal(h.perkRecharge,150);
});
test("both hunters have independent 30s locks after actual death/respawn; old-life command rejected",()=>{
 const g=world(),h=g.ghost,other=g.partner;other.active=true;other.wakeRemaining=0;other.skillLock=0;
 start(g,h);const q=traceTargets(g,h).find(q=>traceStationLanding(g,q.id)&&(()=>{const a=aim(h,q);return traceAimTarget(g,h,a.yaw,a.pitch)?.id===q.id})());assert(release(g,h,q));
 for(let i=0;i<4;i++)assert(damageHunter(g,h,1));
 assert(h.hearts===0&&!h.traceChannel);assert(!traceWarnings(g).length);assert.equal(other.skillLock,0);
 assert(tickHunterRespawn(g,h,10,()=>.23));assert.equal(h.skillLock,INITIAL_SKILL_LOCK);assert.equal(h.traceUses,undefined);assert.equal(h.respawnSeq,1);
 h.perkRecharge=0;stepAt(g,h,{trace:{action:"start",token:3,life:0}});assert(!h.traceAiming);
 h.skillLock=0;stepAt(g,h,{trace:{action:"start",token:4,life:0}});assert(!h.traceAiming);
 start(g,h,1);removePlayer(g,h.slot);assert(!h.traceAiming&&!h.traceChannel);
});
test("classic physical stations are independent of quest stage; no arbitrary coordinates",()=>{
 const g=world({dormV2:false,second:false}),h=g.ghost;
 start(g,h);const rows=traceTargets(g,h);assert(rows.every(q=>q.id.startsWith("classic:station:")));assert(rows.length>=1);
 const q=rows.find(q=>traceStationLanding(g,q.id)&&(()=>{const a=aim(h,q);return traceAimTarget(g,h,a.yaw,a.pitch)?.id===q.id})()),ch=release(g,h,q);assert(ch);ticks(g,h,1.5);assert.equal(h.traceArrivalSeq,1);assert(clear(h.x,h.z,h.floor,false,false,g));
});

test("all five hunters walk and sprint while aiming indefinitely; skill and attack cannot interleave",()=>{
 for(const type of ["warden","doll","blackout","cursedDoll","shadow"]){
  const g=world({type,second:false}),h=g.ghost;
  Object.assign(h,{x:0,z:-9.8,floor:2,v2:true});
  const base={x:h.x,z:h.z};start(g,h);ticks(g,h,.25,{yaw:Math.PI/2,forward:1,run:true,attack:true,skill:true});
  assert(Math.hypot(h.x-base.x,h.z-base.z)>.7,type);assert(h.traceAiming&&!h.attack&&!h.dash&&!h.power&&!h.shadowActive);
  ticks(g,h,13);assert(h.traceAiming,type);ticks(g,h,110);assert(h.traceAiming,type);assert.equal(h.perkRecharge||0,0);assert.equal(h.traceAimRemaining,undefined);
  stepAt(g,h,{trace:command(h,"cancel")});assert(!h.traceAiming);
 }
});
test("four successful warps in one round, exactly 150s recharge from arrival, fast release without acknowledgement",()=>{
 const g=world({second:false}),h=g.ghost;Object.assign(g.players[0],{floor:1,x:19,z:0});Object.assign(g.players[1],{floor:1,x:19,z:2});
 for(let k=1;k<=4;k++){
  // Generate exact expected aim in a short preview-only copy; the actual
  // host has never entered aim when the paired start/release arrives.
  const q=traceTargets(g,{...h,traceAiming:true}).find(q=>traceStationLanding(g,q.id)&&(Math.hypot(q.x-h.x,q.z-h.z)>2||q.floor!==h.floor)&&(()=>{const a=aim(h,q);return Math.abs(a.pitch)<1.24&&traceAimTarget(g,{...h,traceAiming:true},a.yaw,a.pitch)?.id===q.id})());assert(q);
  const a=aim(h,q);assert.equal(traceAimTarget(g,{...h,traceAiming:true},a.yaw,a.pitch)?.id,q.id);
  stepAt(g,h,{yaw:a.yaw+Math.PI,pitch:a.pitch,trace:[command(h,"start",k),{...command(h,"release",k),...a}]});assert(h.traceChannel);assert.equal(h.perkRecharge||0,0);
  ticks(g,h,1.5,{attack:true,forward:1});assert.equal(h.traceArrivalSeq,k);assert.equal(h.perkRecharge,150);assert(!h.attack);
  tickPerks(h,149.99);assert(h.perkRecharge>0);tickPerks(h,.02);assert.equal(h.perkRecharge||0,0);
 }
 assert.equal(h.traceUses,undefined);
});
test("15 degree tolerance and no safe fallback gives no cooldown",()=>{
 assert.equal(TRACE.coneDegrees,15);const g=world({second:false}),h=g.ghost;start(g,h);const q=traceTargets(g,h).find(r=>traceStationLanding(g,r.id)&&(()=>{const a=aim(h,r);return traceAimTarget(g,h,a.yaw,a.pitch)?.id===r.id})()),a=aim(h,q);assert(traceAimTarget(g,h,a.yaw,a.pitch));
 const ch=release(g,h,q);assert(ch);
 // Surround the entire candidate disc with actual active actor positions
 // in the fixture (not a live game roster) to exhaust all landing options.
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)g.players[100+(i+2)*5+j+2]={...g.players[0],x:ch.x+i*.8,z:ch.z+j*.8,floor:ch.floor,hidden:0,eliminated:false,escaped:false};
 assert.equal(traceLanding(g,h,ch),null);
 delete h.traceChannel;h.traceChannel={...ch,remaining:0};
 // Call the host tick directly with the synthetic crowded geometry.
 return import("../src/trace-perk.js").then(({tickTrace})=>{tickTrace(g,h,.025);assert.equal(h.perkRecharge||0,0);assert.equal(h.traceOutcome.reason,"no-landing");});
});

test("dorm native flight crossing works in trace aim without lock",()=>{
 const g=world({second:false}),h=g.ghost;Object.assign(h,{x:20,z:-6.2,floor:1,v2:true});start(g,h);
 for(let i=0;i<100&&h.floor!==2;i++)stepAt(g,h,{yaw:0,forward:1});assert.equal(h.floor,2);assert(h.traceAiming);
 for(let i=0;i<100&&h.floor!==1;i++)stepAt(g,h,{yaw:Math.PI,forward:1});assert.equal(h.floor,1);assert(h.traceAiming);
});

test("completed dorm machine remains selectable, catalogue and labels never disclose progress/order or roster",()=>{
 const g=world({second:false}),h=g.ghost;start(g,h);const initial=traceTargets(g,h),tools=target(g,"tools"),q=initial.find(r=>r.x===tools.x&&r.z===tools.z&&r.floor===tools.floor);assert(q);assert(complete(g,"tools"));assert.deepEqual(traceTargets(g,h),initial);g.order.reverse();assert.deepEqual(traceTargets(g,h),initial);
 assert(initial.every(r=>!('status' in r)&&!('step' in r)&&!('questId' in r)));assert(release(g,h,q));ticks(g,h,1.5);assert(h.traceArrivalSeq===1);
 const one=newGame([0,2],{dormV2:true,ghostSlot:2,ghostPerk:"trace"});assert.deepEqual(traceTargets(one,{...one.ghost,traceAiming:true}),initial);
});
test("angular boundary is truly 15 degrees",()=>{const g=world({second:false}),h=g.ghost;const row={id:"station",title:"station",x:h.x,z:h.z-10,floor:h.floor,y:height(h)+TRACE.eyeY};const p={...h,traceAiming:true,traceStations:[row]};assert.equal(traceAimTarget(g,p,14.99*Math.PI/180,0)?.id,row.id);assert.equal(traceAimTarget(g,p,15.01*Math.PI/180,0),null);});
