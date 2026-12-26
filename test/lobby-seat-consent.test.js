import test from "node:test";
import assert from "node:assert/strict";
import {
  createRoom, syncMembers, seatAt, seatIndex, seatToken, waitingSlots,
  addGhostBot, removeGhostBot, addBot, removeBot, canStart, hasBots,
  requestSeat, replySeatRequest, pruneSeatRequests, roomFor, chooseName,
  chooseAbilities, chooseGhostPerk, realSlots, isBotSeat, GHOST_SEAT,
  SEAT_REQUEST_MS, chooseRole
} from "../src/room.js";
import { seatPermission } from "../src/lobby-ui.js";

const make=(guests=[1,2])=>{const r=createRoom();syncMembers(r,guests,0);return r;};
const move=(r,slot,index,t=0)=>requestSeat(r,slot,index,seatToken(r,index),seatIndex(r,slot),t);

test("new rooms have a genuinely empty ghost; only host can add or remove AI ghost",()=>{
  const r=make([1]);
  assert.equal(seatAt(r,GHOST_SEAT),undefined);
  assert.equal(seatToken(r,GHOST_SEAT),"empty");
  assert(!hasBots(r));assert(!canStart(r));
  assert.equal(seatPermission(r,0,4).action,"add");
  assert.equal(seatPermission(r,1,4).action,"");
  assert(!addGhostBot(r,1));assert(addGhostBot(r,0));
  assert.equal(seatToken(r,4),"ghost-bot");assert(hasBots(r));assert(canStart(r));
  assert(!addGhostBot(r));assert(!removeGhostBot(r,1));assert(removeGhostBot(r));
  assert.equal(seatAt(r,4),undefined);assert(!canStart(r));
  assert(move(r,1,4).ok);assert.equal(r.ghostSlot,1);assert(canStart(r));
  assert(!removeGhostBot(r));assert.equal(r.ghostSlot,1);
});

test("center moves to exact empty cell while plus assigns a bot to its exact clicked cell",()=>{
  const r=make([1]);
  chooseName(r,1,"เพื่อน");chooseAbilities(r,1,"medic",null);
  assert(move(r,1,3).ok);assert.deepEqual(r.humanSeats,[0,null,null,1]);
  assert(addBot(r,2));const bot=r.humanSeats[2];
  assert(isBotSeat(r,bot));assert.equal(r.humanSeats[1],null);
  assert(!addBot(r,3));assert.deepEqual(r.slots,[0,1,bot].sort((a,b)=>a-b));
  assert.equal(r.names[1],"เพื่อน");assert.equal(r.careers[1],"medic");
  assert(removeBot(r,bot));assert.deepEqual(r.humanSeats,[0,null,null,1]);
  syncMembers(r,[1],1);assert.deepEqual(r.humanSeats,[0,null,null,1]);
});

test("real seat moves require exactly the recipient's consent and retain identity",()=>{
  const r=make();addGhostBot(r);
  chooseName(r,1,"เอ");chooseAbilities(r,1,"guard",null);
  chooseName(r,2,"บี");chooseAbilities(r,2,"medic",null);
  const o=move(r,1,2);
  assert.equal(o.status,"requested");assert.deepEqual(r.humanSeats,[0,1,2,null]);assert(!canStart(r));
  assert.equal(roomFor(r,0).seatRequests.length,0);
  assert.equal(roomFor(r,1).seatRequests[0].id,o.request.id);
  assert.equal(roomFor(r,2).seatRequests[0].id,o.request.id);
  assert(!replySeatRequest(r,0,o.request.id,"accept",1).ok);
  assert(!replySeatRequest(r,1,o.request.id,"accept",1).ok);
  assert(!replySeatRequest(r,2,o.request.id,"cancel",1).ok);
  assert(replySeatRequest(r,2,o.request.id,"accept",1).ok);
  assert.deepEqual(r.humanSeats,[0,2,1,null]);
  assert.deepEqual([r.names[1],r.names[2],r.careers[1],r.careers[2]],["เอ","บี","guard","medic"]);
  assert(!replySeatRequest(r,2,o.request.id,"accept",1).ok);assert(canStart(r));
});

test("decline/cancel and concurrent requests do not move either player",()=>{
  const r=make();
  let o=move(r,1,2);
  assert(!move(r,1,3).ok);
  assert.equal(move(r,0,2).reason,"busy");
  assert(!move(r,2,1).ok);
  assert(replySeatRequest(r,2,o.request.id,"decline",1).ok);assert.deepEqual(r.humanSeats,[0,1,2,null]);
  o=move(r,1,2,2);assert(replySeatRequest(r,1,o.request.id,"cancel",3).ok);
  assert(!replySeatRequest(r,2,o.request.id,"accept",4).ok);assert.deepEqual(r.humanSeats,[0,1,2,null]);
});

test("timeout, stale source or target, disconnect and reused IDs cannot authorize an exchange",()=>{
  const r=make();
  let o=move(r,1,2);
  assert.equal(pruneSeatRequests(r,SEAT_REQUEST_MS),1);
  assert(!replySeatRequest(r,2,o.request.id,"accept",SEAT_REQUEST_MS).ok);
  assert.equal(requestSeat(r,1,3,"empty",0,16000).reason,"stale");
  assert.equal(requestSeat(r,1,2,"empty",1,16000).reason,"stale");
  o=move(r,1,2,16000);
  syncMembers(r,[1],16001);assert.equal(r.seatRequests.length,0);
  syncMembers(r,[1,2],16002);
  assert(!replySeatRequest(r,2,o.request.id,"accept",16003).ok);
  assert.deepEqual(r.humanSeats,[0,1,2,null]);
  assert(!requestSeat(r,55,3,"empty",-1,16004).ok);
  assert(!requestSeat(r,1,-1,"empty",1,16004).ok);
});

