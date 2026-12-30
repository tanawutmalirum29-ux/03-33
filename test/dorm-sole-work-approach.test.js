import test from "node:test";
import assert from "node:assert/strict";
import {observeDormWorkApproach} from "../src/dorm-ai.js";
test("ordinary goal movement renews lease and requires eighteen seconds without real approach",()=>{
 const mind={};assert.equal(observeDormWorkApproach(mind,"bell3",60,0),false);
 assert.equal(observeDormWorkApproach(mind,"bell3",59.8,10),false);
 assert.equal(observeDormWorkApproach(mind,"bell3",55,17),false);
 assert.equal(observeDormWorkApproach(mind,"bell3",57,35),false);
 assert.equal(observeDormWorkApproach(mind,"bell3",55,35.1),true);
});
test("new task or actual board resets the previous approach memory, unreachable may expire",()=>{
 const mind={};observeDormWorkApproach(mind,"bell3",Infinity,0);
 assert.equal(observeDormWorkApproach(mind,"bell3",Infinity,19),true);
 assert.equal(observeDormWorkApproach(mind,"safe",30,20),false);
 delete mind.workApproach;assert.equal(observeDormWorkApproach(mind,"safe",30,90),false);
});
import {createBotArena} from "../src/bot-arena.js";
import {objectives,target} from "../src/dorm-quests.js";
import {dormSoleCaseHandoff} from "../src/dorm-ai.js";
function onlyBell(level="expert"){
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,survivorsLevel:level,huntersLevel:"hard"});
 game.dorm.done=["rearKey","tools","extra","spare","zone0","frontKey","footage","roll","roofRelay","zone4","bell1","bell2","zone1","zone2","zone3"];
 game.dorm.power=63;game.dorm.spares=0;
 const p=game.players[0],owner=game.players[1],at=target(game,"bell3").stand;
 Object.assign(p,at);Object.assign(owner,{x:0,z:14,floor:1});
 assert.deepEqual(objectives(game),["bell3"]);
 return {game,p,owner,at};
}
test("a nearby Expert teammate can take the sole unstarted critical objective from a distant other-floor reservation",()=>{
 const {game,p,owner}=onlyBell();assert.equal(dormSoleCaseHandoff(game,p,"bell3",[owner]),true);
 assert.equal(dormSoleCaseHandoff(game,p,"bell3",[]),false);
 owner.work={id:"bell3"};assert.equal(dormSoleCaseHandoff(game,p,"bell3",[owner]),false);
});
test("handoff excludes active work, same floor owners, unavailable objectives and lower tiers",()=>{
 const {game,p,owner,at}=onlyBell();Object.assign(owner,{...at,x:at.x+2});
 assert.equal(dormSoleCaseHandoff(game,p,"bell3",[owner]),false);
 assert.equal(dormSoleCaseHandoff(game,p,"bell1",[owner]),false);
 const normal=onlyBell("normal");assert.equal(dormSoleCaseHandoff(normal.game,normal.p,"bell3",[normal.owner]),false);
});
