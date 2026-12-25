import test from "node:test";
import assert from "node:assert/strict";
import { newGame, removePlayer, RULES, stateFor, step, lit, canWard } from "../src/game.js";
import { activate } from "../src/abilities.js";
import { emitNoise, ghostCanSee } from "../src/hearing.js";
import { addItem, nearbyDrop, pickUpDrop } from "../src/inventory.js";
import { actionAt, interact } from "../src/story.js";
import { voiceGain } from "../src/voice.js";
import { clear, sight } from "../src/floor.js";

const idle = { yaw: 0, pitch: 0, light: false, forward: 0, right: 0, run: false };

// Each controlled attack still needs its ordinary full uninterrupted windup.
// Place actors on a valid corridor tile and deliberately clear the respawn
// grace before starting the next encounter, not while that encounter is live.
function encounter(game, slot) {
  const p=game.players[slot], before=p.hits;
  Object.assign(p,{x:0,z:-6,floor:3,shield:0,light:false,yaw:Math.PI,pitch:0});
  Object.assign(game.ghost,{x:0,z:-6.4,floor:3,active:true,stun:0,delay:0,frozen:false,power:0,victim:null,windup:0});
  for(let i=0;i<45&&p.hits===before;i++)step(game,{[slot]:{...idle,yaw:Math.PI}},.02);
  assert.equal(p.hits,before+1);
  return p;
}

test("authoritative three lives: first two catches respawn, final catch ends solo for bot and human ghosts", () => {
  for(const ghostSlot of [null, 1]){
    const game=newGame(ghostSlot===null?[0]:[0,1],{ghostSlot});
    const p=game.players[0];
    assert.equal(p.lives,RULES.lives);
    assert.equal(p.eliminated,false);
    const startingIds=p.items.map(i=>i.id);
    for(let hit=1;hit<=2;hit++){
      encounter(game,0);
      assert.equal(p.lives,3-hit);
      assert(!p.eliminated);
      assert.equal(p.z,newGame().players[0].z);
      assert(p.shield>0);
      assert.deepEqual(p.items.map(i=>i.id),startingIds);
      assert.equal(game.result,"");
    }
    encounter(game,0);
    assert.equal(p.lives,0);
    assert.equal(p.hits,3);
    assert.equal(p.eliminated,true);
    assert.equal(p.z,-6,"third death does not teleport back to spawn");
    assert.equal(game.ghost.catches,3);
    assert.equal(game.result,"lost");
    assert.equal(game.lossReason,"lives");
    assert(game.seconds>0,"health, not timeout, ends this round");
    assert.equal(game.lastCatch.z,-6);
    const previous=structuredClone(game);
    step(game,{0:{...idle,use:true,skill:true,ward:true,forward:1}},1);
    assert.deepEqual(game,previous,"ending cannot be reversed by additional input");
    assert.equal(newGame().players[0].lives,3);
  }
});

test("eliminated teammate drops unique quest items, cannot act, target, see, or speak; remaining humans play",()=>{
  const game=newGame([0,1,2],{ghostSlot:2}), dead=game.players[0], ally=game.players[1];
  Object.assign(ally,{x:14.2,z:-14,floor:2,light:false});
  encounter(game,0);
  encounter(game,0);
  const key=addItem(game,"key",dead);
  const fuse=addItem(game,"fuse",dead);
  const ids=dead.items.map(i=>i.id);
  encounter(game,0);
  assert.equal(game.result,"");
  assert.equal(dead.eliminated,true);
  assert.equal(ally.lives,3);
  assert.deepEqual(dead.items,[]);
  assert.deepEqual(game.drops.map(d=>d.item.id).sort((a,b)=>a-b),ids.sort((a,b)=>a-b));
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
  assert.equal(lit(dead,game.ghost),false,"doll cannot be frozen by dead player's gaze");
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
  assert.equal(game.ghost.catches,3);
  assert.equal(game.ghost.victim,null);
  assert.equal(game.ghost.frozen,false);
  for(const k of ["use","skill","ward","drop","channel"])assert.equal(input[k],false);
  assert.equal(game.result,"");

  for(let i=0;i<3;i++)encounter(game,1);
  assert.equal(game.result,"lost");
  assert.equal(game.lossReason,"lives");
  assert.equal(ally.eliminated,true);
});

test("disconnecting the final living survivor ends the round without reviving a dead teammate",()=>{
  const game=newGame([0,1]);
  Object.assign(game.players[1],{x:14.2,z:-14,floor:2});
  for(let i=0;i<3;i++)encounter(game,0);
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
