import test from "node:test";
import assert from "node:assert/strict";
import {createRoom,capacity,actorCapacity,seatCount,seatIndex,seatToken,requestSeat,replySeatRequest,addBot,removeBot,addGhostBot,removeGhostBot,syncMembers,canStart,roundHunters,roomFor,chooseGhostPerk,chooseHumanPerk,changeDormMode,canChangeDormMode} from "../src/room.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
const move=(r,id,i)=>requestSeat(r,id,i,seatToken(r,i),seatIndex(r,id));
test("V2 ten actual slots, eight survivors and two real hunters; short remains 4+1",()=>{
 const r=createRoom("normal","host",true);assert.equal(capacity(r),10);assert.equal(actorCapacity(r),10);assert.equal(seatCount(r),10);
 assert(!canStart(r));assert(addGhostBot(r,0,8));assert(canStart(r));assert(addGhostBot(r,0,9));
 syncMembers(r,[1,2,3,4,5,6,7,8,9]);
 assert.equal(r.slots.length,10);assert.equal(r.humanSeats.length,8);assert.equal(r.humanSeats.filter(x=>x!=null).length,8);
 assert(move(r,8,8).ok);assert(move(r,9,9).ok);const h=roundHunters(r);assert.equal(h.ghostSlot,8);assert.equal(h.secondGhost.slot,9);assert(canStart(r));
 const old=createRoom();assert.equal(capacity(old),5);assert.equal(actorCapacity(old),5);assert.equal(seatCount(old),5);
 syncMembers(old,[1,2,3,4,5,6,7]);assert.equal(old.slots.length,5);
});
test("8 actual connections incl two human hunters + 2 survivor bots with slots 8/9",()=>{
 const r=createRoom("normal","host",true);syncMembers(r,[1,2,3,4,5,6,7]);
 assert(move(r,6,8).ok);assert(move(r,7,9).ok);
 assert(addBot(r));assert(addBot(r));assert.deepEqual([...r.botSlots].sort(),[8,9]);
 assert.equal(r.slots.length,10);assert.equal(r.humanSeats.filter(x=>x!=null).length,8);assert(canStart(r));
 assert.equal(roundHunters(r).ghostSlot,6);assert.equal(roundHunters(r).secondGhost.slot,7);
 chooseGhostPerk(r,6,"gold");chooseGhostPerk(r,7,"quiet");chooseHumanPerk(r,0,"economy");
 assert.equal(roomFor(r,0).ghostPerk,undefined);assert.equal(roomFor(r,0).second.ghostPerk,undefined);
 assert.equal(roomFor(r,6).humanPerks,undefined);assert.equal(roomFor(r,6).second.ghostPerk,undefined);
 assert.equal(roomFor(r,7).ghostPerk,undefined);assert.equal(roomFor(r,7).humanPerks,undefined);
 assert.equal(roomFor(r,7).second.ghostPerk,r.second.ghostPerk);
 assert(!canChangeDormMode(r,false));
});
test("mode change is explicit and safe; high virtual IDs must be removed before legacy shrink",()=>{
 const r=createRoom("normal","host",true);assert(addGhostBot(r,0,8));assert(addGhostBot(r,0,9));assert(addBot(r));
 assert(!changeDormMode(r,false));assert(removeGhostBot(r,0,9));assert(removeBot(r,9));
 assert(changeDormMode(r,false));assert.equal(seatCount(r),5);assert.equal(r.ghostEnabled,true);
 assert(changeDormMode(r,true));assert.equal(seatCount(r),10);assert.equal(r.second.ghostEnabled,false);
});
test("new real actor never inherits virtual bot identity, seat swaps remain consensual",()=>{
 const r=createRoom("normal","host",true);for(let i=0;i<7;i++)assert(addBot(r));
 assert.deepEqual(r.botSlots,[9,8,7,6,5,4,3]);
 syncMembers(r,[1,2,3,4,5,6,7]);
 assert.equal(r.humanSeats.filter(i=>i!=null).length,8);assert.equal(new Set(r.slots).size,r.slots.length);
 assert.equal(r.botSlots.length,0);
 const req=move(r,1,seatIndex(r,2));assert(req.ok&&req.status==="requested");assert(replySeatRequest(r,2,req.request.id,"accept").ok);assert.equal(seatIndex(r,1),req.request.toIndex);
});
test("V2 private frame codec allows slot 8/9 and validates complete work gestures",()=>{
 const input={yaw:0,pitch:0,forward:0,right:0,work:{session:1,step:2,button:0,gesture:{kind:"turn",direction:-1}},slot:9,x:999};
 const valid=sanitizeRemoteInput(input);assert.deepEqual(valid.work,input.work);assert.equal(valid.slot,undefined);assert.equal(valid.x,undefined);
 assert.equal(sanitizeRemoteInput({...input,work:{...input.work,gesture:{kind:"turn",direction:2}}}).work,undefined);
 const message={type:"frame",game:{seconds:123,players:Object.fromEntries([0,1,2,3,4,5,8,9].map(slot=>[slot,{name:"ทดสอบ "+slot}])),ghost:{},partner:{},dorm:{done:[]}}};
 const a=new HospitalFrameSender(1),b=new HospitalFrameReceiver(1),send=a.prepare(JSON.stringify(message),0);assert(send);a.commit(send,0);
 const decoded=b.receive(send.packet);assert.deepEqual(decoded.message,message);assert(decoded.ack);
});
