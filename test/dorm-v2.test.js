import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, stateFor, removePlayer } from "../src/game.js";
import { actionAt, interact, ending } from "../src/story.js";
import { sequence } from "../src/cinema.js";
import { distance, sight } from "../src/floor.js";
import { height } from "../src/stairs.js";
import { plans, sites, rooms, flights, drawers, hides, cameras, curtains, stairFoot, poweredAt, storey } from "../src/dorm-plan.js";
import { dormClear, dormRoute } from "../src/dorm-path.js";
import { available, objectives, pinCode, pages, target, record } from "../src/dorm-quests.js";
import { solveDormView } from "../src/dorm-ai.js";
import { noiseLevel } from "../src/hearing.js";

function world(slots=[0], extra={}) {
  const game=newGame(slots,{dormV2:true,spawnRandom:()=>.38,...extra});
  game.ghost.wakeRemaining=5000;
  return game;
}
const walk=(g,slot=0,input={},dt=.025)=>step(g,{[slot]:{
  forward:0,right:0,yaw:g.players[slot]?.yaw||0,pitch:0,...input
}},dt);
const moveTo=(p,q)=>Object.assign(p,q.stand,{yaw:Math.atan2(q.dx,q.dz)});
function start(g,id,slot=0){
  const p=g.players[slot],site=target(g,id);
  moveTo(p,site);
  assert.equal(actionAt(g,p)?.idTask,id);
  walk(g,slot,{use:true});
  assert.equal(p.work?.id,id);
}
function send(g,button,slot=0){
  const {session,step}=g.players[slot].work;
  walk(g,slot,{work:{button,step,session}});
}
function solve(g,id,zone){
  start(g,id);
  const p=g.players[0],visible={};
  for(let i=0;i<4800&&p.work;i++){
    // The test client sees only the public projected view; it cannot inspect
    // the board or upcoming pulses. Circuit tests explicitly choose any zone.
    visible.work=stateFor(g,0).players[0].work;
    const v=visible.work;
    const packet=v.type==="circuit"&&!v.turns&&!v.busy&&zone!=null
      ? {session:v.session,step:v.step,button:zone}
      : solveDormView(g,visible,.025);
    walk(g,0,packet?{work:packet}:{});
  }
  assert.equal(p.work,undefined,id);
  assert.ok(g.dorm.done.includes(zone==null?id:"zone"+zone),id);
}

