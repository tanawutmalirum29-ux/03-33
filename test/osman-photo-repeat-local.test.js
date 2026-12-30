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
