import test from "node:test";
import assert from "node:assert/strict";
import {newGame,stateFor} from "../src/game.js";
import {B,F1,F2,ROOF} from "../src/hospital-plan.js";
import {hospitalAcoustics} from "../src/hospital-sound.js";
import {voiceGain} from "../src/voice.js";
import {hearingChance} from "../src/echo.js";
import {noiseLevel,emitNoise} from "../src/hearing.js";
import {sight} from "../src/floor.js";

test("hospital sounds use host-owned door state and never give another floor a live voice or pursuit cue",()=>{
  const g=newGame([0,1],{map:"hospital",ghostSlot:1});
  const p=g.players[0], hunter=g.ghost;
  Object.assign(p,{x:0,z:38,floor:F1});
  Object.assign(hunter,{x:0,z:42,floor:F1,active:true,delay:0,stun:0});
  assert.ok(sight(p,hunter,g));
  const open=[voiceGain(g,0,1),hearingChance(hunter,p,g),noiseLevel(g,p,"run"),hospitalAcoustics(g,p,0,hunter).gain];
  assert.ok(open.every(n=>n>0));
  g.hospital.closed.front=true;
  assert.equal(sight(p,hunter,g),false);
  const closed=[voiceGain(g,0,1),hearingChance(hunter,p,g),noiseLevel(g,p,"run"),hospitalAcoustics(g,p,0,hunter).gain];
  assert.ok(closed.every((n,i)=>n<open[i]));
  for(const floor of [B,F2,ROOF]){
    hunter.floor=floor;assert.equal(voiceGain(g,0,1),0);
    assert.equal(hearingChance(hunter,p,g),0);
    assert.equal(noiseLevel(g,p,"run"),0);
    assert.equal(emitNoise(g,p,"run"),false);
    const cue=hospitalAcoustics(g,p,0,hunter);
    assert.ok(cue.gain<closed[3]); // slabs attenuate ambience; never leak live position
    assert.ok(cue.at.every(Number.isFinite));
  }
  g.hospital.event=1;g.hospital.last={kind:"door",x:p.x,z:p.z,floor:p.floor};
  assert.equal(stateFor(g,1).hospital.last,undefined);
});

import {ambientPool} from "../src/fear.js";
import {hospitalPlans} from "../src/hospital-plan.js";
test("hospital lit-room fear state uses unique room code and not the same ID on another floor",()=>{
 const game=newGame([0],{map:"hospital"});
 const a=hospitalPlans[F1].rooms[0], b=hospitalPlans[F2].rooms[0];
 const first=ambientPool(game,a.spawn),second=ambientPool(game,b.spawn);
 game.hospital.lights[a.code]=true;
 assert.ok(ambientPool(game,a.spawn)>first);
 assert.equal(ambientPool(game,b.spawn),second);
 game.hospital.lights[a.code]=false;
 assert.equal(ambientPool(game,a.spawn),first);
});
