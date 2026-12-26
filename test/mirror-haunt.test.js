import test from "node:test";
import assert from "node:assert/strict";
import { newGame, stateFor } from "../src/game.js";
import { actionAt } from "../src/story.js";
import { clear, sight } from "../src/floor.js";
import { hauntFor, tickHaunts, mirrorVisible, hauntCue, HAUNT_RULES, MIRROR_SITE, MIRROR_RULES } from "../src/haunt-events.js";

function world(){
 const g=newGame([0,1,2],{ghostSlot:2});
 g.installed=2;g.stage="bells";
 Object.assign(g.players[0],{x:5.5,z:MIRROR_SITE.z,floor:3,yaw:-Math.PI/2,pitch:0,shield:0,motion:0});
 Object.assign(g.players[1],{x:0,z:-5,floor:2});
 Object.assign(g.ghost,{x:14.2,z:-18,floor:3,active:true,delay:0});
 tickHaunts(g,.025);tickHaunts(g,HAUNT_RULES.grace+.01);
 return g;
}
function dwell(g,n=53){for(let i=0;i<n;i++)tickHaunts(g,.025);}
test("room 304 mirror is visible from a walkable spot and requires a continuous still gaze",()=>{
 const g=world(),p=g.players[0];assert(clear(p.x,p.z,p.floor));assert(sight(p,MIRROR_SITE));assert.equal(actionAt(g,p),undefined);
 dwell(g,25);assert.equal(hauntFor(g,0),null);
 p.yaw=0;tickHaunts(g,.025);p.yaw=-Math.PI/2;dwell(g,25);assert.equal(hauntFor(g,0),null);
 dwell(g,25);const e=hauntFor(g,0);assert.equal(e?.kind,"mirror");assert.equal(hauntCue(e)?.sound,"hauntGlass");
});
test("mirror stays fixed when the owner turns; only recipient sees it, then it fades and never repeats",()=>{
 const g=world(),before=JSON.stringify(g);dwell(g);const e=hauntFor(g,0);
 assert.equal(e?.room,304);assert.equal(JSON.stringify(g),before);
 assert.deepEqual(stateFor(g,0).haunt,e);assert.equal(stateFor(g,1).haunt,null);assert.equal(stateFor(g,2).haunt,null);
 const frame=structuredClone(stateFor(g,0));assert.equal(hauntFor(frame,0)?.kind,"mirror");assert.equal(hauntFor(frame,1),null);
 tickHaunts(g,1.1);assert(mirrorVisible(g,0).presence>.95);
 g.players[0].yaw=0;tickHaunts(g,.025);assert(mirrorVisible(g,0).presence>.95);
 tickHaunts(g,4);assert.equal(mirrorVisible(g,0),null);g.players[0].yaw=-Math.PI/2;tickHaunts(g,46);dwell(g);
 assert.equal(hauntFor(g,0),null);assert.deepEqual(g.ghost.noises,[]);
});
test("no mirror while walking, looking away, another person enters, hidden or on wrong floor",()=>{
 for(const alter of [
  g=>g.players[0].motion=1,g=>g.players[0].pitch=.8,g=>g.players[0].yaw=0,
  g=>g.players[0].floor=2,g=>g.players[0].hidden=304,g=>g.players[0].shield=5,
  g=>g.players[0].camera=0,g=>g.players[0].bot=true,g=>g.installed=1,
  g=>Object.assign(g.players[1],{x:4.7,z:-9,floor:3}),
  g=>Object.assign(g.ghost,{x:4.7,z:-9,floor:3}),
 ]){const g=world();alter(g);dwell(g);assert.equal(hauntFor(g,0),null);}
});
test("active mirror immediately cancels under threat, room exit, camera, peer arrival, or power loss",()=>{
 for(const alter of [
  g=>Object.assign(g.players[0],{x:0,z:-9}),g=>g.players[0].camera=0,
  g=>g.players[0].shield=5,g=>g.players[0].hidden=304,g=>g.result="lost",
  g=>Object.assign(g.players[1],{x:4.7,z:-9,floor:3}),g=>g.installed=0,
 ]){const g=world();dwell(g);assert(hauntFor(g,0));alter(g);tickHaunts(g,.025);assert.equal(hauntFor(g,0),null);}
});
