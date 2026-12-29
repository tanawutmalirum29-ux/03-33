import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {osmanState,cameraControl,cameraPortal,resetOsmanCooldown,beginOsmanCapture,advanceOsmanWorld,hitOsmanEcho,osmanReturnSkill,osmanSurvivorGoal} from "../src/osman-world.js";
import {clear,sight} from "../src/floor.js";
const at=(q,c,along)=>({...q,x:q.x+Math.sin(c.yaw)*along,z:q.z+Math.cos(c.yaw)*along});
function setup(map,level="expert",lives=2){
 const g=createBotArena({map,mapScope:"full",survivorCount:1,hunterCount:1,survivorsLevel:level,huntersLevel:"hard",survivors:[{role:"runner",perk:"composure"}],hunters:[{role:"osman",perk:"silent"}]},()=>.5);
 const p=g.players[0],h=g.ghost,c=g.photoCameras[0],q=cameraPortal(c);
 Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,delay:0,skillLock:0});
 Object.assign(p,at(q,c,.65),{lives,shield:0});
 resetOsmanCooldown(g,h);assert(beginOsmanCapture(g,h,c.id));advanceOsmanWorld(g,1.5);
 const w=osmanState(g).world,e=w.echoes.get("0");
 Object.assign(h,at(q,c,.1),{worldId:w.id,yaw:c.yaw});
 for(let i=0;i<lives;i++)assert(hitOsmanEcho(g,h,e.id,{legal:()=>true}));
 assert(e.downed);
 assert(osmanReturnSkill(g,h,{valid:()=>true}));
 Object.assign(h,{active:false,wakeRemaining:300,skillLock:300});
 return {g,p,h,c,q,w,e};
}
for(const map of ["dorm","hospital"]){
 test(map+" expert prioritizes an actionable photo rescue when safe, not when already at one heart",()=>{
  const {g,p,w,e}=setup(map);
  assert(osmanSurvivorGoal(g,0,p)?.portal);
  p.lives=1;assert.equal(osmanSurvivorGoal(g,0,p),null);
  p.lives=2;e.damageCharged=true;assert.equal(osmanSurvivorGoal(g,0,p),null);
  e.damageCharged=false;w.expires=osmanState(g).clock+1;assert.equal(osmanSurvivorGoal(g,0,p),null);
 });
 test(map+" expert does not override ordinary defense while a visible hunter threatens a photo rescue",()=>{
  const {g,p,h,c,q,w,e}=setup(map);
  Object.assign(p,e.pose,{worldId:w.id});
  Object.assign(h,at(q,c,.1),{worldId:w.id,active:true,delay:0,stun:0,yaw:c.yaw});
  assert(clear(h.x,h.z,h.floor,true,true,g)&&sight(p,h,g));
  assert.deepEqual(osmanSurvivorGoal(g,0,p),{evade:true});
  h.stun=2;assert(osmanSurvivorGoal(g,0,p)?.protect);
 });
 test(map+" expert bot enters a camera and saves its own image using normal host inputs",()=>{
  const {g,p,w,e}=setup(map);
  let entered=false;
  for(let n=0;n<800&&e.downed&&!g.result;n++){
    advanceRound(g,{},.025);
    entered||=p.worldId===w.id;
  }
  assert(entered,"used a real camera portal");
  assert(!e.downed,"completed own three-second protect without direct state mutation");
  assert.equal(e.hearts,1);assert.equal(p.lives,2);
 });
}
