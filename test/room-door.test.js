import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, stateFor, beamHits, canWard } from "../src/game.js";
import { clear, sight } from "../src/floor.js";
import { roomDoorAction, useRoomDoor, doorClosed, doorWarningNear, DOOR_RULES, ROOM_DOOR, roomDoors, roomDoorSpec, doorState, blockingDoor } from "../src/room-door.js";
import { actionAt, interact } from "../src/story.js";
import { canTransfer } from "../src/team-play.js";
import { nearbyDrop } from "../src/inventory.js";
import { voiceGain } from "../src/voice.js";
import { thirdPersonCamera } from "../src/player-camera.js";
import { respawnPoint } from "../src/respawn.js";
import { emitNoise, ghostCanSee } from "../src/hearing.js";
import { audioSnapshot, gameSoundCues } from "../src/audio.js";
const inner={x:-2.5,z:-9,floor:3,yaw:-Math.PI/2,pitch:0};
const outer={x:-1.3,z:-9,floor:3,yaw:Math.PI/2,pitch:0};
const idle={forward:0,right:0,run:false,light:false,yaw:0,pitch:0};
function setup(opts={}){
 const g=newGame([0,1],{ghostSlot:1,...opts});
 Object.assign(g.players[0],inner);Object.assign(g.ghost,outer,{active:true,delay:0,stun:0});
 return g;
}
const update=(g,n,inputs={})=>{for(let i=0;i<n;i++)step(g,structuredClone(inputs),.025);};
test("room 303 starts open; close from inside latches temporarily and reopens immediately from inside",()=>{
 const g=setup(),p=g.players[0];assert(!doorClosed(g));
 // The sliding leaf parks inside the partition; a visible fixed divider
 // keeps the previous open-leaf footprint, so no new invisible obstacle.
 assert(!clear(-2.72,-9.61,3,true,true,g));assert(!clear(-2.72,-9.61,2,true,true,g));
 assert.equal(actionAt(g,p).kind,"roomDoor");assert.equal(interact(g,p).kind,"roomDoor");
 assert(doorClosed(g));assert.equal(g.roomDoor.latch,8);
 assert.equal(roomDoorAction(g,{...p,...outer}).kind,"locked");
 assert.equal(roomDoorAction(g,{...p,x:-1.605,z:-8.52,yaw:outer.yaw}).kind,"locked");
 assert.equal(roomDoorAction(g,{...p,x:-2.195,z:-8.52,yaw:inner.yaw}).verb,"เปิด");
 assert.equal(roomDoorAction(g,{...p,...inner}).verb,"เปิด");
 assert(useRoomDoor(g,p));assert(!doorClosed(g));assert.equal(g.roomDoor.latch,0);
 assert(useRoomDoor(g,{...p,...outer}));assert(doorClosed(g));assert.equal(g.roomDoor.latch,0);
 assert(useRoomDoor(g,{...p,...outer}));assert(!doorClosed(g));
});
test("door refuses to close on any living actor, also an inactive ghost, while nearby object/other floors are unaffected",()=>{
 const g=setup(),p=g.players[0];g.ghost.active=false;g.ghost.x=ROOM_DOOR.x;
 assert.equal(roomDoorAction(g,p).kind,"locked");assert(!useRoomDoor(g,p));assert(!doorClosed(g));
 g.ghost.floor=2;assert(useRoomDoor(g,p));assert(doorClosed(g));
 assert.equal(roomDoorAction(g,{...p,floor:2}),null);
 assert.equal(roomDoorAction(g,{...p,yaw:0}),null);
});
test("collision, capture, torch, ward, name visibility, voice and cameras obey the closed door during actual ticks",()=>{
 const g=setup();const p=g.players[0];p.x=-2.36;g.ghost.x=-1.44;
 assert(clear(p.x,p.z,3,true,true,g));assert(clear(g.ghost.x,g.ghost.z,3,true,true,g));
 assert(useRoomDoor(g,p));assert(!sight(p,g.ghost,g));assert(!ghostCanSee(g.ghost,p,g));
 assert(!clear(-1.9,-9,3,true,true,g));assert(clear(-1.9,-9,2,true,true,g));
 const cam=thirdPersonCamera(g,p,Math.PI/2,0);assert(cam.position.x<ROOM_DOOR.x);
 p.light=true;assert(!beamHits(g,p));assert(!canWard(p,g.ghost,g));
 update(g,40,{0:{...idle,yaw:inner.yaw},1:{...idle,yaw:Math.PI/2,attack:true}});assert.equal(p.hits,0);
 assert.equal(stateFor(g,1).players[0].obscured,true);
 assert(useRoomDoor(g,p));p.light=true;assert(beamHits(g,p));assert(canWard(p,g.ghost,g));
 p.light=false;update(g,100,{1:{...idle,yaw:Math.PI/2,attack:true}});assert.equal(p.hits,1);
 const human=newGame([0,1]);Object.assign(human.players[0],inner);Object.assign(human.players[1],outer);
 const loud=voiceGain(human,0,1);human.drops=[{...outer,item:{id:99,type:"ward"}}];
 assert(canTransfer(human,0,1));assert(nearbyDrop(human,human.players[0]));
 assert(useRoomDoor(human,human.players[0]));assert(voiceGain(human,0,1)<loud);
 assert(!canTransfer(human,0,1));assert(!nearbyDrop(human,human.players[0]));
});
test("a controlled ghost pushing from the hall must warn then break the latch; stopping interrupts the attempt",()=>{
 const g=setup(),p=g.players[0],ghost=g.ghost;assert(useRoomDoor(g,p));
 const before=audioSnapshot(g,p);const push={...idle,yaw:Math.PI/2,forward:1};
 update(g,20,{1:push});assert(doorClosed(g));assert(doorWarningNear(g,p));
 assert(gameSoundCues(before,audioSnapshot(g,p)).includes("locked"));
 update(g,9,{1:idle});assert.equal(g.roomDoor.warning,0);
 update(g,40,{1:push});assert(doorClosed(g));assert(ghost.x>ROOM_DOOR.x);
 update(g,41,{1:push});assert(!doorClosed(g));assert.equal(g.roomDoor.event,"force");assert.equal(g.roomDoor.latch,0);assert.equal(g.roomDoor.seq,4);
});
test("bot survivor opens a closed door to a real objective and exits from the inside; an 8 second latch expires",()=>{
 const g=newGame([0,1],{ghostSlot:0,botSlots:[1]});const p=g.players[1];
 Object.assign(g.ghost,{floor:2,x:14.2,z:-18});Object.assign(p,{...outer,job:"runner"});
 g.fuses[0].room=303;g.fuses[1].room=211;
 Object.assign(g,{keyRoom:309,wardRoom:307,noteRooms:[302,304,306],evidenceRooms:[202,209]});
 // Force a prior human's legitimate inner closure, not hidden bot knowledge.
 assert(useRoomDoor(g,{...p,...inner}));
 for(let i=0;i<1600&&!g.fuses[0].taken;i++)step(g,{},.025);
 assert(g.fuses[0].taken,JSON.stringify({player:p,door:g.roomDoor,task:p.botTask}));
 assert(!doorClosed(g));assert.equal(g.roomDoor.latch,0);
 // Bot now carries the fuse, so its normal delivery task must leave the
 // room. Position it just inside the doorway and close again.
 Object.assign(p,inner);assert(useRoomDoor(g,p));assert(g.roomDoor.latch>0);
 for(let i=0;i<400&&p.x<ROOM_DOOR.x+.32;i++)step(g,{},.025);
 assert(p.x>ROOM_DOOR.x+.3);assert(!doorClosed(g));
});
test("bot ghost follows a heard point to the door and breaks it; closed room excluded from respawn",()=>{
 const g=newGame([0]);const p=g.players[0],ghost=g.ghost;
 Object.assign(p,inner);Object.assign(ghost,outer,{active:true,delay:0,stun:0});
 assert(useRoomDoor(g,p));assert(emitNoise(g,p,"door",{slot:"0",level:1,remember:10}));
 let warned=false;
 for(let i=0;i<125&&doorClosed(g);i++){step(g,{},.025);warned||=g.roomDoor.warning>0;}
 assert(warned);assert(!doorClosed(g),JSON.stringify({ghost,door:g.roomDoor}));
 Object.assign(g.roomDoor,{closed:true,latch:8});for(let i=0;i<100;i++){
  const point=respawnPoint(g,p,()=>i/100);
  assert(!(point.floor===3&&point.x<-1.9&&Math.abs(point.z+9)<3.5),JSON.stringify(point));
 }
});
test("closing the door mid-route preserves a bot's task and reopening resumes it without a player order",()=>{
 const g=newGame([0,1,2],{ghostSlot:2,botSlots:[1]});
 const person=g.players[0],bot=g.players[1];
 Object.assign(person,inner);Object.assign(bot,{x:0,z:-8.9,floor:3,yaw:0});
 Object.assign(g.ghost,{active:false,floor:2,x:14.2,z:-18});
 g.fuses[0].room=303;g.fuses[1].room=211;
 Object.assign(g,{keyRoom:309,wardRoom:307,noteRooms:[302,304,306],evidenceRooms:[202,209]});
 update(g,6,{0:{...idle,yaw:inner.yaw}});
 assert(bot.botTask?.label.includes("303"),JSON.stringify(bot.botTask));
 assert(bot.x<0);
 step(g,{0:{...idle,yaw:inner.yaw,use:true}},.025);
 assert(doorClosed(g));assert(g.roomDoor.latch>0);
 update(g,60,{0:{...idle,yaw:inner.yaw}});
 assert(doorClosed(g));assert(bot.x>ROOM_DOOR.x+.28);assert(bot.botTask?.label.includes("303"));
 step(g,{0:{...idle,yaw:inner.yaw,use:true}},.025);assert(!doorClosed(g));
 for(let i=0;i<800&&!g.fuses[0].taken;i++)step(g,{0:{...idle,yaw:inner.yaw}},.025);
 assert(g.fuses[0].taken,JSON.stringify({bot,door:g.roomDoor}));
 assert(bot.items.some(i=>i.type==="fuse"));
});

