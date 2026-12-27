import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step } from "../src/game.js";
import { guardDashReady, guardUsesLeft, GUARD_DASH } from "../src/abilities.js";
import { skillPresentation } from "../src/skill-ui.js";
import { useRoomDoor } from "../src/room-door.js";
const idle={forward:0,right:0,yaw:0,pitch:0,light:false,run:false};
function setup(){const g=newGame([0,1],{ghostSlot:1,careers:{0:"guard"},investigation:true});Object.assign(g.players[0],{x:0,z:-5,floor:3});Object.assign(g.ghost,{active:true,x:0,z:-9,floor:3});return g;}
const tick=(g,n,input)=>{for(let i=0;i<n;i++)step(g,{0:{...idle,...input,skill:!!input?.skill&&i===0}},.025);};
test("guard is a physical dash, consumes one use even on miss, never gets more than three charges and HUD shows count",()=>{
 const g=setup(),p=g.players[0],h=g.ghost;
 assert.equal(guardUsesLeft(p),3);assert(guardDashReady(g,p));tick(g,1,{skill:true});
 assert(p.guardDash);assert.equal(h.stun,0);assert(p.z<-5);assert.equal(guardUsesLeft(p),2);
 tick(g,25);assert(h.stun>1.9&&h.stun<=2.2);assert(p.guardHit);assert(!p.guardDash);
 assert.equal(skillPresentation(p).remaining,2);
 for(let i=0;i<2;i++){
   h.stun=0;h.stunRest=0;p.recharge=0;Object.assign(p,{x:0,z:-5,yaw:Math.PI});tick(g,24,{yaw:Math.PI,skill:true});
   assert(!p.guardHit);assert.equal(h.stun,0);
 }
 p.recharge=0;assert.equal(guardUsesLeft(p),0);assert(!guardDashReady(g,p));assert(skillPresentation(p).disabled);
 tick(g,1,{skill:true});assert(!p.guardDash);assert.equal(p.guardUses,3);
});
test("guard dash stops at closed real door, and protected / invisible ghost does not take a stun",()=>{
 const g=setup(),p=g.players[0],h=g.ghost;
 Object.assign(p,{x:-1.3,z:-9,floor:3,yaw:Math.PI/2});Object.assign(h,{x:-3.5,z:-9,floor:3});
 assert(useRoomDoor(g,{x:-2.5,z:-9,floor:3,yaw:-Math.PI/2,pitch:0}));
 tick(g,24,{yaw:Math.PI/2,skill:true});assert(p.x>-1.9);assert.equal(h.stun,0);assert(!p.guardHit);
 for(const type of ["gold","cloak","dash"]){
  const world=setup(),q=world.players[0],k=world.ghost;
  if(type==="gold")k.goldTime=5;if(type==="cloak"){k.type="blackout";k.power=5;}if(type==="dash")k.dash={phase:"travel",remaining:1,yaw:0,travelled:0};
  tick(world,24,{skill:true});assert.equal(k.stun,0);assert(!q.guardHit);
 }
});

test("actual ward and physical guard hit use their distinct base stun durations and multiplicative resistance",()=>{
 for(const [type,perk,installed,multiplier] of [
   ["warden",null,0,1], ["blackout",null,0,1], ["doll",null,0,.4],
   ["doll","lightborn",1,.4], ["doll","lightborn",2,.36],
 ]){
  for(const kind of ["ward","guard"]){
   const game=setup(),p=game.players[0],h=game.ghost;
   Object.assign(h,{type,perk});game.installed=installed;
   const full=multiplier*(kind==="ward"?3.5:2.2);
   tick(game,1,{[kind==="ward"?"ward":"skill"]:true});
   for(let n=0;n<25&&!h.stun;n++)tick(game,1);
   assert(kind==="ward"?p.wardHit:p.guardHit, type+" "+perk+" "+kind);
   assert(h.stun>=full-.025-1e-9&&h.stun<=full+1e-9, type+" "+kind+" "+h.stun);
   const until=Math.ceil(h.stun/.025);
   tick(game,until+1);
   assert.equal(h.stun,0);
   assert(h.stunRest>0,"one-second anti-chain immunity");
  }
 }
});
