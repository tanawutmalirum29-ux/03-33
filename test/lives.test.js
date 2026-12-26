import test from "node:test";
import assert from "node:assert/strict";
import { newGame, removePlayer, RULES, stateFor, step, canWard } from "../src/game.js";
import { activate } from "../src/abilities.js";
import { emitNoise, ghostCanSee } from "../src/hearing.js";
import { addItem, nearbyDrop, pickUpDrop } from "../src/inventory.js";
import { actionAt, interact } from "../src/story.js";
import { voiceGain } from "../src/voice.js";
import { clear, sight, roomsOn, locationLabel, walkingDistance } from "../src/floor.js";

import { respawnPoint } from "../src/respawn.js";
import { CCTV_ROOM, cctvUnlocked } from "../src/power.js";

const idle = { yaw: 0, pitch: 0, light: false, forward: 0, right: 0, run: false };

// Each controlled attack still needs its ordinary full uninterrupted windup.
// Place actors on a valid corridor tile and deliberately clear the respawn
// grace before starting the next encounter, not while that encounter is live.
function encounter(game, slot) {
  const p=game.players[slot], before=p.hits;
  Object.assign(p,{x:0,z:-6,floor:3,shield:0,light:false,yaw:Math.PI,pitch:0});
  Object.assign(game.ghost,{x:0,z:-6.4,floor:3,active:true,stun:0,delay:0,frozen:false,power:0,victim:null,windup:0,attack:null,yaw:0,huntRest:0});
  for(let i=0;i<45&&p.hits===before;i++)step(game,{[slot]:{...idle,yaw:Math.PI},...(game.ghost.slot!==null?{[game.ghost.slot]:{...idle,yaw:Math.PI,attack:i===0}}:{})},.02);
  assert.equal(p.hits,before+1);
  return p;
}

test("authoritative two lives: first catch wounds in place, final catch ends solo for bot and human ghosts", () => {
  for(const ghostSlot of [null, 1]){
    const game=newGame(ghostSlot===null?[0]:[0,1],{ghostSlot});
    const p=game.players[0];
    assert.equal(p.lives,RULES.lives);
    assert.equal(p.eliminated,false);
    const startingIds=p.items.map(i=>i.id);
    for(let hit=1;hit<RULES.lives;hit++){
      const before=game.seconds;
      encounter(game,0);
      assert(game.seconds<before-RULES.penalty);
      assert.equal(game.ghost.delay,2.8);assert.equal(game.ghost.z,-6.4);
      assert.equal(p.lives,RULES.lives-hit);
      assert(!p.eliminated);
      assert.equal(p.x,0);assert.equal(p.z,-6);assert(!p.downed);assert(p.injuryTime>0);
      assert(clear(p.x,p.z,p.floor,false,false));
      assert.equal(p.lives,1);
      assert(p.shield>0);
      assert.deepEqual(p.items.map(i=>i.id),startingIds);
      assert.equal(game.result,"");
    }
    encounter(game,0);
    assert.equal(p.lives,0);
    assert.equal(p.hits,2);
    assert.equal(p.eliminated,true);
    assert.equal(p.z,-6,"second death does not teleport back to spawn");
    assert.equal(game.ghost.catches,2);
    assert.equal(game.result,"lost");
    assert.equal(game.lossReason,"lives");
    assert(game.seconds>0,"health, not timeout, ends this round");
    assert.equal(game.lastCatch.z,-6);
    const previous=structuredClone(game);
    step(game,{0:{...idle,use:true,skill:true,ward:true,forward:1}},1);
    assert.deepEqual(game,previous,"ending cannot be reversed by additional input");
    assert.equal(newGame().players[0].lives,2);
  }
});

