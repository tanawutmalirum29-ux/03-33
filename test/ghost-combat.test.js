import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,RULES } from "../src/game.js";
import { GHOST_ATTACKS,attackRules,attackReady } from "../src/ghost-combat.js";
import { stunGhost } from "../src/abilities.js";
const idle={yaw:Math.PI,pitch:0,light:false,forward:0,right:0,run:false};
function world(type="warden",bot=false){
  const g=newGame(bot?[0,1]:[0,1,2],{ghostSlot:bot?null:2,ghostType:type,rescuePilot:true});
  Object.assign(g.players[0],{x:0,z:-7,floor:3,shield:0});
  Object.assign(g.players[1],{x:11,z:-7,floor:2,shield:0});
  Object.assign(g.ghost,{x:0,z:-8,floor:3,yaw:0,active:true});
  return g;
}
function ticks(g,seconds,command={}){
 const n=Math.ceil(seconds/.025);
 for(let i=0;i<n;i++)step(g,g.ghost.slot===null?{}:{[g.ghost.slot]:{...idle,...(i===0?command:{})}},.025);
}
test("manual ghost cannot injure through contact, then a real attack captures once only",()=>{
 for(const type of Object.keys(GHOST_ATTACKS)){
  const g=world(type),p=g.players[0],r=attackRules(g.ghost);ticks(g,2);assert.equal(g.ghost.catches,0);
  ticks(g,r.windup/2,{attack:true});assert.equal(g.ghost.catches,0);assert.equal(g.ghost.attack.phase,"windup");
  ticks(g,r.windup+r.strike);assert.equal(g.ghost.catches,1);assert(p.downed);assert.equal(p.hits,0);
  ticks(g,2,{attack:true});assert.equal(g.ghost.catches,1);
 }
});
test("face, range, floor, shielding and dodge are evaluated at impact",()=>{
 for(const variant of ["back","range","floor","shield","dodge","hidden"]){
  const g=world(),p=g.players[0];
  ticks(g,.15,{attack:true,yaw:variant==="back"?0:Math.PI});
  if(variant==="range"||variant==="dodge")p.z=-4;
  if(variant==="floor")p.floor=2;
  if(variant==="shield")p.shield=8;
  if(variant==="hidden")p.hidden=303;
  ticks(g,.6);assert.equal(g.ghost.catches,0,variant);assert(!p.downed);
  assert.equal(g.ghost.attack.phase,"recovery");
  ticks(g,2);assert(attackReady(g.ghost));
 }
});
test("stun cancels the windup and repeated attack cannot bypass cooldown",()=>{
 const g=world();ticks(g,.1,{attack:true});stunGhost(g,.3);
 ticks(g,1,{attack:true});assert.equal(g.ghost.catches,0);assert(!attackReady(g.ghost));
 ticks(g,1);assert(attackReady(g.ghost));ticks(g,.5,{attack:true});assert.equal(g.ghost.catches,1);
});
test("bot requests the same windup and can be dodged",()=>{
 const g=world("warden",true);ticks(g,.1);assert.equal(g.ghost.attack.phase,"windup");assert.equal(g.ghost.catches,0);
 g.players[0].z=-4;ticks(g,.5);assert.equal(g.ghost.catches,0);assert.equal(g.ghost.attack.phase,"recovery");
});

test("unprotected survivor bot responds to a visible windup and flees the longer melee reach",()=>{
 const g=newGame([0,1],{ghostSlot:0,botSlots:[1],difficulty:"easy",ghostType:"warden"});
 const p=g.players[1];
 Object.assign(p,{x:0,z:-6.2,floor:3,yaw:0,items:[],recharge:5});
 Object.assign(g.ghost,{x:0,z:-8,floor:3,yaw:0,active:true});
 ticks(g,.025,{attack:true});
 assert.equal(g.ghost.attack.phase,"windup");
 const before=p.z;
 ticks(g,.15);
 assert(p.z>before+.10,"bot must move outward during the visible windup");
 ticks(g,.35);
 assert.equal(g.ghost.catches,0);
});

test("held movement never blocks an attack; all ghost types stop on the attack tick and resume with the same held input",()=>{
 for(const type of Object.keys(GHOST_ATTACKS))for(const run of [false,true])for(const direction of [{forward:1,right:0},{forward:-1,right:0},{forward:0,right:1}]){
   const g=world(type),h=g.ghost;
   // Clear central corridor, no victim within reach: uninterrupted miss.
   Object.assign(h,{x:0,z:-9,floor:3});
   Object.assign(g.players[0],{x:14.2,z:-7,floor:2});
   Object.assign(g.players[1],{x:14.2,z:-10,floor:2});
   const move={...idle,...direction,run};
   step(g,{2:{...move}},.025);
   assert(h.motion>0, type+" initial move");
   const x=h.x,z=h.z,seq=h.attackSeq;
   step(g,{2:{...move,attack:true}},.025);
   assert.equal(h.attack.phase,"windup");
   assert.equal(h.attackSeq,seq+1);
   assert.equal(h.motion,0);assert.equal(h.x,x);assert.equal(h.z,z);
   while(h.attack?.phase==="windup"||h.attack?.phase==="strike"){
     step(g,{2:{...move}},.025);
     assert.equal(h.motion,0);assert.equal(h.x,x);assert.equal(h.z,z);
   }
   assert.equal(h.attack.phase,"recovery");
   step(g,{2:{...move}},.025);
   assert(h.motion>0,type+" resumes without releasing direction");
   assert.equal(h.attackSeq,seq+1);assert.equal(h.catches,0);
 }
});
