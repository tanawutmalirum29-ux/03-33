import test from "node:test";
import assert from "node:assert/strict";
import {addBot,removeBot,addGhostBot,removeGhostBot,requestSeat,seatIndex,seatToken,waitingSlots,canAddBot,canStart,chooseRole,chooseName,chooseAbilities,createRoom,realSlots,syncMembers,hasBots} from "../src/room.js";

test("a host explicitly adds the ghost and up to three human bots, and can play or remove them",()=>{
  const room=createRoom("normal","โฮสต์");
  assert(!canStart(room));
  assert(!hasBots(room));
  assert(addGhostBot(room));assert(hasBots(room));
  for(let i=0;i<3;i++)assert(addBot(room));
  assert.deepEqual(realSlots(room),[0]);
  assert.deepEqual(room.slots,[0,2,3,4]);
  assert.equal(room.botSlots.length,3);
  assert.equal(room.ghostSlot,null);
  assert(canStart(room));
  assert(!canAddBot(room));
  assert(!addBot(room));
  assert.equal(new Set(room.botSlots.map(s=>room.careers[s])).size,3);
  for(let i=0;i<3;i++)assert(removeBot(room));
  assert(!removeBot(room));
  assert.deepEqual(room.slots,[0]);
  assert(!canStart(room));
  assert(removeGhostBot(room));assert(!hasBots(room));
});

test("a real host ghost can add four survivors and can relinquish the role without needing a real peer",()=>{
  const room=createRoom("hard");
  chooseRole(room,0,"ghost");
  assert(!hasBots(room));
  assert(!canStart(room));
  for(let i=0;i<4;i++) assert(addBot(room));
  assert(hasBots(room));
  assert.equal(room.ghostSlot,0);
  assert.equal(room.botSlots.length,4);
  assert(canStart(room));
  assert(!addBot(room));
  for(const slot of room.botSlots) {
    chooseRole(room,slot,"ghost");
    assert.equal(room.ghostSlot,0);
    assert(!chooseName(room,slot,"spoofed"));
    const career=room.careers[slot];
    chooseAbilities(room,slot,career==="medic"?"guard":"medic","blackout");
    assert.equal(room.careers[slot],career);
    assert.equal(room.ghostType,"warden");
  }
  assert(!chooseRole(room,0,"human")); // no silently removed human bot
  const chosen=room.humanSeats[1];
  assert(requestSeat(room,0,1,chosen,4).ok);
  assert.equal(room.ghostSlot,null);
  assert(room.ghostEnabled);assert.equal(room.humanSeats[1],0);
  assert.equal(room.botSlots.length,3);
  assert.equal(room.slots.length,4);
  assert.equal(room.seatRequests.length,0);
  assert(canStart(room));
  assert.equal(room.difficulty,"hard");
});

test("real peers replace matching AI slots; fifth real arrival waits then explicitly chooses ghost",()=>{
  const room=createRoom();
  for(let i=0;i<3;i++)assert(addBot(room));
  let slot=room.botSlots[0];
  const oldName=room.names[slot];
  syncMembers(room,[slot]);
  assert(!room.botSlots.includes(slot));
  assert.notEqual(room.names[slot],oldName);
  assert.equal(room.careers[slot],"runner");
  assert(chooseName(room,slot,"เพื่อน"));
  assert.equal(room.names[slot],"เพื่อน");
  const before=room.names[slot];
  syncMembers(room,[slot,2]);
  assert.equal(room.names[slot],before);
  assert(!room.botSlots.includes(2));
  syncMembers(room,[1,2,3,4]);
  assert.equal(room.botSlots.length,0);
  assert.deepEqual(realSlots(room),[0,1,2,3,4]);
  assert.equal(room.ghostSlot,null);
  assert(!canStart(room));
  assert.equal(waitingSlots(room).length,1);
  const waiting=waitingSlots(room)[0];
  assert(requestSeat(room,waiting,4,seatToken(room,4),seatIndex(room,waiting)).ok);
  assert.equal(room.ghostSlot,waiting);
  assert(!hasBots(room));
  assert(canStart(room));
});

test("a real ghost retains their role while arriving real humans replace bot IDs, departing peer slots are reusable",()=>{
  const room=createRoom();
  chooseRole(room,0,"ghost");
  for(let i=0;i<4;i++)assert(addBot(room));
  syncMembers(room,[1]);
  assert.equal(room.ghostSlot,0);
  assert.deepEqual(realSlots(room),[0,1]);
  assert.equal(room.botSlots.length,3);
  syncMembers(room,[]);
  assert(!room.slots.includes(1));
  assert(addBot(room));
  assert(room.botSlots.includes(1));
  assert.equal(room.ghostSlot,0);
});

test("lobby difficulty cycles as one permanent host control before and after adding bots",async()=>{
  const {cycleRoomDifficulty,roomFor}=await import("../src/room.js");
  const room=createRoom("normal");
  assert(!hasBots(room));
  assert(cycleRoomDifficulty(room,0));assert.equal(room.difficulty,"hard");
  assert(!cycleRoomDifficulty(room,1));assert.equal(room.difficulty,"hard");
  assert(addBot(room,2));assert(addGhostBot(room));assert.equal(room.difficulty,"hard");
  assert(cycleRoomDifficulty(room,0));assert.equal(room.difficulty,"easy");
  assert(removeBot(room));assert(removeGhostBot(room));assert.equal(room.difficulty,"easy");
  assert(cycleRoomDifficulty(room,0));assert.equal(room.difficulty,"normal");
  syncMembers(room,[1]);
  assert(cycleRoomDifficulty(room,0));assert.equal(roomFor(room,1).difficulty,"hard");
  assert(!cycleRoomDifficulty(room,1));assert.equal(roomFor(room,1).difficulty,"hard");
});