test("eliminated teammate drops unique quest items, cannot act, target, see, or speak; remaining humans play",()=>{
  const game=newGame([0,1,2],{ghostSlot:2}), dead=game.players[0], ally=game.players[1];
  Object.assign(ally,{x:14.2,z:-14,floor:2,light:false});
  encounter(game,0);
  const key=addItem(game,"key",dead);
  const fuse=addItem(game,"fuse",dead);
  const lightId=dead.items.find(i=>i.type==="light").id,ids=dead.items.filter(i=>i.type!=="light").map(i=>i.id);
  encounter(game,0);
  assert.equal(game.result,"");
  assert.equal(dead.eliminated,true);
  assert.equal(ally.lives,2);
  assert.deepEqual(dead.items,[]);
  assert.deepEqual(game.drops.map(d=>d.item.id).sort((a,b)=>a-b),ids.sort((a,b)=>a-b));
  assert(!game.drops.some(d=>d.item.id===lightId));
  for(const drop of game.drops){
    assert(clear(drop.x,drop.z,drop.floor,false));
    assert(sight(dead,drop));
  }
  const keyDrop=game.drops.find(d=>d.item.id===key.id);
  Object.assign(ally,{x:keyDrop.x,z:keyDrop.z,floor:keyDrop.floor});
  assert.equal(nearbyDrop(game,ally).item.id,key.id);
  assert(pickUpDrop(game,ally,key.id));
  assert(ally.items.some(i=>i.id===key.id));
  assert(game.drops.some(d=>d.item.id===fuse.id));

  Object.assign(game.ghost,{x:dead.x,z:dead.z-.25,floor:dead.floor,active:true,delay:0,frozen:false,stun:0,type:"doll"});
  Object.assign(ally,{x:14.2,z:-14,floor:2});
  assert.equal(ghostCanSee(game.ghost,dead,game),false);
  assert.equal(canWard(dead,game.ghost),false);
  assert.equal(emitNoise(game,dead,"voice",{slot:"0",level:1}),false);
  assert.equal(emitNoise(game,{...dead,eliminated:false},"voice",{slot:"0",level:1}),false);
  assert.equal(voiceGain(game,0,2),0);
  assert.equal(voiceGain(game,2,0),0);
  assert.equal(voiceGain(game,0,1),0);
  assert.deepEqual(stateFor(game,2).players[0],{eliminated:true,lives:0});
  assert.equal(stateFor(game,1).players[0].eliminated,true);
  assert.equal(actionAt(game,dead),null);
  assert.equal(interact(game,dead),undefined);
  assert.equal(addItem(game,"key",dead),null);
  activate(game,dead);
  assert.equal(dead.power,0);
  const before=structuredClone(dead), input={...idle,forward:1,right:1,light:true,run:true,use:true,skill:true,ward:true,drop:1,channel:1};
  for(let i=0;i<90;i++)step(game,{0:input},.02);
  assert.deepEqual(dead,before);
  assert.equal(game.ghost.catches,2);
  assert.equal(game.ghost.victim,null);
  assert.equal(game.ghost.frozen,false);
  for(const k of ["use","skill","ward","drop","channel"])assert.equal(input[k],false);
  assert.equal(game.result,"");

  for(let i=0;i<RULES.lives;i++)encounter(game,1);
  assert.equal(game.result,"lost");
  assert.equal(game.lossReason,"lives");
  assert.equal(ally.eliminated,true);
});

test("disconnecting the final living survivor ends the round without reviving a dead teammate",()=>{
  const game=newGame([0,1]);
  Object.assign(game.players[1],{x:14.2,z:-14,floor:2});
  for(let i=0;i<RULES.lives;i++)encounter(game,0);
  assert.equal(game.result,"");
  removePlayer(game,1);
  assert.equal(game.result,"lost");
  assert.equal(game.lossReason,"lives");
  assert.equal(game.players[0].lives,0);
  assert(!game.players[1]);
  step(game,{1:{...idle,forward:1}},1);
  assert(!game.players[1]);

  const abandoned=newGame([0,1],{ghostSlot:1});
  removePlayer(abandoned,0);
  assert.equal(abandoned.result,"abandoned");
});

test("room respawn randomises both floors, avoids locked CCTV, furniture, and nearby actors",()=>{
  const g=newGame([0,1,2],{ghostSlot:2}),p=g.players[0],ally=g.players[1];
  Object.assign(p,{x:0,z:-6,floor:3});
  Object.assign(g.ghost,{x:0,z:-6.4,floor:3});
  Object.assign(ally,{x:18.2,z:-2,floor:2});
  for(const installed of [0,1,2]){
    g.installed=installed;g.stage=installed===2?"bells":"search";
    const seen=new Set();
    for(let i=0;i<128;i++){
      const q=respawnPoint(g,p,()=>i/128);
      const room=roomsOn(q.floor).find(r=>locationLabel(q)==="ห้อง "+r.number);
      assert(room,"must spawn inside a real room");
      assert(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g)));
      assert(Number.isFinite(walkingDistance(q,{x:room.wing,z:room.z})));
      if(installed!==2)assert.notEqual(room.number,CCTV_ROOM);
      if(q.floor===ally.floor)assert(Math.hypot(q.x-ally.x,q.z-ally.z)>=1.2);
      if(q.floor===g.ghost.floor){
        assert(Math.hypot(q.x-g.ghost.x,q.z-g.ghost.z)>=7);
        assert(Math.hypot(q.x,q.z+18.5)>=7);
      }
      seen.add(room.number);
    }
    assert([...seen].some(n=>n<300)&&[...seen].some(n=>n>=300));
    assert.equal(seen.has(CCTV_ROOM),installed===2);
    assert(seen.size>=12);
  }
});