test("ghost role exchange requires consent, resets private perk and no other ghost is created",()=>{
  const r=make();
  assert(move(r,1,4).ok);
  chooseAbilities(r,1,null,"blackout");assert(chooseGhostPerk(r,1,"golden"));
  const o=move(r,2,4);
  assert.equal(r.ghostSlot,1);assert.equal(roomFor(r,1).ghostPerk,"golden");
  assert(!("ghostPerk" in roomFor(r,2)));
  assert(replySeatRequest(r,1,o.request.id,"accept",1).ok);
  assert.equal(r.ghostSlot,2);assert.equal(r.humanSeats[2],1);assert.equal(r.ghostPerk,"lightborn");
  assert(!("ghostPerk" in roomFor(r,1)));assert.equal(roomFor(r,2).ghostPerk,"lightborn");
  assert(move(r,2,1,2).ok);assert.equal(seatAt(r,4),undefined);assert(!canStart(r));
});

test("departing real ghost leaves vacancy; real arrivals replace a bot without inheriting its name",()=>{
  const r=make([1]);assert(addBot(r,3));const id=r.humanSeats[3];
  chooseAbilities(r,0,null,"doll");assert(move(r,1,4).ok);assert.equal(r.ghostSlot,1);
  syncMembers(r,[id],1);
  assert.equal(seatAt(r,4),undefined);
  assert.equal(r.humanSeats[3],id);assert(!isBotSeat(r,id));assert.equal(r.names[id],"ผู้เล่น "+(id+1));assert(!canStart(r));
});

test("fifth actual connection waits; can explicitly occupy vacant ghost or take over bot ghost",()=>{
  for(const ai of [false,true]){
    const r=make([1,2,3]);if(ai)addGhostBot(r);
    syncMembers(r,[1,2,3,4],1);
    assert.deepEqual(waitingSlots(r),[4]);assert.equal(r.ghostSlot,null);assert(!canStart(r));
    assert(move(r,4,4,2).ok);assert.equal(r.ghostSlot,4);assert.equal(waitingSlots(r).length,0);assert(canStart(r));
    const offer=move(r,4,0,3);assert.equal(offer.status,"requested");
    assert(replySeatRequest(r,0,offer.request.id,"accept",4).ok);assert.equal(r.ghostSlot,0);assert.equal(r.humanSeats[0],4);assert(canStart(r));
  }
});

test("joining a waiting full room and choosing a real seat gives the displaced person a waiting state only with consent",()=>{
  const r=make([1,2,3,4]);
  const o=move(r,4,1);
  assert.deepEqual(waitingSlots(r),[4]);
  assert(replySeatRequest(r,1,o.request.id,"accept",1).ok);
  assert.deepEqual(waitingSlots(r),[1]);assert.equal(r.humanSeats[1],4);assert(!canStart(r));
  assert(move(r,1,4,2).ok);assert(canStart(r));
});

test("a bot swap preserves positions and host-only configuration; old role messages cannot displace real players",()=>{
  const r=make([1]);assert(addBot(r,2));const bot=r.humanSeats[2];
  assert.equal(seatPermission(r,0,2).mode,"ai-configure");assert.equal(seatPermission(r,1,2).mode,"move");
  assert(move(r,1,2).ok);assert.deepEqual(r.humanSeats,[0,bot,1,null]);
  assert(chooseRole(r,1,"ghost"));assert(!chooseRole(r,0,"ghost"));
  assert(move(r,1,1,1).ok);assert.equal(r.ghostSlot,null);assert(r.ghostEnabled);assert(!r.botSlots.includes(bot));assert.equal(r.humanSeats[1],1);
});

test("legacy snapshots normalize old AI ghost and preserve existing actors",()=>{
  const r=createRoom();delete r.humanSeats;delete r.ghostEnabled;
  syncMembers(r,[1],0);assert.equal(r.ghostEnabled,true);
  assert.deepEqual(r.humanSeats,[0,1,null,null]);assert(canStart(r));
});

// Seeded sequences exercise join/leave, exact bot actions, moves and replies
// across all actor IDs. Seats must remain unique and start never excludes peers.
test("mixed lobby operations preserve seat and peer invariants across 20 seeds",()=>{
  for(let seed=1;seed<=20;seed++){
    let n=seed;const rand=m=>((n=Math.imul(n,1664525)+1013904223>>>0)%m);
    const r=createRoom();
    for(let tick=0;tick<200;tick++){
      const time=tick*50;
      switch(rand(7)){
        case 0:syncMembers(r,[1,2,3,4].filter(()=>rand(3)>0),time);break;
        case 1:addBot(r,rand(4));break;
        case 2:if(r.botSlots.length)removeBot(r,r.botSlots[rand(r.botSlots.length)]);break;
        case 3:addGhostBot(r);break;
        case 4:removeGhostBot(r);break;
        case 5:{const real=realSlots(r);move(r,real[rand(real.length)],rand(5),time);break;}
        case 6:if(r.seatRequests.length){const o=r.seatRequests[0];replySeatRequest(r,o.to,o.id,rand(2)?"accept":"decline",time);}break;
      }
      const seated=r.humanSeats.filter(id=>id!==null);
      if(r.ghostSlot!==null)seated.push(r.ghostSlot);
      assert.equal(seated.length,new Set(seated).size);
      assert(seated.every(id=>r.slots.includes(id)));
      assert(r.botSlots.every(id=>r.humanSeats.includes(id)));
      assert(r.ghostSlot===null||realSlots(r).includes(r.ghostSlot));
      assert.equal(r.humanSeats.length,4);
      if(canStart(r))assert.equal(seated.length,r.slots.length);
    }
  }
});
