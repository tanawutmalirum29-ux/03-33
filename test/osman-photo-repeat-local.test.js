import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {avoidRepeatedPhotoRoom} from "../src/hospital-bot.js";
import {hospitalPlan,hospitalClear} from "../src/hospital-plan.js";
test("Expert Osman preserves original proposed room until it has actually been searched",()=>{
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"osman",perk:"hearing",minorPerks:["alertEar","resilient"]}]});
 const g=game.ghost;Object.assign(g,{worldId:1,x:20,z:17.05,floor:10});
 const proposed=hospitalPlan(game.hospital,10).rooms.find(r=>Math.abs(r.station.x-14.8)<.1&&Math.abs(r.station.z-35.92)<.1).station;
 assert.equal(avoidRepeatedPhotoRoom(game,g,proposed),proposed);
 Object.assign(g,{x:proposed.x,z:proposed.z});
 const next=avoidRepeatedPhotoRoom(game,g,proposed);assert.notDeepEqual(next,proposed);assert.equal(next.floor,10);
 assert(hospitalClear(next.x,next.z,next.floor,game));
 Object.assign(g,{worldId:2,x:20,z:17.05});
 assert.equal(avoidRepeatedPhotoRoom(game,g,proposed),proposed);
 g.worldId=0;assert.equal(avoidRepeatedPhotoRoom(game,g,proposed),proposed);
});
test("other hunter levels cannot receive the expert memory",()=>{
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"osman",perk:"hearing",minorPerks:["alertEar","resilient"]}]});
 const g=game.ghost,proposed={x:14.8,z:35.92,floor:10};Object.assign(g,proposed,{worldId:1});
 assert.equal(avoidRepeatedPhotoRoom(game,g,proposed),proposed);
});

test("Silent or missing recovery perk retains ordinary manual patrol",()=>{
 for(const [perk,minorPerks] of [["silent",["alertEar","resilient"]],["hearing",["alertEar","bloodhound"]]]){
  const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"osman",perk,minorPerks}]});
  const g=game.ghost,proposed={x:14.8,z:35.92,floor:10};Object.assign(g,proposed,{worldId:1});assert.equal(avoidRepeatedPhotoRoom(game,g,proposed),proposed);
 }
});

test("Hard Standard Osman searches his own snapshot floor instead of an open real-world gate in the photograph",async()=>{
 const {completeCaseFixture}=await import("./hospital-case-fixture.js");
 const {hospitalEscapePlans}=await import("../src/hospital.js");
 const {hospitalPlan}=await import("../src/hospital-plan.js");
 const {hospitalHunt}=await import("../src/hospital-bot.js");
 for(const level of ["normal","hard","expert"]){
  const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:level,hunters:[{role:"osman"}]});
  completeCaseFixture(game.hospital);game.installed=2;
  const plans=hospitalEscapePlans(game.hospital),gate=plans[1].exit;
  for(const plan of plans)game.hospital.routeProgress[plan.exit.route]=plan.prep.length;
  game.exitOpenings={1:{open:true,elapsed:50,owner:null,point:gate}};game.hospital.exitOpenings=game.exitOpenings;
  const g=game.ghost;Object.assign(g,{...hospitalPlan(game.hospital,10).rooms[0].station,worldId:1,roam:null,roamClock:0,trail:null});
  const old=Math.random;Math.random=()=>.1;try{hospitalHunt(game,[],.025,1)}finally{Math.random=old;}
  assert.equal(g.roam.floor,level==="hard"?10:11);
  if(level!=="hard")assert.equal(g.roam.x,gate.x);
  assert.equal(game.exitOpenings[1].elapsed,50);
 }
});

test("Full 8v2 Osman photo patrol ignores a gate open on another snapshot floor at Normal, Hard and Expert",async()=>{
 const {completeCaseFixture}=await import("./hospital-case-fixture.js");
 const {hospitalEscapePlans}=await import("../src/hospital.js");
 const {hospitalHunt}=await import("../src/hospital-bot.js");
 for(const level of ["normal","hard","expert"]){
  const game=createBotArena({map:"hospital",mapScope:"full",survivorCount:8,hunterCount:2,huntersLevel:level,hunters:[{role:"osman"},{role:"shadow"}]});
  completeCaseFixture(game.hospital);game.installed=2;
  const plans=hospitalEscapePlans(game.hospital),gate=plans.find(p=>p.exit.floor===11).exit;
  for(const plan of plans)game.hospital.routeProgress[plan.exit.route]=plan.prep.length;
  game.exitOpenings={[gate.route]:{open:true,elapsed:50,owner:null,point:gate}};game.hospital.exitOpenings=game.exitOpenings;
  const g=game.ghost;Object.assign(g,{...hospitalPlan(game.hospital,10).rooms[0].station,worldId:1,roam:null,roamClock:0,trail:null});
  const old=Math.random;Math.random=()=>.1;try{hospitalHunt(game,[],.025,1)}finally{Math.random=old;}
  assert.equal(g.roam.floor,10);assert.equal(game.exitOpenings[gate.route].elapsed,50);
 }
});
