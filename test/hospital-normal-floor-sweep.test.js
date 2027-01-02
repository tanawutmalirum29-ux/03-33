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

test("Full Normal Warden and Evelyn coordinate public room sweeps without hidden survivor positions",()=>{
 {
  const config={map:"hospital",mapScope:"full",survivorCount:8,hunterCount:2,huntersLevel:"normal",hunters:[{role:"warden"},{role:"doll"}]};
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

test("Full Hard pair patrols retain original routing; Normal Vesper and Osman stay unchanged",()=>{
 for(const roles of [["warden","doll"],["shadow","osman"]]){
  const config={map:"hospital",mapScope:"full",survivorCount:8,hunterCount:2,hunters:[{role:roles[0]},{role:roles[1]}]};
  for(const level of ["easy","normal","hard"]){
   if(level==="normal"&&roles[0]==="warden")continue;
   const game=createBotArena({...config,huntersLevel:level},()=>.5);
   for(const actor of ["ghost","partner"]){
    const at=hospitalPlan(game.hospital,12).rooms[0].station;
    Object.assign(game[actor],at);Object.assign(game[actor==="ghost"?"partner":"ghost"],{x:0,z:0,floor:11});
    assert.equal(hospitalRoomSweep(game,game[actor]),null,roles.join("/")+" "+level);
   }
  }
 }
});

test("Normal Standard Vesper prefers fresh mapped rooms over a repeated cluster without hidden survivor data",()=>{
 const config={map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal"};
 const a=createBotArena({...config,hunters:[{role:"shadow"}]},()=>.5);
 const b=createBotArena({...config,hunters:[{role:"shadow"}]},()=>.5);
 const warden=createBotArena({...config,hunters:[{role:"warden"}]},()=>.5);
 for(const p of Object.values(b.players))Object.assign(p,{x:33,z:30,floor:10,hidden:1});
 const rooms=hospitalPlan(a.hospital,11).rooms;
 const visit=["F1-019","F1-020","F1-021","F1-022","F1-013","F1-043","F1-044","F1-034","F1-033","F1-032","F1-031","F1-030","F1-040","F1-041","F1-042"];
 const code=q=>rooms.find(r=>q&&r.station.x===q.x&&r.station.z===q.z&&r.floor===q.floor)?.code;
 let x,y,z;
 for(const [i,id] of visit.entries()){
  const at=rooms.find(r=>r.code===id).station;
  for(const g of [a,b,warden]){Object.assign(g.ghost,at);g.team.time=i*7;}
  x=hospitalRoomSweep(a,a.ghost);y=hospitalRoomSweep(b,b.ghost);z=hospitalRoomSweep(warden,warden.ghost);
  assert.deepEqual(x,y);
 }
 assert.equal(code(x),"F1-014");assert(!visit.includes(code(x)));
 assert.equal(code(z),"F1-043","Warden retains its established search");
 assert(hospitalClear(x.x,x.z,x.floor,a));
});
