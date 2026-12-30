import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {noxBotWarpChoice,tryNoxBotWarp} from "../src/nox-bot-warp.js";
import {publishQuestCompletion} from "../src/quest-completion.js";
import {hospitalPlan,hospitalClear} from "../src/hospital-plan.js";

function fixture(level="hard"){
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:level,hunters:[{role:"blackout",perk:"silent"}]},()=>.5);
 Object.assign(game.ghost,{x:0,z:43,floor:11,active:true,delay:0,stun:0,frozen:false,power:0,skillLock:0,warpWait:0,trail:null});
 for(const p of Object.values(game.players))Object.assign(p,{x:0,z:43,floor:11,hidden:1});
 return game;
}
test("Nox bot selects a static room from a fresh public clue and uses the existing warp",()=>{
 const a=fixture(),b=fixture(),h=a.ghost;
 assert.equal(noxBotWarpChoice(a,h,[]),null);
 let choose;
 for(const room of hospitalPlan(a.hospital,10).rooms){
   a.questCompletionNotices=[];b.questCompletionNotices=[];
   publishQuestCompletion(a,room.station);publishQuestCompletion(b,room.station);
   choose=noxBotWarpChoice(a,h,[]);if(choose)break;
 }
 assert(choose);assert(hospitalClear(choose.point.x,choose.point.z,choose.point.floor,a));
 for(const p of Object.values(b.players))Object.assign(p,{x:choose.point.x,z:choose.point.z,floor:choose.point.floor});
 assert.deepEqual(noxBotWarpChoice(b,b.ghost,[]),choose,"hidden occupancy must not steer selection");
 assert(tryNoxBotWarp(a,h,[]));assert.equal(h.warpWait,45);assert.equal(h.delay,1.5);
 assert.equal(noxBotWarpChoice(a,h,[]),null);
 const room=hospitalPlan(b.hospital,choose.point.floor).rooms.find(r=>r.code===choose.code);
 const points=[room.warp,room.spawn,room.station].filter(Boolean);
 Object.values(b.players).forEach((p,i)=>Object.assign(p,points[i%points.length]));
 assert.equal(tryNoxBotWarp(b,b.ghost,[]),false);
 for(const p of Object.values(b.players))Object.assign(p,{x:0,z:43,floor:11});
 assert.equal(tryNoxBotWarp(b,b.ghost,[]),false,"no immediate alternate occupancy probe");
});
test("normal, easy and expert retain their existing warp policy",()=>{
 for(const level of ["normal","easy","expert"]){const a=fixture(level);for(const r of hospitalPlan(a.hospital,10).rooms)publishQuestCompletion(a,r.station);assert.equal(noxBotWarpChoice(a,a.ghost,[]),null);}
});
