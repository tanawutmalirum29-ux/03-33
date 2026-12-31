import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {publicPreparedExitChoice} from "../src/hospital-bot.js";
import {hospitalEscapePlans} from "../src/hospital.js";
import {publishQuestCompletion} from "../src/quest-completion.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
test("Expert infers a known exit from a real final prep marker only, not private progress",()=>{
 const cfg={map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"shadow"}]};
 const a=createBotArena(cfg,()=>.5),b=createBotArena(cfg,()=>.5);
 for(const g of [a,b]){completeCaseFixture(g.hospital);g.installed=2;Object.assign(g.ghost,{x:0,z:0,floor:11});}
 const plan=hospitalEscapePlans(a.hospital)[1];
 for(const g of [a,b]){
  publishQuestCompletion(g,plan.prep[0]);assert.equal(publicPreparedExitChoice(g,g.ghost),null);
  publishQuestCompletion(g,plan.prep[1]);
  Object.defineProperty(g.hospital,"routeProgress",{get(){throw Error("private route progress");}});
 }
 for(const p of Object.values(b.players)){p.x=900;p.z=900;}
 const x=publicPreparedExitChoice(a,a.ghost),y=publicPreparedExitChoice(b,b.ghost);
 assert(x);assert.deepEqual(x,y);assert.equal(x.exitRoute,1);
 assert.equal(publicPreparedExitChoice(a,a.ghost),null);
 for(const role of ["warden","blackout"]){
  const other=createBotArena({...cfg,hunters:[{role}]},()=>.5);
  completeCaseFixture(other.hospital);other.installed=2;publishQuestCompletion(other,plan.prep[1]);
  assert.equal(publicPreparedExitChoice(other,other.ghost),null);
 }
});
