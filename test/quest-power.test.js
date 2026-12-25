import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step } from "../src/game.js";
import { desk, north, panel, radio, clear } from "../src/floor.js";
import { actionAt, interact, mission, noteDesk, records, wardDesk, wingName } from "../src/story.js";
import { cctvDoor, cctvUnlocked, circuit, powerLevel } from "../src/power.js";
import { atTerminal, terminal, feeds } from "../src/cameras.js";
import { hideable, storageFor, opened } from "../src/storage.js";

function stand(p,number) {
  const r=desk(number), cupboard=!hideable(number);
  Object.assign(p,{floor:Math.floor(number/100),x:r.wing+r.side*(cupboard?4:4.6),z:r.z-(cupboard?1.65:0),
    pitch:storageFor(number)==="lowerDrawers"?-1.15:-.6,yaw:0});
}
function useRoom(g,p,n,kind) {
  stand(p,n);
  if(!opened(g,storageFor(n),n)) {
    assert.equal(actionAt(g,p)?.kind,"toggle",String(n));
    interact(g,p);
  }
  assert.equal(actionAt(g,p)?.kind,kind,String(n));
  interact(g,p);
}
function panelAt(p){Object.assign(p,{floor:3,x:panel.x,z:north,pitch:0});}
test("random quest items can be on both floors and in both wings, with no overlap or locked-room dependency",()=>{
  const seen=Array.from({length:6},()=>new Set()), combos=new Set();
  for(let i=0;i<350;i++){
    const g=newGame(), p=g.players[0];
    const rooms=[...g.fuses.map(f=>f.room),g.keyRoom,g.wardRoom,...g.evidenceRooms];
    assert.equal(new Set([...rooms,...g.noteRooms,...records]).size,11);
    assert(!rooms.includes(210));assert(!rooms.includes(312));
    assert.equal(g.noteRooms.length,3);
    rooms.forEach((n,j)=>seen[j].add(Math.floor(n/100)+wingName(n)));
    combos.add(wingName(rooms[0])+wingName(rooms[1]));
    assert(mission(g,p).hint.includes("ปีก "+wingName(rooms[0])));
    // A player may descend and find the lower fuse even before the first upper fuse.
    stand(p,rooms[1]);
    assert(mission(g,p).hint.includes("ชั้น 2 ปีก "+wingName(rooms[1])));
    useRoom(g,p,rooms[1],"fuse");
    assert.equal(g.stage,"search");assert.equal(g.installed,0);
    panelAt(p);interact(g,p);
    assert.equal(powerLevel(g),1);assert(!cctvUnlocked(g));
    useRoom(g,p,rooms[0],"fuse");panelAt(p);interact(g,p);
    assert.equal(powerLevel(g),2);assert.equal(g.stage,"bells");
    // Key and both evidence items are blocked until the relevant story stage.
    stand(p,g.keyRoom);assert.notEqual(actionAt(g,p)?.kind,"key");
    g.stage="key";
    useRoom(g,p,g.keyRoom,"key");
    assert.equal(g.stage,"case");
    const chest=desk(312);
    Object.assign(p,{floor:3,x:chest.wing+chest.side*4.6,z:chest.z,pitch:0});
    interact(g,p);assert.equal(g.stage,"radio");
    // Open both proof containers early. The later items must appear without reopening.
    for(const n of g.evidenceRooms){stand(p,n);assert.equal(actionAt(g,p)?.kind,"toggle");interact(g,p);assert.notEqual(actionAt(g,p)?.kind,"collect");}
    Object.assign(p,{floor:3,x:radio.x,z:radio.z-1.25,pitch:0});interact(g,p);
    assert.equal(g.stage,"evidence");
    for(const n of g.evidenceRooms){stand(p,n);assert.equal(actionAt(g,p)?.kind,"collect");interact(g,p);}
    assert.equal(g.stage,"fax");
    assert.deepEqual(p.items.slice(-2).map(o=>o.type),["log","film"]);
  }
  assert.equal(combos.size,4);
  assert.deepEqual(seen.map(s=>s.size),[2,2,4,4,4,4]);
});
test("only the second installed fuse opens physical CCTV doorway and all eight feeds",()=>{
  const g=newGame([0,1]),a=g.players[0],b=g.players[1];
  const goDoor=()=>Object.assign(b,{floor:2,x:cctvDoor.x-.8,z:cctvDoor.z,yaw:-Math.PI/2,pitch:0});
  const walk=()=>{for(let i=0;i<60;i++)step(g,{1:{yaw:-Math.PI/2,pitch:0,forward:1,right:0,light:false}},.016);};
  for(const received of [0,1,2]){
    assert.equal(powerLevel(g),received);
    assert.equal(clear(cctvDoor.x,cctvDoor.z,2,cctvUnlocked(g)),received===2);
    goDoor();if(received<2)assert.equal(actionAt(g,b)?.kind,"locked");
    walk();assert.equal(b.x>cctvDoor.x,received===2);
    Object.assign(b,{floor:2,x:terminal.x-1.6,z:terminal.z,pitch:0});
    assert.equal(atTerminal(g,b),received===2);
    if(received===2){interact(g,b);assert.equal(b.camera,0);assert.equal(feeds.length,8);break;}
    g.ghost.active=false;g.ghost.delay=999;
    useRoom(g,a,g.fuses[received].room,"fuse");panelAt(a);interact(g,a);
  }
  // The same coordinate on floor 3 is never blocked by the camera-room gate.
  assert(clear(cctvDoor.x,cctvDoor.z,3,false));
  const counts=[0,1,2].map(p=>[3,2].flatMap(f=>[0,1].flatMap(w=>[0,1,2,3].map(i=>circuit(i,f,w)))).filter(c=>c<=p).length);
  assert(counts[0]>0 && counts[0]<counts[1] && counts[1]<counts[2]);
});
