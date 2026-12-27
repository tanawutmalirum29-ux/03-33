import test from "node:test";
import assert from "node:assert/strict";
import { EXIT_AUDIO_ROUTES, EXIT_HEARING, EXIT_NOISE_INTERVAL, EXIT_FLARE_KIND, EXIT_FLARE_AT, exitNoiseKind, exitSoundRecipe, exitAcoustics, canonicalExitAudioId } from "../src/exit-opening-audio.js";
import { HEARING, noiseLevel, emitNoise, heardDirections } from "../src/hearing.js";

const ids=["dorm:front","dorm:rear","dorm:fire","hospital:0","hospital:1","hospital:2","hospital:3"];
const radii=[22,12,16,8,18,28,25];
test("all seven opening routes have distinct authored 50-second four-stage and finish sound recipes",()=>{
 const stages=[0,12.49,12.5,24.99,25,37.49,37.5,49.99,50],labels=[0,0,1,1,2,2,3,3,"open"];
 const kinds=new Set(),recipes=new Set();
 ids.forEach((id,i)=>{
  assert.equal(EXIT_AUDIO_ROUTES[id].radius,radii[i]);
  stages.forEach((elapsed,j)=>{
   const kind=exitNoiseKind(id,elapsed), recipe=exitSoundRecipe(kind);
   assert(kind.endsWith(":"+labels[j]));assert.equal(HEARING[kind].range,radii[i]);
   assert.equal(EXIT_HEARING[kind],HEARING[kind]);
   assert(recipe.length>=2);assert(recipe.every(n=>n.len>0&&n.level>0&&n.delay+n.len<=EXIT_NOISE_INTERVAL));
   kinds.add(kind);recipes.add(JSON.stringify(recipe));
  });
 });
 assert.equal(kinds.size,35);assert.equal(recipes.size,35);
 assert.equal(EXIT_FLARE_AT,37.5);assert.equal(HEARING[EXIT_FLARE_KIND].range,25);
 assert(!recipes.has(JSON.stringify(exitSoundRecipe(EXIT_FLARE_KIND))));
 assert.equal(exitNoiseKind("unknown",0),null);assert.equal(exitSoundRecipe("walk"),null);
 assert.equal(canonicalExitAudioId({},"front"),"dorm:front");assert.equal(canonicalExitAudioId({hospital:{}},3),"hospital:3");
});

test("stationary opening impact has real wall/distance/floor falloff and hunter sees bearing not coordinates",()=>{
 const listener={x:0,z:-4,floor:3},point={x:0,z:-9.5,floor:3};
 const game={installed:2,players:{0:{...point}},ghost:{...listener,active:true,hearts:4,slot:1,delay:0,stun:0}};
 const kind=exitNoiseKind("dorm:front",0), open=exitAcoustics(game,listener,point,0,"dorm:front");
 assert(open?.gain>0);assert(noiseLevel(game,point,kind)>0);assert(emitNoise(game,point,kind,{slot:"0"}));
 assert.deepEqual(heardDirections(game.ghost).map(q=>q.kind),[kind]);
 const cue=heardDirections(game.ghost)[0];assert(!("x" in cue)&&!("z" in cue)&&!("slot" in cue));
 assert.equal(exitAcoustics(game,listener,{...point,z:-26},0,"dorm:front"),null); // at exact 22m base limit
 assert.equal(exitAcoustics(game,listener,{...point,floor:2},0,"dorm:front"),null);
 assert.equal(noiseLevel(game,{...point,floor:2},kind),0);
 const throughWall={x:2.7,z:-4,floor:3};
 assert(exitAcoustics(game,listener,throughWall,0,"dorm:front").gain<exitAcoustics(game,listener,{x:0,z:-6.7,floor:3},0,"dorm:front").gain);
 const before=JSON.stringify(game);exitAcoustics(game,listener,point,Math.PI,"dorm:front");assert.equal(JSON.stringify(game),before);
});

import { newGame, stateFor } from "../src/game.js";
import { F1, pad } from "../src/hospital-plan.js";
import { beginExitOpening, tickExitOpening, cancelExitOpening } from "../src/exit-opening.js";

test("actual host opening pulses use the route's fixed station, progress stage, and stop after cancellation",()=>{
 const game=newGame([0,1],{map:"hospital",ghostSlot:1});
 const player=game.players[0],hunter=game.ghost,point={x:0,z:38,floor:F1};
 Object.assign(player,point,{hidden:false,downed:false,eliminated:false});
 Object.assign(hunter,{x:0,z:36,floor:F1,active:true,delay:0,stun:0,hearts:4});
 game.hospital.closed.front=false;
 assert(beginExitOpening(game,player,0,point));
 assert.equal(hunter.heard.kind,"exit-hospital-0:0");
 assert.deepEqual([hunter.heard.x,hunter.heard.z,hunter.heard.floor],[point.x,point.z,point.floor]);
 const seq=hunter.noiseSeq;assert(tickExitOpening(game,player,{forward:0,right:0},.25));assert.equal(hunter.noiseSeq,seq);
 for(let i=0;i<50;i++)tickExitOpening(game,player,{forward:0,right:0},.25);
 assert.equal(hunter.heard.kind,"exit-hospital-0:1");
 const snap=stateFor(game,1).ghost.noises.at(-1);
 assert(snap&&!('x' in snap)&&!('slot' in snap));
 assert(cancelExitOpening(game,player));const stop=hunter.noiseSeq;
 assert.equal(tickExitOpening(game,player,{forward:0,right:0},1),false);assert.equal(hunter.noiseSeq,stop);
});

test("host emits the helicopter flare only at the real cumulative threshold, never on takeover",()=>{
 const game=newGame([0,1,2],{map:"hospital",ghostSlot:2});
 const a=game.players[0],b=game.players[1],hunter=game.ghost;
 for(const p of [a,b])Object.assign(p,pad,{hidden:false,downed:false,eliminated:false});
 Object.assign(hunter,{...pad,x:pad.x+2,active:true,delay:0,stun:0,hearts:4});
 assert(beginExitOpening(game,a,3,pad));
 for(let i=0;i<150;i++)tickExitOpening(game,a,{forward:0,right:0},.25);
 const launched=hunter.noises.filter(q=>q.kind===EXIT_FLARE_KIND);assert.equal(launched.length,1);
 const id=launched[0].id;assert(cancelExitOpening(game,a));assert(beginExitOpening(game,b,3,pad));
 for(let i=0;i<4;i++)tickExitOpening(game,b,{forward:0,right:0},.25);
 assert.deepEqual(hunter.noises.filter(q=>q.kind===EXIT_FLARE_KIND).map(q=>q.id),[id]);
});
