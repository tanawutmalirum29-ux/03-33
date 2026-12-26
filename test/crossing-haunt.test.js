import test from "node:test";
import assert from "node:assert/strict";
import { newGame, stateFor, step } from "../src/game.js";
import { clear, south } from "../src/floor.js";
import { powerLevel } from "../src/power.js";
import { tickHaunts, hauntFor, crossingVisible, crossingAt, hauntCue, HAUNT_RULES, CROSSING_RULES } from "../src/haunt-events.js";
function world(floor=3,direction=1){
 const g=newGame([0,1,2],{ghostSlot:2});
 g.fuses.forEach(f=>f.taken=true);g.installed=2;g.stage="bells";
 Object.assign(g.players[0],{x:direction>0?4.1:10,z:south,floor,yaw:-direction*Math.PI/2,pitch:0,light:false,shield:0,motion:0});
 Object.assign(g.players[1],{x:0,z:-9,floor:floor===3?2:3});
 Object.assign(g.ghost,{x:14.2,z:-18.5,floor,active:true,delay:0});
 tickHaunts(g,.025);tickHaunts(g,HAUNT_RULES.grace+.025);
 return g;
}
function start(g){g.players[0].motion=1;tickHaunts(g,.025);return hauntFor(g,0);}
test("actual movement starts a private south passage event on either floor and direction",()=>{
 for(const floor of [2,3])for(const direction of [1,-1]){
   const g=world(floor,direction),p=g.players[0];assert.equal(hauntFor(g,0),null);assert(clear(p.x,p.z,p.floor));
   step(g,{0:{yaw:p.yaw,pitch:0,light:false,forward:1,right:0,run:false}},.025);
   const e=hauntFor(g,0);assert.equal(e?.kind,"crossing");assert.equal(e.floor,floor);
   assert.equal(Math.sign(e.secondX-e.x),direction);assert(Math.abs(Math.abs(e.secondX-e.x)-3.55)<1e-8);
   assert.equal(hauntCue(e).sound,"hauntCrossKnock");assert.equal(powerLevel(g),2);
   assert.equal(stateFor(g,1).haunt,null);assert.equal(stateFor(g,2).haunt,null);
   const frame=structuredClone(stateFor(g,0));assert.deepEqual(hauntFor(frame,0),e);
   assert.equal(hauntFor(frame,1),null);
 }
});
test("two slow, bounded sequential dips with full recovery; no change to shared game",()=>{
 const g=world();g.players[0].motion=1;const before=JSON.stringify(g);tickHaunts(g,.025);
 const e=hauntFor(g,0);assert(e);assert.equal(JSON.stringify(g),before);
 const first=crossingAt({...e,age:1.12}),second=crossingAt({...e,age:2.72});
 assert(first.lamps[0].dim>.8&&first.lamps[1].dim===0);
 assert(second.lamps[0].dim===0&&second.lamps[1].dim>.8);
 for(let i=0;i<440;i++){const v=crossingAt({...e,age:i/100});assert(v.lamps.every(lamp=>lamp.dim>=0&&lamp.dim<=.86));assert(v.lamps.filter(lamp=>lamp.dim>0).length<=1);}
 assert(crossingAt({...e,age:4.2}).lamps.every(lamp=>lamp.dim===0));
 assert.equal(crossingAt({...e,age:CROSSING_RULES.duration}),null);
 tickHaunts(g,2.72);assert.equal(JSON.stringify(g),before);assert(crossingVisible(g,0).lamps[1].dim>.8);
 assert.equal(g.ghost.noises.length,0);
});
test("fake footsteps follow only movement, stop instantly with a silent caption, never resume",()=>{
 const g=world();assert(start(g));tickHaunts(g,.94);
 const stepCue=hauntCue(hauntFor(g,0));assert.equal(stepCue.sound,"hauntStep");
 g.players[0].motion=0;tickHaunts(g,.025);
 const stop=hauntCue(hauntFor(g,0));assert.equal(stop.silent,true);assert.equal(stop.sound,undefined);
 g.players[0].motion=1;tickHaunts(g,.8);
 assert.equal(hauntCue(hauntFor(g,0)),null);
 assert.equal(g.ghost.noises.length,0);
});
test("no event in wrong corridor, unpowered, not moving, ghost threats or companion nearby",()=>{
 for(const change of [
   g=>g.players[0].z=-21.5,g=>g.players[0].yaw=0,g=>g.players[0].hidden=301,g=>g.players[0].shield=5,
   g=>g.players[0].camera=0,g=>g.players[0].bot=true,g=>g.installed=1,
   g=>Object.assign(g.players[1],{x:5,z:south,floor:3}),g=>Object.assign(g.ghost,{x:6,z:south,floor:3}),
 ]){const g=world();change(g);assert.equal(start(g),null);}
 const still=world();tickHaunts(still,10);assert.equal(hauntFor(still,0),null);
 const early=newGame([0]);early.installed=2;Object.assign(early.players[0],world().players[0],{motion:1});
 tickHaunts(early,.025);tickHaunts(early,7.9);assert.equal(hauntFor(early,0),null);
});
test("active event cancels for new danger, floor/room exit, camera, peer arrival; once per round",()=>{
 for(const change of [
   g=>g.players[0].z=-2,g=>g.players[0].floor=2,g=>g.players[0].camera=0,g=>g.players[0].shield=5,
   g=>Object.assign(g.players[1],{x:5,z:south,floor:3}),g=>Object.assign(g.ghost,{x:6,z:south,floor:3}),g=>g.installed=1,g=>g.result="won",
 ]){const g=world();assert(start(g));change(g);tickHaunts(g,.025);assert.equal(crossingVisible(g,0),null);}
 const g=world();assert(start(g));tickHaunts(g,5);assert.equal(hauntFor(g,0),null);
 tickHaunts(g,HAUNT_RULES.cooldown);assert.equal(start(g),null);
});
