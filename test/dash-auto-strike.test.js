import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {HIT_RECOVERY_SECONDS,DASH_STRIKE_CONTACT,attackReady,attackRules,beginAttack} from "../src/ghost-combat.js";
import {DASH} from "../src/ghost-powers.js";
import {activate,stunGhost,ghosts} from "../src/abilities.js";
import {hunters,asHunter} from "../src/hunters.js";
const dt=.025,idle={yaw:Math.PI,pitch:0,forward:0,right:0,light:false,run:false};
function setup(type="warden",dual=false){
 const g=newGame(dual?[0,1,2,3]:[0,1,2],{dormV2:dual,ghostSlot:2,secondGhost:dual?{slot:3,type,perk:"bloodlust"}:null,ghostType:type,rescuePilot:true,ghostPerk:"bloodlust"});
 const h=dual?g.partner:g.ghost;
 Object.assign(g.players[0],{x:dual?8:0,z:-7,floor:dual?2:3,shield:0,light:false});
 Object.assign(g.players[1],{x:dual?8:0,z:8,floor:dual?3:2,shield:0,light:false});
 Object.assign(h,{active:true,skillLock:0,wakeRemaining:0,x:g.players[0].x,z:-8,floor:g.players[0].floor,yaw:0});
 return {g,h,p:g.players[0],q:g.players[1],slot:h.slot};
}
const tick=(g,slot,command={})=>step(g,{[slot]:{...idle,...command}},dt);
const until=(g,slot,predicate,max=200,command={})=>{for(let i=0;i<max&&!predicate();i++)tick(g,slot,command);assert(predicate(),"expected state not reached");};
test("everyone's actual wound, rescue down and nonterminal death use exact 2.8s wipe and unlock, both real hunter slots",()=>{
 for(const dual of [false,true])for(const type of ["warden","doll","blackout"])for(const outcome of ["wound","down","death"]){
   const {g,h,p,q,slot}=setup(type,dual);
   if(outcome!=="wound"){p.lives=1;p.hits=1;}
   if(outcome==="death")p.downCount=3; // fourth final-heart contact, teammate still alive.
   tick(g,slot,{attack:true});until(g,slot,()=>h.catches===1);
   assert.equal(p.lives,outcome==="death"?0:1);
   assert.equal(!!p.downed,outcome==="down");
   assert.equal(!!p.eliminated,outcome==="death");
   assert.equal(g.result,"");
   assert.equal(h.attack.outcome,"hit");assert.equal(h.attack.duration,HIT_RECOVERY_SECONDS);assert.equal(h.delay,HIT_RECOVERY_SECONDS);
   const {x,z}=h;
   if(outcome==="death"){
     assert.equal(h.rescueRecovery,true);
     const projected=stateFor(g,1),seen=dual?projected.partner:projected.ghost;
     assert.equal(seen.x,x);assert.equal(seen.z,z);assert.equal(seen.rescueRecovery,true);assert.equal(seen.attack.duration,2.8);
   }
   h.recharge=0; // no pre-existing skill cooldown; recovery alone must block.
   for(let i=0;i<111;i++){tick(g,slot,{attack:true,skill:true,forward:1});assert.equal(h.x,x);assert.equal(h.z,z);assert.equal(h.catches,1);assert(!attackReady(h));assert.equal(h.recharge,0);}
   tick(g,slot,{attack:true,skill:true});
   assert(attackReady(h),type+" "+outcome);assert.equal(h.delay,0);assert.equal(h.attack,null);
   assert.equal(h.x,x);assert.equal(h.z,z);assert(!h.rescueRecovery);
   // A new ordinary swing is now legal; no buffered attack from recovery.
   tick(g,slot,{attack:true});assert.equal(h.attack?.phase,"windup");
 }
});
test("Warden dash starts a single prepared swing and auto-hits at legal range without a second tap",()=>{
 for(const dual of [false,true]){
  const {g,h,p,slot}=setup("warden",dual);
  h.z=dual?-9.8:-13;if(dual)p.z=-4;const start=h.z;
  tick(g,slot,{skill:true,attack:true});
  assert.equal(h.attackSeq,1);assert.equal(h.attack.phase,"windup");assert(h.attack.fromDash);assert.equal(h.dash.phase,"windup");
  for(let i=0;i<12;i++)tick(g,slot,{yaw:0,forward:1,skill:true,attack:true});
  assert.equal(h.z,start);assert.equal(h.catches,0);
  until(g,slot,()=>h.attack?.phase==="strike",60,{yaw:0,attack:true});
  assert.equal(h.catches,0);assert.equal(h.attack.remaining,attackRules(h).strike);
  tick(g,slot,{yaw:0,attack:true});assert.equal(h.catches,0);
  tick(g,slot,{yaw:0,attack:true});assert.equal(h.catches,1);
  assert(Math.abs(h.attack.strikeElapsed-DASH_STRIKE_CONTACT)<1e-9);
  assert(h.z>start&&h.z-start<DASH.distance);
  assert(!h.dash);assert.equal(h.attackSeq,1);assert.equal(h.attack.outcome,"hit");assert.equal(h.attack.duration,2.8);
  assert.equal(p.lives,1);assert(h.recharge>ghosts.warden.cooldown-ghosts.warden.duration-attackRules(h).strike);
  for(let i=0;i<110;i++)tick(g,slot,{attack:true,skill:true});
  assert.equal(h.catches,1);assert.equal(h.attackSeq,1);
 }
});
test("empty Warden dash retains its full 7m then one miss, wall impact retains 0.8s and cannot hit through wall",()=>{
 const a=setup();a.p.floor=2;a.h.z=-15;
 const start=a.h.z;tick(a.g,a.slot,{skill:true});
 until(a.g,a.slot,()=>a.h.attack?.phase==="recovery");
 assert(Math.abs(a.h.z-start-DASH.distance)<1e-8);
 assert.equal(a.h.attack.outcome,"miss");assert.equal(a.h.attack.duration,attackRules(a.h).recovery*.75);assert.equal(a.h.attackSeq,1);assert.equal(a.h.catches,0);
 const b=setup();
 Object.assign(b.h,{x:6.75,z:-9,floor:3,yaw:Math.PI/2});Object.assign(b.p,{x:7.45,z:-9,floor:3});
 tick(b.g,b.slot,{skill:true,yaw:-Math.PI/2});
 until(b.g,b.slot,()=>b.h.dash?.phase==="impact");
 assert.equal(b.h.dash.remaining,DASH.impact);assert.equal(b.h.attack.outcome,"miss");assert.equal(b.h.catches,0);
 assert(b.h.x<6.79);
 for(let i=0;i<32;i++)tick(b.g,b.slot,{attack:true,skill:true});
 assert.equal(b.h.dash,undefined);assert.equal(b.h.attackSeq,1);
});
test("preparation stun interrupts auto-swing; shield still blocks and retired Last Chance cannot absorb a hit",()=>{
 const a=setup();tick(a.g,a.slot,{skill:true});assert(a.h.dash);assert(stunGhost(a.g,.2));
 assert(!a.h.dash);assert.equal(a.h.attack.outcome,"interrupted");assert.equal(a.h.catches,0);
 for(const blocked of ["shield","last"]){
   const {g,h,p,slot}=setup();
   if(blocked==="shield"){p.shield=3;p.perk="adrenaline";}
   else{p.lives=1;p.hits=1;p.perk="lastchance";}
   tick(g,slot,{skill:true});until(g,slot,()=>h.attack?.phase==="recovery");
   if(blocked==="shield"){assert.equal(h.catches,0);assert.equal(h.attack.outcome,"blocked");assert.equal(h.attack.duration,attackRules(h).recovery);assert(!p.adrenalinePending);}
   else{assert.equal(h.catches,1);assert.equal(h.attack.outcome,"hit");assert(p.downed);}
 }
});