test("ghost can force an unlatched door from the inside too, without reaching through it",()=>{
 const g=setup(),p=g.players[0],ghost=g.ghost;
 Object.assign(p,outer);Object.assign(ghost,inner);
 assert(useRoomDoor(g,p));assert.equal(g.roomDoor.latch,0);
 update(g,30,{1:{...idle,yaw:-Math.PI/2,forward:1}});
 assert(doorClosed(g));assert.equal(p.hits,0);assert(ghost.x<ROOM_DOOR.x);
 update(g,51,{1:{...idle,yaw:-Math.PI/2,forward:1}});
 assert(!doorClosed(g));assert.equal(g.roomDoor.event,"force");
});

test("ghost can press the actual panel at a valid doorway edge, not only its center",()=>{
 for(const z of [-8.52,-8.44,-9.48,-9.56]){
  const g=setup(),p=g.players[0],ghost=g.ghost;
  Object.assign(ghost,{...outer,z});
  assert(useRoomDoor(g,p));
  update(g,30,{1:{...idle,yaw:Math.PI/2,forward:1}});
  assert(doorClosed(g));assert(g.roomDoor.warning>0);
  update(g,51,{1:{...idle,yaw:Math.PI/2,forward:1}});
  assert(!doorClosed(g));assert.equal(g.roomDoor.event,"force");assert.equal(g.roomDoor.seq,3);
 }
});

