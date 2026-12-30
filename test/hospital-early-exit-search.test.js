import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {hospitalEarlyExitSearch} from "../src/hospital-bot.js";
import {hospitalEscapePlans} from "../src/hospital.js";
import {hospitalClear} from "../src/hospital-plan.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";

test("Normal Lilith and Warden sweep known physical hardware only in the public early exit interval",()=>{
 for(const type of ["cursedDoll","warden"]){const level="normal";
  const cfg={map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:level,hunters:[{role:type,perk:"silent"}]};
  const a=createBotArena(cfg,()=>.5),b=createBotArena(cfg,()=>.5);
  for(const g of [a,b]){
   assert.equal(hospitalEarlyExitSearch(g,g.ghost),null);
   completeCaseFixture(g.hospital);g.installed=2;
   Object.assign(g.ghost,{x:0,z:10,floor:11});
  }
  const plans=hospitalEscapePlans(a.hospital);
  for(let i=0;i<plans.length;i++)b.hospital.routeProgress[i]=plans[i].prep.length;
  for(const p of Object.values(b.players))Object.assign(p,{x:-33,z:25,floor:10,hidden:1});
  const x=hospitalEarlyExitSearch(a,a.ghost),y=hospitalEarlyExitSearch(b,b.ghost);
  assert(x&&y);assert.deepEqual(x,y);
  assert(hospitalClear(x.x,x.z,x.floor,a));
  assert(plans.some(plan=>plan.prep.some(q=>q.x===x.x&&q.z===x.z&&q.floor===x.floor)));
  a.team.time+=50;assert.equal(hospitalEarlyExitSearch(a,a.ghost),null);
  b.hospital.exitOpenings[0]={open:true,elapsed:50,owner:null,point:plans[0].exit};
  assert.equal(hospitalEarlyExitSearch(b,b.ghost),null);
 }
});
test("early exit sweep does not change easy, expert, compact or photo world",()=>{
 for(const [level,scope,count,world,type] of [["easy","standard",4,0,"cursedDoll"],["expert","standard",4,0,"cursedDoll"],["hard","standard",4,0,"cursedDoll"],["normal","compact",2,0,"cursedDoll"],["normal","standard",4,1,"cursedDoll"],["easy","standard",4,0,"warden"],["hard","standard",4,0,"warden"],["expert","standard",4,0,"warden"],["normal","standard",3,0,"cursedDoll"]]){
  const g=createBotArena({map:"hospital",mapScope:scope,survivorCount:count,hunterCount:1,huntersLevel:level,hunters:[{role:type,perk:"silent"}]},()=>.5);
  completeCaseFixture(g.hospital);g.installed=2;g.ghost.worldId=world;
  assert.equal(hospitalEarlyExitSearch(g,g.ghost),null);
 }
});
