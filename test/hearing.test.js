import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,RULES} from "../src/game.js";
import {actionNoise,ageNoise,emitNoise,ghostCanSee,hunterVisible,heardDirections,noiseLevel,soundIndicators,directionFor} from "../src/hearing.js";
import {clear,distance} from "../src/floor.js";
import {pursue} from "../src/hunt.js";
import {botSpeed,botChaseSpeed,patrolInterval} from "../src/hunt-tuning.js";
import {gameSoundCues,audioSnapshot} from "../src/audio.js";

const idle={yaw:0,pitch:0,light:false,forward:0,right:0,run:false};
const tick=.025;
function world(ghostSlot=null){const g=newGame(ghostSlot===null?[0]:[0,1,2],{ghostSlot});Object.assign(g.ghost,{active:true,x:0,z:-4,floor:3,roamSeed:77});Object.assign(g.players[0],{x:0,z:-9.5,floor:3,light:false});return g;}
test("same 5.4 metre gameplay sensing for human and bot ghosts, no seeing through walls/floors",()=>{
  for(const slot of [null,1]){const g=world(slot),p=g.players[0],ghost=g.ghost;
    assert(!ghostCanSee(ghost,p,g));p.z=-9.39;assert(ghostCanSee(ghost,p,g));p.z=-9.41;assert(!ghostCanSee(ghost,p,g));
    p.x=2.7;p.z=-4;assert(!ghostCanSee(ghost,p,g));p.x=0;p.floor=2;assert(!ghostCanSee(ghost,p,g));
  }
});
test("dashes, real actions and voices create only short-lived impact clues, not a live location",()=>{
  const g=world(),p=g.players[0],g0=g.ghost;
  assert(!ghostCanSee(g0,p,g));assert(noiseLevel(g,p,"run")>noiseLevel(g,p,"walk"));
  p.job="guard";step(g,{0:{...idle,skill:true}},tick);
  assert(g0.trail);const old={...g0.trail};p.x=14.2;p.z=-16;
  step(g,{},tick);assert.equal(g0.trail.x,old.x);assert.equal(g0.trail.z,old.z);
  assert.equal(noiseLevel(g,{...p,floor:2},"bell"),0);
  assert.equal(actionNoise("toggle"),"storage");assert.equal(actionNoise("hide"),undefined);
  assert(!emitNoise(g,{...p,hidden:1},"storage"));
  ageNoise(g0,10);assert.equal(g0.noises.length,0);assert.equal(g0.heard,null);
});
test("runner quiet skill masks walking even with legacy run input; failed interactions emit no cues",()=>{
  const g=world(),p=g.players[0];p.job="runner";p.power=4;
  step(g,{0:{...idle,forward:1}},tick);
  assert(!g.ghost.noises.some(n=>["walk","run"].includes(n.kind)));
  step(g,{0:{...idle,run:true,forward:1}},tick);
  assert(!g.ghost.noises.some(n=>["walk","run"].includes(n.kind)));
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
test("remote ghost sees unobstructed distant people, never acoustic or hidden locations",()=>{
  const g=world(1);g.players[0].name="secret";g.players[2].hidden=301;
  assert(emitNoise(g,g.players[0],"run",{slot:"0"}));
  assert.equal(stateFor(g,1).players[0].z,-9.5);
  g.players[0].x=2.7;g.players[0].z=-4;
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
  g.players[0].x=0;g.players[0].z=-5;assert.equal(stateFor(g,1).players[0].z,-5);
});
test("ghost receives no omniscient global action sounds; same-role skill and ward feedback remain",()=>{
  const game=world(1),ghost=game.ghost,prev=audioSnapshot(game,ghost,{ghost:true});
  game.storageMoves++;game.fuses[0].taken=true;game.installed=1;game.sent[0]=true;
  assert.deepEqual(gameSoundCues(prev,audioSnapshot(game,ghost,{ghost:true})),[]);
  ghost.stun=5;assert.deepEqual(gameSoundCues(prev,audioSnapshot(game,ghost,{ghost:true})),["ward"]);
});

test("a distant audible bell in a team room is remembered long enough to reach the actual impact, not a live hidden position",()=>{
 const game=newGame([0,1],{difficulty:"normal",investigation:true}),h=game.ghost,p=game.players[0];
 Object.assign(h,{active:true,x:0,z:-4,floor:3,roamClock:26});
 Object.assign(p,{x:0,z:-20,floor:3});
 assert(emitNoise(game,p,"bell",{slot:"0"}));
 assert(h.trail.ttl>4&&h.trail.ttl<=14);assert.equal(h.roamClock,0);
 assert.equal(h.noises[0].ttl,4);assert.equal(heardDirections(h)[0].duration,4);
 const impact={x:h.trail.x,z:h.trail.z,floor:h.trail.floor};
 p.x=14.2;p.z=-4;p.hidden=307;
 let reached=false;
 for(let i=0;i<600&&h.trail;i++){
  ageNoise(h,tick);pursue(game,[],tick);
  if(h.trail){assert.equal(h.trail.x,impact.x);assert.equal(h.trail.z,impact.z);}
  if(distance(h,impact)<.1)reached=true;
 }
 assert(reached,"the ghost must investigate the actual bell impact before losing the clue");
 assert(!h.trail);ageNoise(h,4);assert.equal(h.noises.length,0);
});
test("quiet team patrol stays on its floor after a sound, still changes floor without knowing survivors",()=>{
 const a=newGame([0,1],{difficulty:"normal",investigation:true}),b=structuredClone(a);
 for(const g of [a,b])Object.assign(g.ghost,{active:true,x:0,z:-4,floor:3,roamClock:0,roamSeed:77});
 Object.assign(a.players[0],{floor:2,x:14.2,z:-19});Object.assign(b.players[0],{floor:3,x:0,z:0});
 assert.equal(patrolInterval(a),27);
 for(let i=0;i<800;i++){
  pursue(a,[],tick);pursue(b,[],tick);
  assert.deepEqual([a.ghost.x,a.ghost.z,a.ghost.floor],[b.ghost.x,b.ghost.z,b.ghost.floor]);
  assert(!a.ghost.routeTo);assert.equal(a.ghost.floor,3);
 }
 let changed=false;
 for(let i=0;i<2400;i++){pursue(a,[],tick);if(a.ghost.floor===2){changed=true;break;}}
 assert(changed,"quiet roaming must still visit both floors");
});
test("solo and team ghost bots walk at the same speed on real clues across all difficulties",()=>{
 const speeds=[];
 for(const difficulty of ["easy","normal","hard"]){
  const g=newGame([0,1],{difficulty,investigation:true});
  const base=botSpeed(g);assert.equal(botChaseSpeed(g),base);
  g.ghost.trail={x:0,z:-9,floor:3,ttl:4};
  assert.equal(botChaseSpeed(g),base);
  speeds.push(botChaseSpeed(g));
  g.ghost.search={phase:"search"};assert.equal(botChaseSpeed(g),base);
  g.ghost.search=null;g.ghost.slot=1;assert.equal(botChaseSpeed(g),base);
 }
 assert.deepEqual(speeds,Array(3).fill(RULES.ghostSpeed));
 const solo=world();Object.assign(solo.ghost,{roamClock:7});
 solo.players[0].z=-15;
 assert(emitNoise(solo,solo.players[0],"bell",{slot:"0"}));
 assert.equal(solo.ghost.trail.ttl,4);assert(!("budget" in solo.ghost.trail));
 assert.equal(solo.ghost.roamClock,7);assert.equal(botChaseSpeed(solo),botSpeed(solo));
 assert.equal(patrolInterval(solo),8);
});
test("public sound indicators retain their short lifetime and explicit cane memory is not overwritten",()=>{
 const g=newGame([0,1],{difficulty:"hard",investigation:true});
 Object.assign(g.ghost,{active:true,x:0,z:-2,floor:3});
 Object.assign(g.players[0],{x:0,z:-19,floor:3});
 assert(emitNoise(g,g.players[0],"cane",{slot:"0",level:.8,remember:8}));
 assert.equal(g.ghost.trail.ttl,8);assert.equal(g.ghost.noises[0].ttl,4);
 ageNoise(g.ghost,4.1);assert.equal(g.ghost.noises.length,0);
 assert(g.ghost.trail,"private remembered acoustic point can outlast visible indicator");
});
test("a bot approaching an audible point behind locked CCTV stops outside, then can enter after actual power",()=>{
 const g=newGame([0,1],{investigation:true}),h=g.ghost,p=g.players[0];
 Object.assign(h,{active:true,x:14.2,z:-9,floor:2});
 Object.assign(p,{x:17.2,z:-9,floor:2});
 assert(emitNoise(g,p,"run",{slot:"0"}));
 for(let i=0;i<100;i++){pursue(g,[],tick);assert(clear(h.x,h.z,h.floor,false,false,g));assert(h.x<16.1);}
 g.installed=2;Object.assign(h,{x:14.2,z:-9,floor:2,trail:null,roam:null,routeTo:null,destination:null});
 assert(emitNoise(g,p,"run",{slot:"0"}));
 let entered=false;
 for(let i=0;i<150;i++){pursue(g,[],tick);if(h.x>16.6){entered=true;break;}}
 assert(entered);
});

test("ghost roster includes hearts, names and down status but never hidden location, inventory, callout or perk",()=>{
 const g=newGame([0,1,2,3],{ghostSlot:3,names:{0:"คนหนึ่ง",1:"คนสอง"},humanPerks:{0:"quiet"},botSlots:[2]});
 Object.assign(g.players[0],{hidden:301,lives:1});Object.assign(g.players[1],{downed:{remaining:7},lives:2});Object.assign(g.players[2],{eliminated:true,lives:0});
 const snapshot=stateFor(g,3);
 assert.deepEqual(snapshot.players[0],{hidden:true});
 assert.deepEqual(snapshot.roundRoster[0],{name:"คนหนึ่ง",bot:false,lives:1,eliminated:false,downed:false});
 assert.equal(snapshot.roundRoster[1].downed,true);assert.equal(snapshot.roundRoster[2].lives,0);assert(snapshot.roundRoster[2].bot);
 assert.equal(snapshot.roundRoster[1].downRemaining,7);
 for(const [id,r] of Object.entries(snapshot.roundRoster))assert.deepEqual(Object.keys(r).sort(),["bot",...(id==="1"?["downRemaining"]:[]),"downed","eliminated","lives","name"]);
 assert.equal(snapshot.team,null);assert(!("roundRoster" in stateFor(g,0)));
});

test("arrow hue and intensity depend on physical distance to a recorded sound, not loudness or player location; guest receives no coordinates",()=>{
 const game=world(1),g=game.ghost,p=game.players[0];
 Object.assign(g,{x:0,z:-4,floor:3});
 // Same physical offset, different original loudness and types.
 Object.assign(p,{x:0,z:-6,floor:3});
 assert(emitNoise(game,p,"walk",{slot:0,level:.12}));
 assert(emitNoise(game,p,"bell",{slot:0,level:.95}));
 let cues=heardDirections(g);assert.equal(cues.length,2);assert.equal(cues[0].rangeRatio,cues[1].rangeRatio);
 const near=soundIndicators(g,0)[0];assert(near.hue>90);
 const snapshot=stateFor(game,1);assert.deepEqual(heardDirections(snapshot.ghost),cues);
 assert(cues.every(c=>!("x" in c)&&!("z" in c)&&!("slot" in c)&&!("distance" in c)));
 p.z=-22;assert.deepEqual(heardDirections(g),cues,"moving the source after impact must not relocate the cue");
 // Move the listener, not the source; the arrow colour updates from the
 // real distance to the old impact even though level is unchanged.
 g.z=4;const farther=soundIndicators(g,0)[0];assert(farther.hue<30);assert(farther.opacity<near.opacity);
 g.z=7;const red=soundIndicators(g,0)[0];assert.equal(red.hue,0);
 g.z=-6;const green=soundIndicators(g,0)[0];assert.equal(green.hue,120);assert(green.light>red.light);
 ageNoise(g,1);assert(soundIndicators(g,0)[0].opacity<green.opacity);
 ageNoise(g,10);assert.equal(soundIndicators(g,0).length,0);
});

test("controlled ghost hears through a locked shutter but cannot walk through it; real power opens a legal route",()=>{
 const g=newGame([0,1,2],{ghostSlot:2,investigation:true}),h=g.ghost,p=g.players[0];
 Object.assign(h,{active:true,x:14.2,z:-9,floor:2,yaw:Math.PI/2});
 Object.assign(p,{x:17.2,z:-9,floor:2});g.players[1].floor=3;
 assert(emitNoise(g,p,"run",{slot:"0"}));
 const a=soundIndicators(h,-Math.PI/2)[0];assert(a);assert(a.hue>60);
 const move={...idle,yaw:-Math.PI/2,forward:1};
 for(let i=0;i<55;i++){step(g,{2:{...move}},tick);assert(h.x<16.1);assert(clear(h.x,h.z,h.floor,false,false,g));}
 g.installed=2;
 for(let i=0;i<50&&h.x<16.7;i++)step(g,{2:{...move}},tick);
 assert(h.x>16.6,"actual shutter unlock allows walking through the doorway");
});
test("same-sector sound uses strongest real cue, not loudness for hue; separated cues show both directions",()=>{
 const game=world(1),h=game.ghost,p=game.players[0];
 Object.assign(h,{x:0,z:-9,floor:3});
 Object.assign(p,{x:0,z:-10,floor:3});
 assert(emitNoise(game,p,"walk",{slot:0,level:.2}));
 Object.assign(p,{x:0,z:-18,floor:3});
 assert(emitNoise(game,p,"bell",{slot:0,level:.9}));
 let arrows=soundIndicators(h,0);assert.equal(arrows.length,1);
 assert.equal(arrows[0].kind,"bell");assert(arrows[0].hue<40);
 Object.assign(p,{x:-1,z:-9,floor:3});
 assert(emitNoise(game,p,"walk",{slot:0,level:.2}));
 arrows=soundIndicators(h,0);assert.equal(arrows.length,2);
 assert(arrows.some(a=>a.kind==="walk"&&a.hue>100));
 assert(arrows.some(a=>a.kind==="bell"&&a.hue<40));
});

test("visual LOS extends beyond gameplay sensing, preserving privacy",()=>{
  for(const kind of ["warden","doll","blackout"]){const g=world(1),p=g.players[0];g.ghost.type=kind;
    p.z=-18;assert(hunterVisible(g.ghost,p,g));assert(!ghostCanSee(g.ghost,p,g));assert.equal(stateFor(g,1).players[0].z,-18);
    p.hidden=1;assert(!hunterVisible(g.ghost,p,g));p.hidden=0;p.eliminated=true;assert(!hunterVisible(g.ghost,p,g));p.eliminated=false;
    p.x=2.7;p.z=-4;assert(!hunterVisible(g.ghost,p,g));assert.deepEqual(stateFor(g,1).players[0],{obscured:true});
    p.x=0;p.floor=2;assert(!hunterVisible(g.ghost,p,g));
  }
});

test("Dorm V2 hunter sees across the new 32m north return corridor, not through intervening service rooms",()=>{
 const g=newGame([0,1],{ghostSlot:1,dormV2:true}),p=g.players[0];
 Object.assign(g.ghost,{x:-16,z:-12.8,floor:3});Object.assign(p,{x:16,z:-12.8,floor:3});
 assert(clear(g.ghost.x,g.ghost.z,3,true,true,g));assert(clear(p.x,p.z,3,true,true,g));
 assert(hunterVisible(g.ghost,p,g));assert(!ghostCanSee(g.ghost,p,g));assert.equal(stateFor(g,1).players[0].x,16);
 Object.assign(g.ghost,{x:-20,z:-14});Object.assign(p,{x:20,z:-14});
 assert(!hunterVisible(g.ghost,p,g));assert.deepEqual(stateFor(g,1).players[0],{obscured:true});
 g.ghost.z=0;p.z=0;assert(!hunterVisible(g.ghost,p,g));assert.deepEqual(stateFor(g,1).players[0],{obscured:true});
});


test("Dorm V2 clear exterior player hunter visibility has precise 50m boundary",()=>{
 const g=newGame([0,1],{ghostSlot:1,dormV2:true}),p=g.players[0];
 Object.assign(g.ghost,{x:-26,z:-20,floor:1});Object.assign(p,{x:23,z:-20,floor:1});
 assert(hunterVisible(g.ghost,p,g));p.x=24;assert(hunterVisible(g.ghost,p,g));assert.equal(stateFor(g,1).players[0].x,24);
 p.x=24.01;assert(!hunterVisible(g.ghost,p,g));assert.deepEqual(stateFor(g,1).players[0],{obscured:true});
});

test("hospital both hunter slots cap unobstructed exterior LOS at 50m, not through walls or floors",()=>{
 const g=newGame([0,1,2],{map:"hospital",ghostSlot:1,secondGhost:{slot:2,type:"doll"}}),p=g.players[0];
 Object.assign(g.ghost,{x:-45,z:-42,floor:11});Object.assign(g.partner,{x:-45,z:-42,floor:11});
 Object.assign(p,{x:5,z:-42,floor:11});
 for(const slot of [1,2]){
  const h=slot===1?g.ghost:g.partner;
  p.x=5;assert(clear(h.x,h.z,h.floor,true,true,g)&&clear(p.x,p.z,p.floor,true,true,g));assert(hunterVisible(h,p,g));assert(!ghostCanSee(h,p,g));assert.equal(stateFor(g,slot).players[0].x,5);
  p.x=5.01;assert(!hunterVisible(h,p,g));assert.deepEqual(stateFor(g,slot).players[0],{obscured:true});
  p.x=15;assert(!hunterVisible(h,p,g));assert.deepEqual(stateFor(g,slot).players[0],{obscured:true});
  p.x=5;
  p.hidden=2;assert.deepEqual(stateFor(g,slot).players[0],{hidden:true});p.hidden=0;
  p.floor=12;assert.deepEqual(stateFor(g,slot).players[0],{obscured:true});p.floor=11;
  // The former exterior lane is beyond the new boarded Full perimeter.
  p.z=-45;assert(!hunterVisible(h,p,g));assert.deepEqual(stateFor(g,slot).players[0],{obscured:true});p.z=-42;
 }
});

test("all bot difficulties receive the same physical acoustic signal as a human hunter",()=>{
 const game=world(),p=game.players[0],h=game.ghost;
 for(const stage of ["search","hunt","escape"]){
  game.stage=stage;
  for(const z of [-5,-8.9,-9.5,-13,-14.1]){
   p.z=z;
   for(const kind of ["walk","run","device","skill","voice","heartbeat"]){
    h.slot=1;const expected=noiseLevel(game,p,kind);h.slot=null;
    for(const level of ["easy","normal","hard","expert"]){
     h.difficulty=level;assert.equal(noiseLevel(game,p,kind),expected,stage+" "+kind+" "+level);
    }
   }
  }
 }
});
test("gateEcho extends only genuine exit-mechanism sounds by 12%, for a human or bot hunter",()=>{
 for(const slot of [null,1]){
  const g=newGame(slot===null?[0]:[0,1],{ghostSlot:slot,difficulty:"hard",ghostPerk:"silent"}),h=g.ghost,p=g.players[0];
  Object.assign(h,{x:0,z:-4,floor:3,active:true,delay:0,stun:0});
  Object.assign(p,{x:0,z:-16.5,floor:3,hidden:0});
  const kind="exit-dorm-rear:0";
  assert.equal(noiseLevel(g,p,kind),0);
  const ordinary=noiseLevel(g,p,"bell");
  h.minorPerks=["gateEcho"];assert(noiseLevel(g,p,kind)>0);
  assert.equal(noiseLevel(g,p,"bell"),ordinary);
  assert(emitNoise(g,p,kind,{slot:"0"}));assert.equal(h.noises.at(-1).ttl,1.65);
  p.floor=2;assert.equal(noiseLevel(g,p,kind),0);
 }
});