test("V2 shares one four-level footprint and a reachable approach for every station",()=>{
  assert.equal(newGame().seconds,753);
  assert.equal(newGame([0],{investigation:true}).dorm,undefined);
  const g=world(),p=g.players[0];
  assert.equal(g.seconds,1113);
  assert.equal(rooms.size,46);
  assert.equal(new Set([...rooms.values()].map(r=>r.layout).filter(Number.isInteger)).size,6);
  assert.equal(Object.values(plans).flatMap(f=>f.doors).length,24);
  assert.equal(drawers.length,84);
  assert.equal(hides.length,43);
  assert.equal(cameras.length,12);
  assert.equal(dormRoute(g,p,sites[312].stand).length,0);
  const lock=plans[3].doors.find(d=>d.number===312);
  assert.equal(dormClear(g,lock.x,lock.z,3),false);
  g.dorm.done.push("unlock","fireKey");
  for(const q of Object.values(sites)){
    const {x,z,floor}=q.stand;
    assert.ok(dormClear(g,x,z,floor),String(q.id));
    assert.ok(dormRoute(g,p,q.stand).length,String(q.id));
    assert.ok(sight(q.stand,q,g),String(q.id));
  }
  assert.equal(dormClear(g,-13.9,4,3),true);
  assert.equal(dormClear(g,-13.9,4,2),false);
  assert.equal(dormClear(g,0,0,2),false);
  assert.equal(dormClear(g,0,0,1),true);
  assert.equal(dormClear(g,31,19,1),false);
});
test("all nine flights work both ways, with continuous eye height and a real C lock",()=>{
  const g=world(),p=g.players[0];
  assert.equal(dormClear(g,25,11,1),false);
  solve(g,"fireKey");
  for(const s of flights)for(const f of [1,2,3])for(const up of [true,false]){
    Object.assign(p,stairFoot(s,up?f:f+1,up));
    const y=height(p);
    for(let j=0;j<110;j++){
      const before=height(p);
      walk(g,0,{yaw:up?0:Math.PI,forward:1});
      assert.ok(Math.abs(height(p)-before)<.06);
    }
    assert.equal(p.floor,up?f+1:f,s.id);
    assert.ok(Math.abs(height(p)-y-(up?storey:-storey))<.001);
  }
});
test("floors, doors and stair rails separate sight and attenuate sound",()=>{
  const g=world(),p=g.players[0],h=g.ghost;
  Object.assign(p,{x:-11.5,z:-1.5,floor:3});
  Object.assign(h,{x:-9,z:-1.5,floor:3});
  const open=noiseLevel(g,p,"run");
  assert.ok(open>0&&sight(p,h,g));
  g.roomDoor.closed=true;
  assert.ok(!sight(p,h,g)&&noiseLevel(g,p,"run")<open);
  h.floor=2;
  assert.equal(distance(p,h),Infinity);
  assert.equal(noiseLevel(g,p,"bell"),0);
  Object.assign(p,{x:20,z:-9.45,floor:2});
  Object.assign(h,{x:18.5,z:-9.45});
  assert.equal(sight(h,p,g),false);
});
test("a closed 312 cannot be opened or powered past the evidence chain",()=>{
  const g=world(),p=g.players[0];
  for(const id of ["roll","photo","safe","unlock","tape","report","front","rear","fire"]){
    assert.equal(available(g,id),false);
    moveTo(p,target(g,id));
    interact(g,p);
    assert.equal(p.work,undefined);
  }
  assert.equal(g.result,"");
  solve(g,"extra");solve(g,"breaker",5);solve(g,"breaker",1);
  assert.equal(g.dorm.spares,0);
  assert.ok(!available(g,"roll")&&objectives(g).includes("tools"));
  assert.ok(poweredAt(g,sites[201])&&!poweredAt(g,sites[207])&&!poweredAt(g,sites[301]));
  solve(g,"spare");solve(g,"breaker",3);solve(g,"breaker",0);
  solve(g,"tools");solve(g,"breaker",2);solve(g,"breaker",4);
  assert.equal(g.dorm.power,63);
  assert.equal(available(g,"breaker"),false);
  assert.equal(available(g,"unlock"),false);
});
test("host checks input revision, ownership, range and interruptions, and passes progress to an ally",()=>{
  const g=world([0,1,2],{ghostSlot:2}),p=g.players[0],ally=g.players[1];
  start(g,"tools");
  moveTo(ally,sites["ห้องช่าง"]);
  assert.equal(actionAt(g,ally).kind,"locked");
  assert.deepEqual(stateFor(g,1).players[0].work,{id:"tools"});
  Object.assign(g.ghost,{x:-14,z:-6,floor:1});
  const redacted=stateFor(g,2);
  assert.equal(redacted.players[0].work,undefined);
  assert.equal(redacted.dorm.supplies,undefined);
  const {readout,buttons,session}=p.work;
  const button=buttons.findIndex(s=>readout.endsWith(s));
  const packet={work:{step:0,session,button}};
  walk(g,1,packet);
  walk(g,0,{work:{step:0,session,button:999,done:true}});
  assert.equal(p.work.step,0);
  walk(g,0,packet);walk(g,0,packet,.5);
  assert.equal(p.work.count,1);
  walk(g,0,{forward:1});
  assert.equal(p.work,undefined);
  start(g,"tools",1);
  assert.notEqual(ally.work.session,session);
  assert.equal(ally.work.count,1);
  send(g,-1,1);
  start(g,"tools",0);
  removePlayer(g,0);
  start(g,"tools",1);
  assert.equal(ally.work.count,1);
  ally.x=0;walk(g,1);
  assert.equal(ally.work,undefined);
  assert.equal(g.dorm.spares,0);
});
test("a real attack interrupts work, then a teammate can resume",()=>{
  const g=world([0,1,2],{ghostSlot:2}),p=g.players[0];
  start(g,"tools");
  Object.assign(g.ghost,{active:true,wakeRemaining:0,x:p.x+1,z:p.z,floor:1});
  for(let i=0;i<24;i++)walk(g,2,{attack:i===0,yaw:Math.PI/2});
  assert.equal(p.hits,1);
  assert.equal(p.work,undefined);
  start(g,"tools",1);
});
test("wrong matches emit noise and cannot be brute tapped through the cooldown",()=>{
  const g=world([0,1],{ghostSlot:1}),p=g.players[0];
  start(g,"tools");
  Object.assign(g.ghost,{active:true,wakeRemaining:0,floor:1,x:-12,z:-6});
  const right=p.work.buttons.findIndex(s=>p.work.readout.endsWith(s));
  send(g,(right+1)%4);send(g,right);
  assert.ok(p.work.busy);
  assert.equal(g.ghost.heard.kind,"questFail");
  assert.equal(g.mistakes,1);
  assert.equal(p.work.count,0);
  walk(g,0,{},.72);send(g,right);
  assert.equal(p.work.count,1);
});
for(const exit of ["front","rear","fire"])test("solve the case from public inputs and escape via "+exit,()=>{
  const g=world(),p=g.players[0];
  solve(g,exit+"Key");
  solve(g,"tools");solve(g,"breaker",0);
  assert.ok(available(g,"roll")&&available(g,"footage"));
  solve(g,"footage");
  assert.ok(!available(g,"bell1"));
  moveTo(p,sites.CCTV);
  walk(g,0,{use:true});walk(g,0,{channel:-1});
  assert.equal(p.camera,11);
  walk(g,0,{use:true});assert.equal(p.camera,null);
  solve(g,"roll");solve(g,"photo");
  solve(g,"breaker",4);solve(g,"spare");solve(g,"breaker",2);
  for(const id of ["bell1","bell2","bell3"])solve(g,id);
  assert.ok(record(g,"bell3").includes(pinCode(g)));
  assert.equal(g.rung,3);solve(g,"safe");solve(g,"unlock");
  const lock=plans[3].doors.find(d=>d.number===312);
  assert.ok(dormClear(g,lock.x,lock.z,3));
  solve(g,"tape");assert.equal(available(g,exit),false);
  if(exit==="fire")for(const [room] of pages){
    moveTo(p,sites[room]);assert.equal(actionAt(g,p).kind,"note");walk(g,0,{use:true});
  }
  solve(g,"roofRelay");solve(g,"report");assert.ok(objectives(g).includes(exit));
  // Final opening is real host work rather than another minigame or a clock gate.
  moveTo(p,target(g,exit));assert.equal(actionAt(g,p)?.kind,"dormOpen");walk(g,0,{use:true});
  for(let seconds=0;seconds<50-1e-8;seconds+=.1)walk(g,0,{},.1);
  assert.equal(g.exitOpenings[exit].elapsed,50);assert.equal(g.result,"");
  assert.equal(g.team.time<557,true);assert.equal(actionAt(g,p)?.kind,"dormEscape");walk(g,0,{use:true});
  assert.equal(g.result,"won");
  assert.equal(g.dorm.exit,exit);
  assert.ok(g.seconds>0&&g.seconds<1113);
  assert.equal(ending(g)[0],exit==="fire"?"แม่กลับมาแล้ว":"สองชื่อที่หายไป");
  assert.ok(sequence(g).some(shot=>shot.floor===2));
});
test("autonomous teammates travel without a scripted grant and open real exits",()=>{
  const g=world([0,1],{botSlots:[0,1]});
  for(let i=0;i<44500&&!g.result;i++)step(g,{},.025);
  assert.equal(g.result,"won",JSON.stringify(g.dorm.done));
  assert.ok(g.dorm.done.includes("tape")&&g.dorm.done.includes("report"));
});
test("each AI hunter can wake, patrol this footprint and pursue an audible target",()=>{
  for(const ghostType of ["warden","doll","blackout"]){
    const g=newGame([0],{dormV2:true,ghostType});
    g.ghost.roamSeed=42;
    const {x,z}=g.ghost;
    for(let i=0;i<360;i++)step(g,{},.025);
    assert.ok(g.ghost.active);
    assert.ok(Math.hypot(g.ghost.x-x,g.ghost.z-z)>.5);
    assert.ok(dormClear(g,g.ghost.x,g.ghost.z,g.ghost.floor));
  }
});

