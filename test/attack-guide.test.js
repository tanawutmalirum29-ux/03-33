import test from "node:test";
import assert from "node:assert/strict";
import { newGame } from "../src/game.js";
import { attackGuide } from "../src/attack-guide.js";
import { attackRules,attackTarget,beginAttack,tickAttack } from "../src/ghost-combat.js";
import { useRoomDoor } from "../src/room-door.js";
function world(type="warden"){
 const g=newGame([0,1],{ghostSlot:1,ghostType:type});
 Object.assign(g.ghost,{x:0,z:-9,floor:3,active:true,yaw:0});
 Object.assign(g.players[0],{x:0,z:-8,floor:3});
 return g;
}
test("ready and active attack guide share actual range, angle, locked yaw and target checks",()=>{
 for(const type of ["warden","doll","blackout"]){
  const g=world(type),h=g.ghost,p=g.players[0],r=attackRules(h);
  p.z=h.z+r.reach-.02;
  const ready=attackGuide(g,h,true,0);assert.equal(ready.reach,r.reach);assert.equal(ready.angle,r.angle);
  assert(ready.hit);assert(attackTarget(g,0));assert(!attackGuide(g,p,false,0));
  p.z=h.z+r.reach+.02;assert(!attackGuide(g,h,true,0).hit);assert(!attackTarget(g,0));
  p.z=h.z+1;p.x=0;assert(beginAttack(h));h.yaw=Math.PI/2;
  const locked=attackGuide(g,h,true,Math.PI);assert.equal(locked.yaw,0);assert(locked.hit);
  const human=attackGuide(g,p,false,Math.PI);assert.equal(human.yaw,0);assert.equal(human.phase,"windup");assert.equal(human.hit,false);
  p.floor=2;assert(!attackGuide(g,p,false,0));p.floor=3;p.hidden=301;assert(!attackGuide(g,p,false,0));
 }
});
test("closed doorway blocks both damage targeting and survivor range warning; hidden and cloak cannot reveal",()=>{
 const g=world(),h=g.ghost,p=g.players[0];
 Object.assign(p,{x:-2.5,z:-9,floor:3,yaw:-Math.PI/2,pitch:0});Object.assign(h,{x:-1.3,z:-9,floor:3,yaw:-Math.PI/2});
 assert(useRoomDoor(g,p));assert(!attackTarget(g,h.yaw));assert(beginAttack(h));assert(!attackGuide(g,p,false,0));
 const a=world("blackout");a.ghost.power=6;assert(!attackGuide(a,a.players[0],false,0));assert(attackGuide(a,a.ghost,true,0));assert(beginAttack(a.ghost));assert(attackGuide(a,a.players[0],false,0));
});

test("v0.11.53 all three real swings extend 20% of reach and 10% of total arc, including aim preview",()=>{
 const old={warden:[1.9,90],doll:[1.7,75],blackout:[1.6,100]};
 for(const [kind,[oldReach,oldArc]] of Object.entries(old)){
  const fresh=()=>{const g=world(kind);g.players[0].shield=0;return g;};
  const g=fresh(),r=attackRules(g.ghost);
  assert(Math.abs(r.reach-oldReach*1.2)<1e-9);
  assert(Math.abs(r.angle-oldArc*1.1)<1e-9);
  g.players[0].z=g.ghost.z+(oldReach+r.reach)/2;
  assert(attackGuide(g,g.ghost,true,0).hit,kind+" newly reachable");
  assert(beginAttack(g.ghost));assert(tickAttack(g,r.windup),kind+" actual hit in expanded reach");
  const outside=fresh();outside.players[0].z=outside.ghost.z+r.reach+.02;
  assert(!attackGuide(outside,outside.ghost,true,0).hit);
  assert(beginAttack(outside.ghost));assert(!tickAttack(outside,r.windup+r.strike+.01));
  assert.equal(outside.ghost.attack.outcome,"miss");
  for(const [angle,allowed] of [[(oldArc+r.angle)/4,true],[r.angle/2+.2,false]]){
   const a=fresh(),theta=angle*Math.PI/180,p=a.players[0],h=a.ghost;
   p.x=h.x+Math.sin(theta);p.z=h.z+Math.cos(theta);
   assert.equal(attackGuide(a,h,true,0).hit,allowed,kind+" at "+angle);
   assert(beginAttack(h));assert.equal(!!tickAttack(a,r.windup+r.strike+.01),allowed);
  }
 }
});