test("runner may physically leave the auto-strike cone during the visible contact lead",()=>{
 const {g,h,p,slot}=setup();h.z=-13;
 tick(g,slot,{skill:true});until(g,slot,()=>h.attack?.phase==="strike");
 assert.equal(h.catches,0);
 // An ordinary real sprint input away from the hunter clears the exact
 // outer reach before contact (no fixture teleport during the swing).
 for(let i=0;i<8;i++)step(g,{[slot]:{...idle},0:{...idle,forward:1,run:true,yaw:Math.PI}},dt);
 assert.equal(h.catches,0);assert.equal(p.lives,2);assert.equal(h.attack.outcome,"miss");
});

test("terminal last-survivor death commits the 2.8s wipe state without delaying the game result",()=>{
 for(const type of ["warden","doll","blackout"]){
   const g=newGame([0,1],{ghostSlot:1,ghostType:type}),p=g.players[0],h=g.ghost;
   Object.assign(p,{x:0,z:-7,floor:3,lives:1,hits:1,shield:0});
   Object.assign(h,{x:0,z:-8,floor:3,active:true,skillLock:0,wakeRemaining:0,yaw:0});
   tick(g,1,{attack:true});until(g,1,()=>g.result==="lost");
   assert.equal(h.catches,1);assert.equal(h.attack.outcome,"hit");assert.equal(h.attack.duration,2.8);assert.equal(h.attack.remaining,2.8);assert.equal(h.delay,2.8);
   assert.equal(p.eliminated,true);assert.equal(g.roundOutcome.winner,"hunter");
 }
});

test("a legal ward after dash travel but before visible contact interrupts the prepared swing",()=>{
 const {g,h,p,slot}=setup();h.z=-13;
 tick(g,slot,{skill:true});until(g,slot,()=>h.attack?.phase==="strike");
 assert.equal(h.catches,0);assert(!h.dash);
 step(g,{[slot]:{...idle},0:{...idle,yaw:0,ward:true}},dt);
 assert(p.wardHit);assert(h.stun>0);assert.equal(h.catches,0);
 assert.equal(h.attack.outcome,"interrupted");assert.equal(h.attackSeq,1);
});

test("AI hunter never teleports after either a first wound or a nonterminal lethal hit",()=>{
 for(const dormV2 of [false,true])for(const type of ["warden","doll","blackout"])for(const final of [false,true]){
  const g=newGame(final?[0,1]:[0],{dormV2,ghostType:type,rescuePilot:false,difficulty:"normal"});
  const h=g.ghost,p=g.players[0],x=dormV2?8:0,floor=dormV2?2:3;
  Object.assign(h,{x,z:-8,floor,active:true,skillLock:0,wakeRemaining:0,yaw:0});
  Object.assign(p,{x,z:-7,floor,shield:0,lives:final?1:2,hits:final?1:0});
  if(final)Object.assign(g.players[1],{x,z:8,floor:dormV2?3:2,v2:dormV2});
  for(let i=0;i<100&&!h.catches;i++)step(g,{},dt);
  assert.equal(h.catches,1,[dormV2,type,final]);
  assert(!g.result,"other living survivor or first wound");
  assert.equal(h.attack.duration,2.8);
  const at={x:h.x,z:h.z,floor:h.floor};
  for(let i=0;i<112;i++){step(g,{},dt);assert.deepEqual({x:h.x,z:h.z,floor:h.floor},at);}
  assert(!h.attack);assert(!h.delay);
 }
});
