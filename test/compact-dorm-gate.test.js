import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {dormSurvivor,observeDormBotAllocation} from "../src/dorm-ai.js";
import {target} from "../src/dorm-quests.js";
import {beginExitOpening,cancelExitOpening} from "../src/exit-opening.js";
test("compact expert pair supports the actual opener and can inherit its accumulated gate",()=>{
 const g=createBotArena({map:"dorm",mapScope:"compact",survivorCount:2,hunterCount:1,survivorsLevel:"expert"});
 g.ghost.active=false;g.dorm.done.push("report","frontKey","rearKey");g.dorm.power=63;
 const a=g.players[0],b=g.players[1],front=target(g,"front").stand;
 Object.assign(a,front);Object.assign(b,target(g,"rear").stand);
 assert(beginExitOpening(g,a,"front",front));
 dormSurvivor(g,b,.025);
 assert.notEqual(observeDormBotAllocation(g,b).key,"rear");
 cancelExitOpening(g,a);g.exitOpenings.front.elapsed=35;
 Object.assign(b,front);g.team.time+=2;
 dormSurvivor(g,b,.025);assert.equal(observeDormBotAllocation(g,b).key,"front");
});