test("every ordinary tactical bedroom has independent physical doors except the CCTV quest shutter",()=>{
 const game=newGame([0,1],{ghostSlot:1,investigation:true}),p=game.players[0],h=game.ghost;
 assert.equal(roomDoors().length,23);assert(!roomDoorSpec(210));
 Object.assign(h,{floor:3,x:14.2,z:-20});
 for(const n of [302,307,205,212]){
  const d=roomDoorSpec(n),a={x:d.x+d.side*.6,z:d.z,floor:d.floor,yaw:d.side*Math.PI/2,pitch:0},b={x:d.x-d.side*.6,z:d.z,floor:d.floor,yaw:-d.side*Math.PI/2,pitch:0};
  Object.assign(p,a);
  assert.equal(roomDoorAction(game,p)?.number,n);
  assert(useRoomDoor(game,p));assert(doorClosed(game,n));
  assert.equal(blockingDoor(game,a,b)?.number,n);assert(!sight(a,b,game));assert(!clear(d.x,d.z,d.floor,true,true,game));
  assert(useRoomDoor(game,p));assert(!doorClosed(game,n));assert(sight(a,b,game));
 }
 assert(!doorClosed(game,303));
});
test("tactical respawn excludes every closed ordinary room, not just 303",()=>{
 const g=newGame([0,1],{ghostSlot:1,investigation:true}),p=g.players[0];g.installed=2;
 for(const n of [301,303,205,212]){const d=roomDoorSpec(n);Object.assign(p,{x:d.x+d.side*.6,z:d.z,floor:d.floor,yaw:d.side*Math.PI/2,pitch:0});assert(useRoomDoor(g,p));}
 for(let i=0;i<100;i++){const q=respawnPoint(g,p,()=>i/100);assert(![301,303,205,212].some(n=>{const d=roomDoorSpec(n);return q.floor===d.floor&&(q.x-d.x)*d.side>0&&Math.abs(q.x-d.x)<5.2&&Math.abs(q.z-d.z)<3.5}));}
});
