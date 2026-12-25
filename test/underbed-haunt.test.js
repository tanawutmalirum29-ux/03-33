import test from "node:test";
import assert from "node:assert/strict";
import { newGame, stateFor, step } from "../src/game.js";
import { tickHaunts, hauntFor, notifyDrawerHaunt, underbedAt, underbedVisible, underbedSite, hauntCue, HAUNT_RULES, BED_HAUNT_RULES } from "../src/haunt-events.js";
import { opened, bit } from "../src/storage.js";
import { actionAt } from "../src/story.js";
import { desk, sight } from "../src/floor.js";
import { makeUnderbedHand, poseUnderbedHand } from "../src/haunt-visuals.js";

function world({number=302,team=true}={}){
 const g=newGame(team?[0,1,2]:[0,2],{ghostSlot:2});
 const r=desk(number),p=g.players[0];
 Object.assign(p,{x:r.wing+r.side*4.6,z:r.z,floor:Math.floor(number/100),yaw:-r.side*Math.PI/2,pitch:-.7,shield:0,light:false});
 if(team)Object.assign(g.players[1],{x:0,z:-5,floor:2});
 Object.assign(g.ghost,{active:true,delay:0,x:0,z:-18.5,floor:3});
 g.stage="search";g.keyRoom=305;g.fuses[0].taken=true;
 tickHaunts(g,.025);tickHaunts(g,BED_HAUNT_RULES.grace+.05);
 return g;
}
const input={yaw:-Math.PI/2,pitch:-.7,light:false,forward:0,right:0,run:false,use:true};
test("a real drawer-opening starts the private underbed event even before power restoration",()=>{
 const g=world(),p=g.players[0],expected=actionAt(g,p);assert.equal(expected.kind,"toggle");
 step(g,{0:{...input}},.025);
 assert(opened(g,expected.type,expected.number));
 const e=hauntFor(g,0);assert(e&&e.kind==="underbed"&&e.room===302);
 assert.equal(g.installed,0);assert.equal(g.players[0].lives,2);
 assert.equal(stateFor(g,1).haunt,null);assert.equal(stateFor(g,2).haunt,null);
 const snapshot=structuredClone(stateFor(g,0));
 assert.deepEqual(hauntFor(snapshot,0),e);assert.equal(hauntFor(snapshot,1),null);
 assert(!JSON.stringify(stateFor(g,2)).includes("underbed"));
 assert.equal(hauntCue(e).sound,"hauntScrape");
 tickHaunts(g,1.55);const visual=underbedVisible(g,0);assert(visual&&visual.at.reach>.9);
 assert.equal(hauntCue(visual.event).sound,"hauntTap");
 assert(sight(p,visual.at));
 assert(g.players[0].items.length===2);
});
test("no event for closing, wrong container type, non-bed rooms, early ghost or busy/nearby actors",()=>{
 for(const number of [307,308,309,310,311,201,202,210,212])assert.equal(underbedSite(number),null);
 for(const mutate of [
  g=>g.players[0].hidden=302,g=>g.players[0].camera=0,g=>g.players[0].shield=1,
  g=>g.players[0].eliminated=true,g=>g.players[0].bot=true,g=>g.ghost.delay=1,
  g=>g.ghost.active=false,g=>{Object.assign(g.ghost,{x:4.6,z:-4,floor:3});},
  g=>Object.assign(g.players[1],{x:4.4,z:-2,floor:3}),g=>{g.players[1].hidden=302;},
  g=>g.result="won",
 ]){
  const g=world();g.drawers|=bit(302);mutate(g);
  assert(!notifyDrawerHaunt(g,0,{kind:"toggle",type:"drawers",number:302}));assert.equal(hauntFor(g,0),null);
 }
 const g=world();const action={kind:"toggle",type:"drawers",number:302};
 assert(!notifyDrawerHaunt(g,0,action)); // closed now
 g.cupboards|=bit(302);assert(!notifyDrawerHaunt(g,0,{...action,type:"cupboards"}));
 const early=newGame([0,2],{ghostSlot:2});Object.assign(early.players[0],g.players[0]);early.ghost.active=true;early.drawers|=bit(302);
 assert(!notifyDrawerHaunt(early,0,action));
});
test("visual event is presentation only, cannot emit noise, mutate items or hold the room open",()=>{
 const g=world(),action={kind:"toggle",type:"drawers",number:302};g.drawers|=bit(302);
 const before=JSON.stringify(g);
 assert(notifyDrawerHaunt(g,0,action));assert.equal(JSON.stringify(g),before);
 tickHaunts(g,1.2);assert(underbedVisible(g,0));
 const event=hauntFor(g,0),position=underbedAt(event);
 assert(Number.isFinite(position.y));assert(position.reach>0&&position.reach<=1);
 // No interception of input/collision: exiting the room immediately cancels.
 Object.assign(g.players[0],{x:0,z:-2});tickHaunts(g,.025);
 assert.equal(hauntFor(g,0),null);assert.equal(underbedVisible(g,0),null);
 assert.equal(g.ghost.trail,null);assert.equal(g.ghost.noises.length,0);
});
test("peer arrival cancels the scare and one per bedroom plus shared 45 sec cooldown",()=>{
 const g=world(),action={kind:"toggle",type:"drawers",number:302};g.drawers|=bit(302);
 assert(notifyDrawerHaunt(g,0,action));
 Object.assign(g.players[1],{x:4.3,z:-2,floor:3});tickHaunts(g,.025);assert.equal(hauntFor(g,0),null);
 Object.assign(g.players[1],{x:0,z:-5,floor:2});
 tickHaunts(g,HAUNT_RULES.cooldown+.1);assert(!notifyDrawerHaunt(g,0,action));
 const r=desk(304);Object.assign(g.players[0],{x:r.wing+r.side*4.6,z:r.z});g.lowerDrawers|=bit(304);
 assert(notifyDrawerHaunt(g,0,{kind:"toggle",type:"lowerDrawers",number:304}));
 // Switching to an eligible corridor would otherwise immediately start mimic.
 Object.assign(g.players[0],{x:14.2,z:-5.5,yaw:0});g.installed=2;g.stage="bells";
 tickHaunts(g,.025);tickHaunts(g,8.1);assert.equal(hauntFor(g,0),null);
 tickHaunts(g,38);assert.equal(hauntFor(g,0)?.kind,"mimic");
});
test("bed hand is one reusable group with bounded entrance and withdrawal",()=>{
 const calls={wire:0,ball:0,finish:0};
 const hand=makeUnderbedHand(()=>({wire(){calls.wire++;},ball(){calls.ball++;},finish(){calls.finish++;}}));
 assert.equal(calls.finish,1);assert(calls.wire>=6&&calls.ball>=8);
 const g=world();g.drawers|=bit(302);notifyDrawerHaunt(g,0,{kind:"toggle",type:"drawers",number:302});
 const e=hauntFor(g,0);assert.equal(underbedAt(e),null);
 const early=underbedAt({...e,age:.66}),top=underbedAt({...e,age:1.8}),retreat=underbedAt({...e,age:3.8});
 assert(early.y<-.60&&top.y===0&&retreat.y<-.3);
 poseUnderbedHand(hand,top);assert.equal(hand.position.x,e.x);assert.equal(hand.position.y,0);
 assert.equal(underbedAt({...e,age:4.1}),null);
});
