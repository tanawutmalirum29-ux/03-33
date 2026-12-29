import test from "node:test";
import assert from "node:assert/strict";
import {rememberBotKnockdown,recoveredSiteChoice,awayFromKnockdown} from "../src/hunt-tuning.js";
import {createBotArena} from "../src/bot-arena.js";
function fixture(map,level){
 const game=createBotArena({map,survivorCount:4,hunterCount:1,huntersLevel:level,survivorsLevel:"hard",hunters:[{role:"warden",perk:"silent"}]},()=>.5);
 const g=game.ghost,p=game.players[0],floor=map==="dorm"?1:11;
 Object.assign(g,{x:-10,z:0,floor});
 const at={x:0,z:0,floor},waypoint={x:4,z:0,floor};
 p.downed={remaining:50};
 rememberBotKnockdown(game,g,at,0);
 return {game,g,p,at,waypoint,points:()=>[waypoint]};
}
for(const map of ["dorm","hospital"]){
 test(map+" expert recalls only an actual previous down after public recovery, never camps or reads current position",()=>{
  const {game,g,p,at,waypoint,points}=fixture(map,"expert");
  game.team.time=5;assert(!awayFromKnockdown(game,g,waypoint));assert.equal(recoveredSiteChoice(game,g,points),null);
  game.team.time=15;assert.equal(recoveredSiteChoice(game,g,points),null);
  delete p.downed;
  // Prove the policy only needs public health state. Hidden geometry
  // access throws even though host possesses those real coordinates.
  for(const k of ["x","z","floor","selfRevives"])Object.defineProperty(p,k,{get(){throw Error("private "+k)},configurable:true});
  assert.deepEqual(recoveredSiteChoice(game,g,points),waypoint);
  assert.equal(recoveredSiteChoice(game,g,points),null);
 });
 test(map+" recovered-area search is not granted to lower levels and expires",()=>{
  const {game,g,p,points}=fixture(map,"hard");delete p.downed;game.team.time=15;
  assert.equal(recoveredSiteChoice(game,g,points),null);
  const x=fixture(map,"expert");delete x.p.downed;x.game.team.time=50;
  assert.equal(recoveredSiteChoice(x.game,x.g,x.points),null);
 });
}
