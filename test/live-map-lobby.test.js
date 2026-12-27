import test from "node:test";
import assert from "node:assert/strict";
import {createRoom,capacity,seatCount,normalizeLiveRoom,changeLiveMap,changeDormMode,syncMembers,seatIndex,requestSeat,seatToken,roundHunters,canStart,roomFor} from "../src/room.js";
test("both canonical live maps support ten slots, exactly eight survivors and two hunters",()=>{
 for(const map of ["dorm","hospital"]){
  const room=createRoom("normal","host",map);
  assert.equal(room.map,map);assert.equal(room.dormV2,map==="dorm");
  assert.equal(capacity(room),10);assert.equal(seatCount(room),10);assert(!changeDormMode(room,false));
  syncMembers(room,[1,2,3,4,5,6,7,8,9]);
  for(const slot of [8,9])assert(requestSeat(room,slot,slot,seatToken(room,slot),seatIndex(room,slot)).ok);
  assert(canStart(room));assert.equal(room.humanSeats.filter(x=>x!=null).length,8);
  assert.equal(roundHunters(room).ghostSlot,8);assert.equal(roundHunters(room).secondGhost.slot,9);
  for(const slot of room.slots)assert.equal(roomFor(room,slot).map,map);
 }
});
test("saved legacy live room migrations preserve seats, never start V1",()=>{
 const room=createRoom("normal","host",false);syncMembers(room,[1,2]);
 const seats=room.humanSeats.slice();
 normalizeLiveRoom(room);assert.equal(room.map,"dorm");assert(room.dormV2);
 assert.equal(capacity(room),10);assert.equal(seatCount(room),10);assert.deepEqual(room.humanSeats.slice(0,seats.length),seats);
 assert(!changeDormMode(room,false));
 const hospital=createRoom("normal","host","hospital");hospital.humanSeats=[0,1,2,null,null,null,null,null];
 normalizeLiveRoom(hospital,"hospital");assert.equal(hospital.dormV2,false);
 assert.equal(capacity(hospital),10);assert.deepEqual(hospital.humanSeats.slice(0,3),[0,1,2]);
});
import {FRAME_CODEC,FRAME_BASELINE_CODEC,HospitalFrameSender,HospitalFrameReceiver,encodeHospitalFrame,decodeHospitalFrame,isBaselineFrame} from "../src/frame-codec.js";
import {Lobby} from "../src/online.js";
test("hospital map uses same bounded v4 baseline, slots 8/9 and B1 redaction without mixing peers",()=>{
 const frame={type:"frame",game:{map:"hospital",seconds:1500,hospital:{chapter:0,questOverview:[]},players:{"0":{name:"host"},"9":{obscured:true}},ghost:{slot:8},partner:{slot:7},bloodMarks:[{id:1,floor:10,x:1,z:2,alpha:.5,size:.25}],padding:"abc".repeat(1000)}};
 const raw=JSON.stringify(frame),a=new HospitalFrameSender(7),b=new HospitalFrameReceiver(7);
 const key=a.prepare(raw,0);assert(key);a.commit(key,0);
 assert.deepEqual(b.receive(key.packet).message,frame);
 assert(a.ack(key.seq,7));
 frame.game.seconds-=.1;const delta=a.prepare(JSON.stringify(frame),100);assert(delta);a.commit(delta,100);
 assert.deepEqual(b.receive(delta.packet).message,frame);
 assert.deepEqual(decodeHospitalFrame(encodeHospitalFrame(JSON.stringify(frame))),frame);
 const sent=[],host={host:true,connected:()=>[{slot:1,frameCodec:true,baselineCodec:false,channel:{bufferedAmount:0,send:x=>sent.push(x)}}]};
 assert(Lobby.prototype.send.call(host,frame,1,100));assert.equal(typeof sent[0],"string");
 assert.equal(FRAME_BASELINE_CODEC,"maps-baseline-5");
});
import {newGame} from "../src/game.js";
import {voiceGain,voiceActor} from "../src/voice.js";
import {voiceActivityFor,sanitizeSpeakers} from "../src/voice-activity.js";
test("voice recognizes slot 9 in either live map and never lets a dead hunter listen or speak",()=>{
 const slots=Array.from({length:10},(_,slot)=>slot);
 for(const map of ["dorm","hospital"]){
  const game=newGame(slots,{map,dormV2:map==="dorm",ghostSlot:8,secondGhost:{slot:9,type:"blackout"}});
  const human=game.players[7],hunter=game.partner;
  assert.equal(voiceActor(game,9),hunter);
  Object.assign(hunter,{x:human.x,z:human.z,floor:human.floor,active:true,delay:0,stun:0});
  assert.equal(voiceGain(game,7,9),.85);assert.equal(voiceGain(game,9,7),.85);
  assert.equal(sanitizeSpeakers([{slot:9,level:3},{slot:10,level:3}]).length,1);
  assert.deepEqual(voiceActivityFor(null,7,[{slot:9,level:.1}],slots).map(x=>x.slot),[9]);
  hunter.hearts=0;
  assert.equal(voiceGain(game,7,9),0);assert.equal(voiceGain(game,9,7),0);
  assert.deepEqual(voiceActivityFor(game,9,[{slot:7,level:.1}],slots),[]);
  assert.deepEqual(voiceActivityFor(game,7,[{slot:9,level:.1}],slots),[]);
 }
});

test("only host can switch either live map without changing a full roster or choices",()=>{
 const room=createRoom("hard","abc","dorm");syncMembers(room,[1,2,3,4,5,6,7,8,9]);
 for(const slot of [8,9])assert(requestSeat(room,slot,slot,seatToken(room,slot),seatIndex(room,slot)).ok);
 const before=structuredClone(room);
 assert(!changeLiveMap(room,1,"hospital"));assert(!changeLiveMap(room,0,"classic"));assert.deepEqual(room,before);
 assert(changeLiveMap(room,0,"hospital"));assert.equal(room.map,"hospital");assert.equal(room.dormV2,false);
 assert.deepEqual(room.humanSeats,before.humanSeats);assert.deepEqual(room.second,before.second);assert.deepEqual(room.careers,before.careers);assert.deepEqual(room.names,before.names);assert(canStart(room));
 assert(changeLiveMap(room,0,"dorm"));assert.deepEqual(room,before);
});
