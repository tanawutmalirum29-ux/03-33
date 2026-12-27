import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, stateFor } from "../src/game.js";
import { BOT_PROFILES } from "../src/human-bot.js";
import { addItem, dropItem, wardCount } from "../src/inventory.js";
import { stairs, sideOf, point, height, onStair } from "../src/stairs.js";

const make=(seed,slots,options)=>{
  const original=Math.random;
  Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  try{return newGame(slots,options);}finally{Math.random=original;}
};
const play=(g)=>{
  let n=0;const stages=new Set([g.stage]);
  for(;n<753*20&&!g.result;n++){
    step(g,{},.05);
    stages.add(g.stage);
  }
  assert.equal(g.result,"won",JSON.stringify({stage:g.stage,fuses:g.fuses,seconds:g.seconds,players:g.players}));
  assert.deepEqual([...stages],["search","bells","key","case","radio","evidence","fax","water","pump","exit"]);
  assert.equal(g.installed,2);
  assert(g.fuses.every(f=>f.taken));
  assert(g.found.every(Boolean)&&g.sent.every(Boolean)&&g.water.every(Boolean));
  assert.equal(g.mistakes,0,"bots follow the bell hint in order");
  assert.equal(g.ghost.catches,0);
  return n/20;
};

test("survivor bots have normal lives and complete every real mission step with the room's three difficulties",()=>{
  const times={};
  for(const difficulty of ["easy","normal","hard"]){
    // One bot can handle an idle human ghost. Four bots can split a search.
    times[difficulty]=play(make(5393,[0,1],{ghostSlot:0,botSlots:[1],difficulty,careers:{1:"runner"}}));
    const team=make(83437,[0,1,2,3,4],{ghostSlot:0,botSlots:[1,2,3,4],difficulty,
      careers:{1:"runner",2:"medic",3:"blind",4:"guard"}});
    assert.equal(team.players[1].lives,2);
    assert.equal(team.players[1].bot,true);
    play(team);
  }
  assert(times.easy>times.hard,"shared hard difficulty makes the survivor bot quicker to act");
  assert(BOT_PROFILES.easy.reaction>BOT_PROFILES.normal.reaction&&BOT_PROFILES.normal.reaction>BOT_PROFILES.hard.reaction);
});

test("host ignores spoofed bot-slot input; fuse search uses the public wing rather than the hidden room",()=>{
  const g=make(1987,[0,1],{ghostSlot:0,botSlots:[1],difficulty:"normal"});
  const same=structuredClone(g);
  const different=structuredClone(g);
  // The upper fuse in both worlds is in wing B. Neither is in the closest
  // rooms the bot must search first. The exact room is secret until opened.
  for(const x of [g,same,different]){
    x.fuses[0].room=x===different?311:310;
    x.fuses[1].room=205;
    Object.assign(x.players[1],{x:14.2,z:3.5,floor:3});
  }
  const spoof={yaw:Math.PI,pitch:1,forward:1,right:1,run:true,light:false,use:true,drop:1,skill:true};
  for(let n=0;n<100;n++){
    step(g,{},.02);
    step(same,{1:{...spoof}},.02);
    step(different,{},.02);
    assert.equal(g.players[1].x,same.players[1].x);
    assert.equal(g.players[1].z,same.players[1].z);
    assert.equal(g.players[1].x,different.players[1].x);
    assert.equal(g.players[1].z,different.players[1].z);
  }
  assert(!g.fuses[0].taken&&!different.fuses[0].taken);
  assert.equal(g.players[1].items.length,2);
  const visible=stateFor(g,0).players[1];
  assert.equal(visible.x,undefined,"out-of-sight bot remains redacted for remote ghost");
});

test("a bot reacts to real nearby danger with ward and career skill; cannot act after elimination",()=>{
  const g=make(331,[0,1,2],{ghostSlot:0,botSlots:[1,2],difficulty:"hard",careers:{1:"runner",2:"medic"}});
  const p=g.players[1];
  Object.assign(p,{x:0,z:-8,floor:3,yaw:0});
  Object.assign(g.players[2],{x:14.2,z:-6,floor:2});
  Object.assign(g.ghost,{active:true,x:0,z:-6.8,floor:3,delay:0,stun:0});
  const wards=wardCount(p);
  step(g,{},.05);
  assert.equal(wardCount(p),wards-1);
  assert(g.ghost.stun>0);
  assert(p.power>0,"runner uses its real skill, not a speed override");
  assert.equal(p.lives,2);
  Object.assign(p,{eliminated:true,hits:2,lives:0,items:[],power:0,light:false});
  const {heartbeat,heartbeatPhase,heartbeatProximity,...before}=structuredClone(p);
  assert(Number.isFinite(heartbeat),"nearby hunter previously produced a visual/audio cue");
  for(let n=0;n<20;n++)step(g,{1:{yaw:1,forward:1,right:1,use:true,skill:true}},.05);
  assert.equal(p.heartbeat,undefined);assert.equal(p.heartbeatPhase,undefined);assert.equal(p.heartbeatProximity,undefined);
  assert.deepEqual(p,before,"dead bot cannot act; only ephemeral heartbeat is cleared");
});

