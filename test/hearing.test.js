import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {actionNoise,ageNoise,emitNoise,ghostCanSee,heardDirections,noiseLevel,soundIndicators,directionFor} from "../src/hearing.js";
import {clear,distance} from "../src/floor.js";
import {pursue} from "../src/hunt.js";
import {gameSoundCues,audioSnapshot} from "../src/audio.js";

const idle={yaw:0,pitch:0,light:false,forward:0,right:0,run:false};
const tick=.025;
function world(ghostSlot=null){const g=newGame(ghostSlot===null?[0]:[0,1,2],{ghostSlot});Object.assign(g.ghost,{active:true,x:0,z:-4,floor:3,roamSeed:77});Object.assign(g.players[0],{x:0,z:-8,floor:3,light:false});return g;}
test("same three metre sight for human and bot ghosts, no seeing through walls/floors",()=>{
  for(const slot of [null,1]){const g=world(slot),p=g.players[0],ghost=g.ghost;
    assert(!ghostCanSee(ghost,p,g));p.z=-6.9;assert(ghostCanSee(ghost,p,g));
    p.x=2.7;p.z=-4;assert(!ghostCanSee(ghost,p,g));p.x=0;p.floor=2;assert(!ghostCanSee(ghost,p,g));
  }
});
test("walking/running, real actions and voices create only short-lived impact clues, not a live location",()=>{
  const g=world(),p=g.players[0],g0=g.ghost;
  assert(!ghostCanSee(g0,p,g));assert(noiseLevel(g,p,"run")>noiseLevel(g,p,"walk"));
  step(g,{0:{...idle,run:true,forward:1}},tick);
  assert(g0.trail);const old={...g0.trail};p.x=14.2;p.z=-16;
  step(g,{},tick);assert.equal(g0.trail.x,old.x);assert.equal(g0.trail.z,old.z);
  assert.equal(noiseLevel(g,{...p,floor:2},"bell"),0);
  assert.equal(actionNoise("toggle"),"storage");assert.equal(actionNoise("hide"),undefined);
  assert(!emitNoise(g,{...p,hidden:1},"storage"));
  ageNoise(g0,10);assert.equal(g0.noises.length,0);assert.equal(g0.heard,null);
});
test("runner quiet skill masks walking, but sprint makes sound; failed interactions emit no cues",()=>{
  const g=world(),p=g.players[0];p.job="runner";p.power=4;
  step(g,{0:{...idle,forward:1}},tick);
  assert(!g.ghost.noises.some(n=>["walk","run"].includes(n.kind)));
  step(g,{0:{...idle,run:true,forward:1}},tick);
  assert(g.ghost.noises.some(n=>n.kind==="run"));
  const count=g.ghost.noises.length;
  step(g,{0:{...idle,use:"stale"}},tick);assert.equal(g.ghost.noises.length,count);
});
test("actual storage interaction produces a cue; opening a completely distant drawer does not",()=>{
  const g=world(),p=g.players[0];
  Object.assign(p,{x:4.6,z:-2,pitch:-.6});Object.assign(g.ghost,{x:0,z:-2});
  step(g,{0:{...idle,use:true,pitch:-.6}},tick);
  assert(g.ghost.noises.some(e=>e.kind==="storage"));
  g.ghost.noises=[];g.ghost.heard=null;g.ghost.x=14.2;g.ghost.z=-16;
  step(g,{0:{...idle,use:true,pitch:-.6}},tick);assert.equal(g.ghost.noises.length,0);
});
test("quiet roaming is independent of survivor floor and position, changes routes and uses only walkable geometry",()=>{
  const a=world(),b=structuredClone(a);
  Object.assign(a.players[0],{x:14.2,z:-19,floor:2});Object.assign(b.players[0],{x:0,z:0,floor:3});
  const seen=new Set();for(let i=0;i<1800;i++){
    pursue(a,[],tick);pursue(b,[],tick);
    assert.deepEqual([a.ghost.x,a.ghost.z,a.ghost.floor],[b.ghost.x,b.ghost.z,b.ghost.floor]);
    assert(clear(a.ghost.x,a.ghost.z,a.ghost.floor,false,false));
    if(a.ghost.roam)seen.add(a.ghost.roam.x+":"+a.ghost.roam.z);
  }
  assert(seen.size>=2);
});
test("remote ghost gets no exact location for distant people or acoustic cues, and no fake location from hiding",()=>{
  const g=world(1);g.players[0].name="secret";g.players[2].hidden=301;
  assert(emitNoise(g,g.players[0],"run",{slot:"0"}));
  const snapshot=stateFor(g,1);assert.deepEqual(snapshot.players[0],{obscured:true});assert.deepEqual(snapshot.players[2],{hidden:true});
  const cue=snapshot.ghost.noises[0];assert(!("x" in cue)&&!("z" in cue)&&!("slot" in cue));
  assert.equal(typeof cue.bearing,"number");
  assert.deepEqual(heardDirections(snapshot.ghost),heardDirections(g.ghost));
  assert.equal(directionFor(0,0).label,"หน้า");assert.equal(directionFor(-Math.PI/2,0).label,"ขวา");
  assert.equal(directionFor(Math.PI/2,0).label,"ซ้าย");assert.equal(directionFor(Math.PI,0).label,"หลัง");
  assert.equal(soundIndicators(snapshot.ghost,0)[0].label,"หน้า");
  assert.equal(soundIndicators(snapshot.ghost,Math.PI)[0].label,"หลัง");
  assert.deepEqual(stateFor(g,0).players,g.players);
  assert.equal(stateFor(g,1).team,null);
  assert(stateFor(g,0).team);
  g.players[0].z=-5;assert.equal(stateFor(g,1).players[0].z,-5);
});
test("ghost receives no omniscient global action sounds; same-role skill and ward feedback remain",()=>{
  const game=world(1),ghost=game.ghost,prev=audioSnapshot(game,ghost,{ghost:true});
  game.storageMoves++;game.fuses[0].taken=true;game.installed=1;game.sent[0]=true;
  assert.deepEqual(gameSoundCues(prev,audioSnapshot(game,ghost,{ghost:true})),[]);
  ghost.stun=5;assert.deepEqual(gameSoundCues(prev,audioSnapshot(game,ghost,{ghost:true})),["ward"]);
});
