import test from "node:test";
import assert from "node:assert/strict";
import { newGame, stateFor, step, removePlayer } from "../src/game.js";
import { tickHaunts, hauntFor, mimicAt, mimicVisible, mimicCue, HAUNT_RULES } from "../src/haunt-events.js";
import { clear, sight } from "../src/floor.js";

function world({solo=false,job="runner"}={}){
 const game=newGame(solo?[0]:[0,1,2],{ghostSlot:solo?null:2,careers:{0:job,1:"guard"}});
 game.installed=2;game.stage="bells";
 Object.assign(game.players[0],{x:14.2,z:-5.5,floor:3,yaw:0,shield:0,light:false});
 if(!solo)Object.assign(game.players[1],{x:0,z:-5.5,floor:2,shield:0});
 return game;
}
const ready=(g)=>{tickHaunts(g,.025);tickHaunts(g,HAUNT_RULES.grace+.025);return hauntFor(g,0);};
test("haunt selects one private, nonphysical teammate imitation only after power and grace",()=>{
 const g=world(),before=JSON.stringify(g);
 tickHaunts(g,.025);tickHaunts(g,7.9);assert.equal(hauntFor(g,0),null);
 tickHaunts(g,.2);const event=hauntFor(g,0);assert(event&&event.job==="guard"&&event.viewer===0);
 // No private director state stored in the game, no mutation of quests or physics.
 assert.equal(JSON.stringify(g),before);
 assert.deepEqual(stateFor(g,0).haunt,event);
 assert.equal(stateFor(g,1).haunt,null);assert.equal(stateFor(g,2).haunt,null);
 const frame=structuredClone(stateFor(g,0));
 assert.deepEqual(hauntFor(frame,0),event);assert.equal(hauntFor(frame,1),null);assert.equal(hauntFor(frame,2),null);
 assert.equal(frame.players[1].floor,2);
 assert(!JSON.stringify(stateFor(g,2)).includes('"kind":"mimic"'));
 assert.deepEqual(g.ghost.noises,[]);
 assert.equal(g.ghost.trail,null);
 event.age=999;assert.equal(hauntFor(g,0).age,0);
});
test("mimic does not affect items, player motion, damage, ghost hearing or result in real step loop",()=>{
 const a=world({solo:true});
 // Isolate the cosmetic mimic comparison from a randomly spawned active
 // hunter interrupting the grace period; separate tests below still assert
 // that real combat prevents the apparition. This is not a match simulation.
 a.ghost.delay=30;
 const b=structuredClone(a);
 // Time the event with the same real HP, player coordinates and ghost state.
 const keys={0:{yaw:0,pitch:0,light:false,forward:0,right:0,run:false}};
 for(let i=0;i<350;i++)step(a,keys,.025);
 assert(hauntFor(a,0));
 // Step identical ordinary input without directing an event to this viewer.
 // Use a second cloned world with no event eligibility during grace only.
 Object.assign(b.players[0],{yaw:Math.PI});
 const backwards={0:{...keys[0],yaw:Math.PI}};
 for(let i=0;i<350;i++)step(b,backwards,.025);
 assert.equal(hauntFor(b,0),null);
 b.players[0].yaw=a.players[0].yaw;
 assert.deepEqual(a,b);
});
test("solo night nurse, clear corridor path, no x-ray and sound cues separate from actor data",()=>{
 const g=world({solo:true,job:"blind"}),event=ready(g);
 assert.equal(event.job,"medic");assert.equal(event.colorSlot,1);
 assert.equal(mimicAt(event),null);
 assert(mimicCue(event));tickHaunts(g,.7);
 let visible=mimicVisible(g,0);assert(visible);
 assert(sight(g.players[0],visible.at));assert(clear(visible.at.x,visible.at.z,3));
 assert(!visible.at.active&&!visible.at.name&&!visible.at.light);
 for(let i=0;i<20;i++){
   const e=hauntFor(g,0);if(e){const at=mimicAt(e);if(at)assert(clear(at.x,at.z,at.floor));}
   tickHaunts(g,.1);
 }
 assert(mimicCue(hauntFor(g,0))===null||mimicCue(hauntFor(g,0)).id.endsWith(":2"));
 tickHaunts(g,2);assert.equal(hauntFor(g,0),null);
});
test("no events before power, when hidden/observing/spawn shielded, in combat, or with visible teammates",()=>{
 for(const mutate of [
  g=>{g.installed=1;g.stage="search";},g=>{g.players[0].hidden=307;},g=>{g.players[0].camera=0;},
  g=>{g.players[0].shield=1;},g=>{g.players[0].eliminated=true;},g=>{g.players[0].bot=true;},
  g=>{g.players[0].yaw=Math.PI;},g=>{g.players[0].floor=2;},g=>{g.ghost.windup=.2;g.ghost.victim="0";},
  g=>{Object.assign(g.ghost,{x:14.2,z:-7,floor:3,active:true});},
  g=>{Object.assign(g.players[1],{x:14.2,z:-12,floor:3});},g=>{g.result="won";},
 ]){
  const g=world();mutate(g);assert.equal(ready(g),null);
 }
});
test("event ends on capture/protection, disconnection and round change; cooldown survives cancellation",()=>{
 for(const mutate of [g=>g.players[0].shield=5,g=>g.players[0].hidden=307,g=>g.players[0].camera=0,g=>g.result="lost",g=>removePlayer(g,0)]){
  const g=world();assert(ready(g));mutate(g);tickHaunts(g,.1);
  assert.equal(hauntFor(g,0),null);
 }
 const g=world({solo:true});const first=ready(g);g.players[0].hidden=307;tickHaunts(g,.1);g.players[0].hidden=0;
 tickHaunts(g,44);assert.equal(hauntFor(g,0),null);
 tickHaunts(g,1);assert(hauntFor(g,0)?.id>first.id);
 assert.equal(hauntFor(world({solo:true}),0),null);
});
