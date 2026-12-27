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

import {hospitalAudio,hospitalBoardingAudio} from "../src/hospital-sound.js";
import {pad} from "../src/hospital-plan.js";
test("roof preparation cues and persistent landed rotor follow only the new authoritative opening, no stale replay after transit",()=>{
 const g=newGame([0],{map:"hospital"}),p=g.players[0],h=g.hospital;
 Object.assign(p,{floor:ROOF,x:pad.x,z:pad.z});
 const heard=[],state={},play=(kind,cue)=>heard.push([kind,cue]);
 hospitalAudio(g,p,0,0,state,play);
 h.routeProgress[3]=2;hospitalAudio(g,p,0,100,state,play);
 const radio=hospitalPlans[ROOF].rooms.find(r=>r.name==="สถานีวิทยุ").station;
 Object.assign(p,{x:radio.x,z:radio.z});
 h.routeProgress[3]=3;hospitalAudio(g,p,0,200,state,play);
 Object.assign(p,{x:pad.x,z:pad.z});
 g.exitOpenings??={};
 // Old countdown must not synthesize flare/arrival while work is interrupted.
 h.routeReadyAt[3]=h.liftClock+12;
 g.exitOpenings[3]={elapsed:37.5,owner:null,open:false,point:{...pad,floor:ROOF}};
 hospitalAudio(g,p,0,250,state,play);
 assert.equal(heard.filter(e=>["helicopter","flareLaunch"].includes(e[0])).length,0);
 g.exitOpenings[3]={elapsed:50,owner:null,open:true,point:{...pad,floor:ROOF}};
 const frozen=JSON.stringify(g);
 hospitalAudio(g,p,0,300,state,play);
 hospitalAudio(g,p,0,400,state,play);
 assert.equal(JSON.stringify(g),frozen);
 for(const kind of ["landingLight","rescueRadio","helicopter"])assert.equal(heard.filter(e=>e[0]===kind).length,1,kind);
 assert(heard.every(([,n])=>n.gain>0&&n.at.every(Number.isFinite)));
 // Muted update consumes new utility event, it must not replay as a
 // deceptive sound after movement/return from a modal or another floor.
 h.event=3;h.last={kind:"push",x:p.x,z:p.z,floor:ROOF};
 hospitalAudio(g,p,0,500,state,play,{enabled:false});
 hospitalAudio(g,p,0,700,state,play);
 assert.equal(heard.filter(e=>e[0]==="push").length,0);
 g.result="won";hospitalAudio(g,p,0,5000,state,play);
 assert.equal(heard.filter(e=>e[0]==="helicopter").length,1);
});
test("boarding presentation emits phase cues once; no host result/clock writes",()=>{
 const state={},heard=[];
 for(const p of [0,.23,.47,.48,.49,.60,.61,.76,.8,1,1])hospitalBoardingAudio(p,state,(kind,data)=>heard.push({kind,data}));
 assert.deepEqual(heard.map(x=>x.kind),["helicopter","cabinDoor","flightLift","flightAway"]);
 assert(heard.every(x=>x.data.gain>0&&x.data.at.every(Number.isFinite)));
});
