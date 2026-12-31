import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {hospitalRoomSweep} from "../src/hospital-bot.js";
import {hospitalPlan,hospitalClear} from "../src/hospital-plan.js";

for(const role of ["doll"])test("Normal "+role+" surveys the other floor after actual room visits, independently of hidden survivors",()=>{
 const config={map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal",hunters:[{role}]};
 const a=createBotArena(config,()=>.5),b=createBotArena(config,()=>.5);
 const points=hospitalPlan(a.hospital,11).rooms.map(r=>r.station).filter(q=>hospitalClear(q.x,q.z,q.floor,a)).slice(0,9);
 assert(points.length>=8);
 for(const p of Object.values(b.players))Object.assign(p,{x:33,z:30,floor:10,hidden:1});
 for(let i=0;i<points.length;i++){
   for(const game of [a,b]){Object.assign(game.ghost,points[i]);game.team.time=i*8;}
   assert.deepEqual(hospitalRoomSweep(a,a.ghost),hospitalRoomSweep(b,b.ghost));
 }
 for(const game of [a,b])game.team.time=91;
 const x=hospitalRoomSweep(a,a.ghost),y=hospitalRoomSweep(b,b.ghost);
 assert(x&&y);assert.deepEqual(x,y);assert.equal(x.floor,10);
 assert(hospitalClear(x.x,x.z,x.floor,a));
 assert.equal(a.ghost.floor,11);assert.equal(b.ghost.floor,11);
});
