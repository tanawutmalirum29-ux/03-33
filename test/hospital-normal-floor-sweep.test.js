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

test("Full Warden and Evelyn coordinate public room sweeps at Normal and Hard without hidden survivor positions",()=>{
 for(const level of ["normal","hard"]){
  const config={map:"hospital",mapScope:"full",survivorCount:8,hunterCount:2,huntersLevel:level,hunters:[{role:"warden"},{role:"doll"}]};
  for(const actor of ["ghost","partner"]){
   const a=createBotArena(config,()=>.5),b=createBotArena(config,()=>.5);
   const at=hospitalPlan(a.hospital,12).rooms[0].station;
   for(const g of [a,b]){Object.assign(g[actor],at);Object.assign(g[actor==="ghost"?"partner":"ghost"],{x:0,z:0,floor:11});}
   for(const p of Object.values(b.players))Object.assign(p,{x:33,z:30,floor:10,hidden:1});
   const checked=new Set();
   for(let i=0;i<5;i++){
    const x=hospitalRoomSweep(a,a[actor]),y=hospitalRoomSweep(b,b[actor]);
    assert(x&&y);assert.deepEqual(x,y);assert(hospitalClear(x.x,x.z,x.floor,a));
    assert(hospitalPlan(a.hospital,x.floor).rooms.some(r=>r.station.x===x.x&&r.station.z===x.z));
    const key=[x.floor,x.x,x.z].join(":");assert(!checked.has(key));checked.add(key);
    Object.assign(a[actor],x);Object.assign(b[actor],y);a.team.time+=4;b.team.time+=4;
   }
  }
  const easy=createBotArena({...config,huntersLevel:"easy"},()=>.5);assert.equal(hospitalRoomSweep(easy,easy.ghost),null);
  const unrelated=createBotArena({...config,hunters:[{role:"warden"},{role:"shadow"}]},()=>.5);assert.equal(hospitalRoomSweep(unrelated,unrelated.ghost),null);
 }
});

test("Full Hard Vesper and Osman use the public room sweep only in reality, Normal remains unchanged",()=>{
 const config={map:"hospital",mapScope:"full",survivorCount:8,hunterCount:2,huntersLevel:"hard",hunters:[{role:"shadow"},{role:"osman"}]};
 for(const actor of ["ghost","partner"]){
  const a=createBotArena(config,()=>.5),b=createBotArena(config,()=>.5);
  const at=hospitalPlan(a.hospital,12).rooms[0].station;
  for(const g of [a,b]){Object.assign(g[actor],at);Object.assign(g[actor==="ghost"?"partner":"ghost"],{x:0,z:0,floor:11});}
  for(const p of Object.values(b.players))Object.assign(p,{x:33,z:30,floor:10,hidden:1});
  const checked=new Set();
  for(let i=0;i<5;i++){
   const x=hospitalRoomSweep(a,a[actor]),y=hospitalRoomSweep(b,b[actor]);
   assert(x&&y);assert.deepEqual(x,y);assert(hospitalClear(x.x,x.z,x.floor,a));
   assert(hospitalPlan(a.hospital,x.floor).rooms.some(r=>r.station.x===x.x&&r.station.z===x.z));
   const key=[x.floor,x.x,x.z].join(":");assert(!checked.has(key));checked.add(key);
   Object.assign(a[actor],x);Object.assign(b[actor],y);a.team.time+=4;b.team.time+=4;
  }
  a[actor].worldId=1;assert.equal(hospitalRoomSweep(a,a[actor]),null);
  for(const level of ["easy","normal"]){
   const lower=createBotArena({...config,huntersLevel:level},()=>.5);
   assert.equal(hospitalRoomSweep(lower,lower[actor]),null);
  }
 }
});