test("a bot can recover an actual quest drop on the stairs and install its fuse",()=>{
  const g=make(1279,[0,1,2],{ghostSlot:2,botSlots:[1],difficulty:"normal",careers:{1:"runner"}});
  const carrier=g.players[0];
  Object.assign(carrier,point(stairs[0],sideOf(2),1.75),{floor:2,yaw:Math.PI});
  const fuse=addItem(g,"fuse",carrier);
  g.fuses[1].taken=true;
  assert(dropItem(g,carrier,fuse.id));
  assert.equal(g.drops[0].floor,2);
  let takenByBot=false;
  for(let n=0;n<20*150&&!g.result&&!g.installed;n++){
    step(g,{},.05);
    if(g.players[1].items.some(item=>item.id===fuse.id))takenByBot=true;
  }
  assert(takenByBot,"the bot picked up the dropped item's original ID");
  assert(g.installed>=1,"the bot walked the fuse back to the real panel");
});

test("an easy bot just outside the stair region keeps moving onto either flight in both directions",()=>{
  for (const stair of stairs) for (const floor of [2,3]) {
    const g=make(9,[0,1],{ghostSlot:0,botSlots:[1],difficulty:"easy"});
    const p=g.players[1];
    // A 25 ms step used to alternate between two points outside the flight.
    Object.assign(g,{installed:2,stage:floor===3?"water":"bells",
      water:stair.id==="main"?[false,true]:[true,false]});
    if(floor===2)g.order[0]=stair.id==="main"?301:312;
    Object.assign(p,point(stair,sideOf(floor),-.773),{floor});
    for(let n=0;n<40*8 && p.floor===floor;n++){
      const old={...p};
      step(g,{},.025);
      assert(Math.hypot(p.x-old.x,p.z-old.z)<.15,"no teleport");
      assert(Math.abs(height(p)-height(old))<.08,"continuous height");
    }
    assert.equal(p.floor,5-floor,stair.id+" stair should lead to the other floor");
    assert.equal(onStair(p)?.id,stair.id);
  }
});

test("before power is restored a survivor bot cannot use the locked fire stair",()=>{
  const g=make(9,[0,1],{ghostSlot:0,botSlots:[1],difficulty:"easy"});
  const p=g.players[1],fire=stairs.find(s=>s.id==="fire");
  // Keep only the upstairs fuse outstanding with a bot on floor two.
  for(const fuse of g.fuses)fuse.taken=Math.floor(fuse.room/100)===2;
  Object.assign(p,point(fire,sideOf(2),-.773),{floor:2});
  for(let n=0;n<40*20;n++){
    step(g,{},.025);
    assert.notEqual(onStair(p)?.id,"fire");
  }
});

test("a guard bot uses its actual limited dash before spending a talisman",()=>{
  const g=make(193,[0,1],{ghostSlot:0,botSlots:[1],difficulty:"hard",careers:{1:"guard"}});
  const p=g.players[1];
  Object.assign(p,{x:0,z:-6,floor:3,yaw:0});
  Object.assign(g.ghost,{active:true,x:0,z:-9.8,floor:3,delay:0,stun:0,type:"doll"});
  const wards=wardCount(p);
  step(g,{},.025);assert(p.guardDash);assert.equal(g.ghost.stun,0);
  for(let i=0;i<24&&!g.ghost.stun;i++)step(g,{},.025);
  assert(g.ghost.stun>0.83&&g.ghost.stun<=0.88+1e-9);assert.equal(p.guardDaze,.2);
  assert(p.recharge>27);assert.equal(p.guardUses,1);
  assert.equal(wardCount(p),wards);
  assert(!g.ghost.frozen);
});

test("without a current objective the bot holds an independent point instead of following the human",()=>{
 const create=()=>{const g=make(326,[0,1,2],{ghostSlot:2,botSlots:[1],difficulty:"normal"});
 g.stage="radio";g.notes.fill(true);g.ghost.active=false;
 Object.assign(g.players[0],{x:0,z:-8,floor:3});Object.assign(g.players[1],{x:0,z:-7.5,floor:3});
 addItem(g,"tape",g.players[0]);return g;};
 const a=create(),b=create();
 step(a,{},.05);step(b,{},.05);
 assert.equal(a.players[1].botTask.kind,"stay");
 Object.assign(a.players[0],{x:14.2,z:-2,floor:2});
 for(let i=0;i<180;i++){step(a,{},.05);step(b,{},.05);}
 assert.equal(a.players[1].botTask.kind,"stay");
 assert.deepEqual([a.players[1].x,a.players[1].z,a.players[1].floor],[b.players[1].x,b.players[1].z,b.players[1].floor]);
});

test("at most one autonomous bot escorts a bot doing real work; none escort an idle human",()=>{
 const g=make(22,[0,1,2,3,4],{ghostSlot:4,botSlots:[1,2,3],difficulty:"normal"});
 g.stage="radio";g.notes.fill(true);g.ghost.active=false;
 addItem(g,"tape",g.players[1]);Object.assign(g.players[0],{x:0,z:-8,floor:3});
 step(g,{},.05);
 const bots=[g.players[1],g.players[2],g.players[3]];
 assert.equal(bots[0].botTask.kind,"radio");
 assert.equal(bots.filter(p=>p.botTask?.kind==="escort").length,1);
 assert.equal(bots.filter(p=>p.botTask?.kind==="stay").length,1);
});
