import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {dormRoute,dormClear,nextTurn} from "../src/dorm-path.js";
import {stairAt} from "../src/dorm-plan.js";
import {target} from "../src/dorm-quests.js";
import {advanceRound} from "../src/team-round.js";
import {osmanState} from "../src/osman-world.js";
test("real retarget on flight A after public gate opens selects a route and walks to landing",()=>{
 const game=createBotArena({map:"dorm",mapScope:"auto",survivorCount:4,hunterCount:1,huntersLevel:"expert",survivorsLevel:"hard",survivors:[{role:"journalist"},{role:"roman"},{role:"runner"},{role:"novice"}],hunters:[{role:"osman",perk:"hearing"}]});
 const g=game.ghost,at={x:-19.980914375191947,z:-8.05581601707562,floor:1,v2:true};
 Object.assign(g,at,{active:true,delay:0,wakeRemaining:0,skillLock:120,roam:null,trail:null});
 osmanState(game).cooldownUntil=120;
 game.dorm.done.push("tools","spare","extra","frontKey","rearKey","zone0","roll","footage","roofRelay","zone4","bell2","bell3","bell1","unlock","zone1","tape","zone2","zone3","report","front");
 game.exitOpenings.front={elapsed:50,open:true,point:target(game,"front").stand};
 for(const p of Object.values(game.players))Object.assign(p,{x:18,z:10,floor:1,shield:10});
 assert.equal(stairAt(g).id,"A");assert(dormClear(game,g.x,g.z,g.floor));
 for(const route of ["front","rear"]){
  const goal=target(game,route).stand,path=dormRoute(game,g,goal);
  assert.equal(path.length,0,"the fixed patrol fallback does not alter general route costs");
  assert.equal(nextTurn(game,g,goal).z,-5.5);
 }
 for(let n=0;n<120&&!game.result;n++)advanceRound(game,{},.025);
 assert(Math.hypot(g.x-at.x,g.z-at.z)>2,"physically leaves the flight without teleport");
 assert(dormClear(game,g.x,g.z,g.floor));
});
test("Warden lost trail on the first flight clears the dead end before the report is complete",()=>{
 const game=createBotArena({map:"dorm",mapScope:"auto",survivorCount:4,hunterCount:1,huntersLevel:"expert",survivorsLevel:"hard",hunters:[{role:"warden",perk:"hearing"}]});
 const g=game.ghost,at={x:-19.58,z:-9.13,floor:1,v2:true};
 Object.assign(g,at,{active:true,delay:0,wakeRemaining:0,skillLock:120,roam:null,trail:null});
 for(const p of Object.values(game.players))Object.assign(p,{x:18,z:10,floor:1,shield:10});
 assert(!game.dorm.done.includes("report"));
 assert.equal(stairAt(g).id,"A");assert(dormClear(game,g.x,g.z,g.floor));
 assert.equal(dormRoute(game,g,target(game,"front").stand).length,0);
 for(let n=0;n<120&&!game.result;n++)advanceRound(game,{},.025);
 assert(Math.hypot(g.x-at.x,g.z-at.z)>2,"normal walking exits the flight");
 assert(dormClear(game,g.x,g.z,g.floor));
});
test("Vesper with a recent own upward approach continues the same physical flight after trail expiry",()=>{
 const game=createBotArena({map:"dorm",mapScope:"auto",survivorCount:4,hunterCount:1,huntersLevel:"expert",survivorsLevel:"hard",hunters:[{role:"shadow",perk:"fear"}]});
 const g=game.ghost,at={x:-19.58,z:-8.05,floor:1,v2:true};
 Object.assign(g,at,{active:true,delay:0,wakeRemaining:0,skillLock:120,roam:null,
 trail:{x:-19.56,z:-9.28,floor:1,v2:true,ttl:1.5,slot:"0",score:1}});
 for(const p of Object.values(game.players))Object.assign(p,{x:18,z:10,floor:1,shield:10});
 assert(!game.dorm.done.includes("report"));
 for(let n=0;n<90&&!game.result;n++)advanceRound(game,{},.025);
 assert.equal(g.floor,2,"continue own upward travel when no legal patrol node is reachable");
 assert(dormClear(game,g.x,g.z,g.floor));
});
test("Normal Evelyn with no sensed trail or patrol node leaves the actual flight-A dead end",()=>{
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal",survivorsLevel:"easy",hunters:[{role:"doll",perk:"silent"}]});
 const g=game.ghost,at={x:-19.98,z:-8.06,floor:2,v2:true};
 Object.assign(g,at,{active:true,delay:0,wakeRemaining:0,skillLock:120,roam:null,trail:null});
 for(const p of Object.values(game.players))Object.assign(p,{x:18,z:10,floor:1,shield:10});
 assert.equal(stairAt(g).id,"A");assert(dormClear(game,g.x,g.z,g.floor));
 assert.equal(dormRoute(game,g,target(game,"front").stand).length,0);
 for(let n=0;n<120&&!game.result;n++)advanceRound(game,{},.025);
 assert(Math.hypot(g.x-at.x,g.z-at.z)>2,"leaves the flight through ordinary collision checked walking");
 assert(dormClear(game,g.x,g.z,g.floor));
});