test("closing the curtain blocks both views but not movement or reopening",()=>{
  const game=world(),p=game.players[0],h=game.ghost;
  const c=curtains.find(c=>c.id===202);
  Object.assign(p,{x:c.x+.7,z:c.z,floor:2,yaw:Math.PI/2});
  Object.assign(h,{x:c.x-.8,z:c.z,floor:2});
  assert.ok(sight(p,h,game));
  assert.equal(interact(game,p)?.kind,"curtain");
  assert.deepEqual(game.dorm.curtains,[202]);
  assert.ok(!sight(p,h,game)&&!sight(h,p,game));
  assert.ok(dormClear(game,c.x,c.z,2));
  assert.equal(interact(game,p)?.kind,"curtain");
  assert.ok(sight(p,h,game));
});

test("the trolley stops for a person, then makes an audible impact at its destination",()=>{
  const g=world([0,1]),p=g.players[0],ally=g.players[1];
  Object.assign(p,{x:-18.8,z:0,floor:1,yaw:Math.PI/2});
  Object.assign(ally,{x:-20,z:1.9,floor:1});
  assert.equal(actionAt(g,p).kind,"locked");
  ally.x=-18;
  assert.equal(interact(g,p)?.kind,"cart");
  walk(g);
  assert.ok(g.dorm.cartZ>0&&g.dorm.cartZ<1);
  ally.x=-20;
  for(let i=0;i<40;i++)walk(g);
  assert.ok(g.dorm.cartZ<ally.z-.64&&dormClear(g,ally.x,ally.z,1));
  ally.x=-18;
  for(let i=0;i<40;i++)walk(g);
  assert.equal(g.dorm.cartZ,3);
  assert.equal(g.dorm.sound.kind,"device");
  assert.equal(g.dorm.sound.z,3);
  assert.equal(dormClear(g,-20,3,1),false);
  assert.ok(dormClear(g,-20,0,1));
});

test("crouch avoids the broken glass and normal footsteps have an audible location",()=>{
  const game=world(),p=game.players[0];
  Object.assign(p,{floor:1,x:8,z:-1.72});
  walk(game,0,{forward:1,crouch:true});
  assert.equal(game.dorm.sound,undefined);
  p.noiseWait=0;
  walk(game,0,{forward:1});
  assert.equal(game.dorm.sound.kind,"bottle");
  assert.equal(game.dorm.sound.floor,1);
});

test("an expired timer after transmission preserves the nurse's acknowledgement",()=>{
  const g=world();
  g.dorm.done.push("tape","report");
  g.seconds=.01;
  walk(g);
  assert.equal(g.result,"lost");
  assert.ok(JSON.stringify(sequence(g)).includes("ได้รับเทปแล้ว"));
});
