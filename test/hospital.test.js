import {walkStair} from "./hospital-stairs-walk-fixture.js";
import test from "node:test";
import {HUMAN_SCALE} from "../src/movement-speeds.js";
import assert from "node:assert/strict";
import { newGame, step, removePlayer, stateFor } from "../src/game.js";
import { actionAt, interact } from "../src/story.js";
import { distance, sight, clear } from "../src/floor.js";
import { B,F1,F2,ROOF,hospitalPlans,levels,lift,outlines } from "../src/hospital-plan.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import { chapters, currentTasks, startTravel, taskTotal, hospitalTravel, liftDoorOpen } from "../src/hospital.js";
import { hospitalWaypoint } from "../src/hospital-bot.js";
import { createRoom,syncMembers,capacity,canStart,addGhostBot,requestSeat,seatToken,seatIndex,roundHunters } from "../src/room.js";
import { emitNoise } from "../src/hearing.js";

const round=(slots=[0],options={})=>newGame(slots,{map:"hospital",questEnabled:false,...options});
const input=extra=>({forward:0,right:0,yaw:0,pitch:0,...extra});
const at=(p,{x,z,floor})=>Object.assign(p,{x,z,floor});
function advance(game,seconds,slot=0){
  for(let i=0;i<Math.round(seconds*40);i++)step(game,{[slot]:input()},.025);
}
function use(game,target,slot=0,request=true){
  at(game.players[slot],target);
  step(game,{[slot]:input({use:request})},.025);
}

test("hospital has four distinct playable outlines and a walking path to every objective and landing",()=>{
  const areas=levels.map(floor=>{
    const points=outlines[floor];
    return points.reduce((a,[x,z],i)=>{
      const [u,v]=points[(i+1)%points.length];return a+x*v-z*u;
    },0)/2;
  });
  assert.equal(new Set(areas).size,4);
  assert.equal(clear(-44,18,B),true);
  assert.equal(clear(-72,-7,F1),false);
  assert.equal(clear(0,19,F1),true);
  assert.equal(clear(13,25,F1,true,true,round()),false); // no car at this floor
  assert.equal(clear(0,34,F2),false);
  assert.equal(clear(-19,-9,ROOF),true);
  assert.equal(sight({x:0,z:0,floor:F1},{x:0,z:0,floor:F2}),false);
  for(const floor of levels){
    const {rooms,ports}=hospitalPlans[floor];
    const ends=levels.flatMap(f=>hospitalPlans[f].ports.map(p=>p.end)).filter(p=>p?.floor===floor);
    for(const target of [...ports,...ends,...rooms.map(r=>r.station),...chapters.flat().filter(q=>q.floor===floor)]){
      const {x,z}=target, label=JSON.stringify({floor,x,z});
      assert.ok(clear(x,z,floor),label);
      assert.ok(hospitalWaypoint({x:0,z:0,floor},{x,z,floor}),label);
    }
  }
});

test("every duct crosses a wall to a fixed paired room, ignoring movement, item and destination input during animation",()=>{
  let count=0;
  for(const floor of [F1,F2])for(const port of hospitalPlans[floor].ports.filter(q=>q.kind==="vent")){
    const game=round(),p=game.players[0];
    at(p,{...port,floor});at(game.ghost,p);
    assert.equal(hospitalTravel(game,game.ghost),null);
    assert.equal(sight(p,port.end,game),false);
    assert.equal(startTravel(game,p,"lift:"+ROOF),false);
    assert.equal(interact(game,p,true).kind,"vent");
    assert.equal(p.transit.name,port.name);
    const countBefore=p.items.length,duration=5.3/HUMAN_SCALE;
    assert.equal(p.transit.duration,duration);
    for(let i=0;i<Math.ceil(duration/.025)-1;i++){
      step(game,{0:input({forward:1,right:-1,yaw:1,skill:true,drop:p.items[0].id,ward:true,use:true})},.025);
      assert.equal(p.x,port.x);assert.equal(p.z,port.z);
      assert.equal(p.items.length,countBefore);assert.equal(actionAt(game,p),null);
      assert.equal(distance(p,game.ghost),Infinity);
    }
    advance(game,.025);
    assert.equal(p.transit,undefined);assert.equal(distance(p,port.end),0);
    assert.equal(hospitalTravel(game,p).port.dir,-port.dir);
    count++;
  }
  assert.equal(count,8); // two bidirectional ducts per clinical floor
});

test("stairs work before power; elevator destinations are accepted only from the physical cabin",()=>{
  for(const floor of levels)for(const port of hospitalPlans[floor].ports.filter(q=>q.kind==="stairs")){
    const game=round(),p=game.players[0];
    at(p,{...port,floor});walkStair(game,p,0,port);assert.equal(p.floor,port.to);
  }
  const game=round([0],{ghostSlot:8}),p=game.players[0];game.installed=2;
  assert.equal(startTravel(game,p,"lift:"+ROOF),false);
  for(const floor of levels)for(const target of levels){
    at(p,{floor,...lift});
    assert.equal(startTravel(game,p,"lift:999"),false);
    assert.equal(startTravel(game,p,"lift:"+target),false);
    if(liftDoorOpen(game.hospital,0,floor)<.999999){
      assert(startTravel(game,p,true));
      // The longest physical trip spans three floors. Wait for its actual
      // open-door event, but fail if it does not arrive within twelve seconds.
      for(let i=0;i<480&&liftDoorOpen(game.hospital,0,floor)<.999999;i++)advance(game,.025);
    }
    assert.equal(liftDoorOpen(game.hospital,0,floor),1);
    for(let i=0;i<40;i++)step(game,{0:input({yaw:Math.PI,forward:1})},.025);
    assert.equal(hospitalTravel(game,p).kind,"lift");
    const position=[p.x,p.z];
    assert.equal(startTravel(game,p,"lift:"+target),floor!==target);
    advance(game,12);assert.equal(p.floor,target);assert.deepEqual([p.x,p.z],position);
  }
});

test("shared fuses must actually be installed twice, with interrupted repairs and recovery after a disconnect",()=>{
  const game=round([0,1],{ghostSlot:2,secondGhost:{slot:3,perk:"lightborn"}}),p=game.players[0];
  for(const t of chapters[0])use(game,t);
  use(game,chapters[1][0],1);
  assert.ok(!game.ghost.active&&!game.partner.active);
  advance(game,5);assert.ok(game.ghost.active&&game.partner.active);
  use(game,chapters[1][1]);
  assert.equal(game.hospital.chapter,2);
  const call=()=>use(game,{floor:B,...lift},"0",true);
  call();assert.equal(p.transit,undefined);
  const panel=chapters[2][0];
  use(game,panel);assert.ok(p.repair);
  step(game,{0:input({forward:1})},.025);assert.equal(p.repair,undefined);
  assert.equal(game.installed,0);
  use(game,panel);advance(game,2);assert.equal(game.installed,1);
  call();assert.equal(p.transit,undefined);
  removePlayer(game,1);
  const lost=currentTasks(game,p).find(t=>t.kind==="pickup");
  assert.ok(lost);use(game,lost,0,lost.item.id);
  use(game,panel);advance(game,2);
  assert.equal(game.installed,2);assert.equal(game.hospital.chapter,3);
  assert.ok(!p.items.some(i=>i.type==="fuse"));
  call();assert.equal(p.transit,undefined);advance(game,6);
  assert.equal(liftDoorOpen(game.hospital,0,B),1);
  for(let i=0;i<40;i++)step(game,{0:input({yaw:Math.PI,forward:1})},.025);
  assert.equal(hospitalTravel(game,p).kind,"lift");
  assert(startTravel(game,p,"lift:"+F2));advance(game,9);assert.equal(p.floor,F2);
});

test("ward puzzle resets on a wrong call and cannot duplicate the journal",()=>{
  const game=round();const h=game.hospital;
  h.chapter=5;h.order=[2,0,1];game.installed=2;
  const beds=chapters[5];
  use(game,beds[2]);use(game,beds[1]);
  assert.deepEqual(h.done,[]);assert.equal(game.mistakes,1);
  for(const i of h.order)use(game,beds[i]);
  assert.equal(h.chapter,6);assert.equal(h.log.length,3);
});

test("a solo bot can walk the whole campaign within time against idle hunters",()=>{
  const game=round([0],{botSlots:[0],ghostSlot:1,secondGhost:{slot:2}});
  for(let i=0;i<24000&&!game.result;i++)step(game,{},.025);
  assert.equal(game.result,"won");assert.equal(game.players[0].floor,ROOF);
  assert.equal(game.hospital.log.length,taskTotal);assert.equal(taskTotal,22);
});

test("hospital has up to eight people with one or two AI or player ghosts, keeping the host as its own hunter",()=>{
  const dorm=createRoom();syncMembers(dorm,[1,2,3,4,5,6,7]);assert.equal(dorm.slots.length,5);
  const game=round();assert.equal(game.partner,undefined);
  const room=createRoom("normal","A","hospital");
  assert.equal(capacity(room),10);assert.equal(canStart(room),false);
  assert.ok(addGhostBot(room,0,8));assert.ok(canStart(room));
  assert.ok(addGhostBot(room,0,9));assert.equal(addGhostBot(room,0,10),false);
  syncMembers(room,[1,2,3,4,5,6,7]);assert.equal(room.slots.length,8);
  const all=round(room.slots,roundHunters(room));assert.equal(Object.keys(all.players).length,8);
  assert.equal(all.ghost.slot,null);assert.equal(all.partner.slot,null);
  for(const [slot,index] of [[7,8],[0,9]]){
    assert.ok(requestSeat(room,slot,index,seatToken(room,index),seatIndex(room,slot)).ok);
  }
  assert.ok(canStart(room));
  const pair=round(room.slots,roundHunters(room));
  assert.equal(Object.keys(pair.players).length,6);
  assert.equal(pair.ghost.slot,0);assert.equal(pair.partner.slot,7);
  assert.equal(stateFor(pair,7).ghost.slot,7);assert.equal(pair.ghost.slot,0);
  removePlayer(pair,7);assert.equal(pair.partner.slot,null);
});

test("each hunter has its own movement, perception, noise, ward and recovery while the clock advances once",()=>{
  const game=round([0,1,2],{ghostSlot:1,secondGhost:{slot:2,perk:"lightborn"}});
  const p=game.players[0],a=game.ghost,b=game.partner,seconds=game.seconds;
  at(p,{floor:F1,x:0,z:1});at(a,{floor:F2,x:0,z:0});at(b,{floor:F1,x:0,z:-1});
  a.active=b.active=true;
  step(game,{1:input({right:-1}),2:input({right:1})},.05);
  assert.ok(a.x<0&&b.x>0);assert.equal(game.seconds,seconds-.05);
  emitNoise(game,p,"run",{slot:0});
  assert.equal(a.noises.length,0);assert.ok(b.noises.length);
  const first=stateFor(game,1),second=stateFor(game,2);
  assert.deepEqual(first.players[0],{obscured:true});assert.equal(second.players[0].x,0);
  assert.equal(first.partner.noises.length,0);assert.equal(first.partner.perk,undefined);
  assert.equal(stateFor(game,0).partner.perk,undefined);
  step(game,{0:input({ward:true})},.025);
  assert.equal(a.stun,0);assert.ok(b.stun>0);
});

import { escapePlans,escapeTasks,caseTotal,hospitalWarp } from "../src/hospital.js";
import { elevation,cores,shafts } from "../src/hospital-plan.js";
import { height } from "../src/stairs.js";
import { watching } from "../src/cameras.js";

test("all four cores and lift cars line up; movement traverses a real intermediate elevation",()=>{
  assert.deepEqual(levels.map(elevation),[-4,0,4.8,9]);
  assert.equal(cores.length,4);assert.equal(shafts.length,4);
  const ids=new Set();
  assert.equal(hospitalPlans[B].bays.length,112);
  for(const floor of levels){
    const plan=hospitalPlans[floor];
    assert.equal(new Set(plan.ports.filter(q=>q.core).map(q=>q.core.id)).size,4);
    assert.deepEqual(plan.ports.filter(q=>q.kind==="lift").map(q=>q.x),shafts.map(q=>q.x));
    for(const room of plan.rooms){
      assert.ok(!ids.has(room.code));ids.add(room.code);
      for(const q of [room.spawn,room.warp,room.station,...room.hides])assert.ok(clear(q.x,q.z,floor),room.code);
    }
  }
  assert.equal(ids.size,134);
  const game=round([0,1]),p=game.players[0],other=game.players[1];
  const stairs=hospitalPlans[F1].ports.find(q=>q.to===F2&&q.kind==="stairs");
  at(p,{...stairs,floor:F1});
  walkStair(game,p,0,stairs);assert.equal(height(p),4.8);
  game.installed=2;const car={...lift,floor:F1};
  at(p,car);at(other,car);
  assert(startTravel(game,p,true));advance(game,1);
  at(p,{...car,z:24.7});at(other,{...car,x:car.x+.8,z:25.6});
  assert.ok(startTravel(game,p,"lift:"+ROOF));assert.equal(startTravel(game,other,"lift:"+B),false);
  advance(game,1.9);assert.ok(height(p)>0&&height(p)<9);assert.equal(height(p),height(other));
  advance(game,8);assert.equal(game.hospital.cars[0],ROOF);assert.equal(other.floor,ROOF);
});

test("ramp gates, automatic door collision, ward hide spots and CCTV operate on the host",()=>{
  const game=round([0,1]),p=game.players[0];
  const plan=hospitalPlans[F1],spot=kind=>plan.spots.find(q=>q.kind===kind);
  const ramp=plan.ports.find(q=>q.kind==="ramp");
  use(game,{...ramp,floor:F1});assert.equal(p.transit,undefined);
  use(game,spot("camera"));assert.equal(watching(p),false);
  game.installed=2;use(game,spot("camera"));assert.ok(watching(p));
  step(game,{0:input({channel:1})},.025);assert.equal(p.camera,1);
  advance(game,15);assert.equal(watching(p),false);
  const door={x:0,z:39,floor:F1};use(game,door);
  assert.equal(clear(0,40,F1,true,true,game),false);
  assert.equal(sight(door,{x:0,z:41,floor:F1},game),false);
  use(game,door);assert.ok(clear(0,40,F1,true,true,game));
  const hide=spot("hide");use(game,hide);assert.equal(p.hospitalHide.phase,"enter");
  advance(game,p.hospitalHide.duration+.025);assert.equal(p.hidden,hide.id);
  use(game,hide,1);assert.equal(game.players[1].hidden,0);
  step(game,{0:input({use:true})},.025);assert.equal(p.hidden,0);
  assert.equal(p.hospitalHide.phase,"exit");advance(game,p.hospitalHide.duration+.025);
  use(game,{...ramp,floor:F1});assert(p.transit);
  assert.equal(p.transit.duration,11.6/HUMAN_SCALE);
  advance(game,Math.ceil(p.transit.remaining/.025)*.025);assert.equal(p.floor,B);
});

test("only an active Blackout can warp, never onto a survivor, to an invented code or during cooldown",()=>{
  const game=round([0],{ghostType:"blackout",ghostSlot:1});
  const g=game.ghost,p=game.players[0],room=hospitalPlans[F2].rooms.find(r=>r.name==="วอร์ด 201");
  const cmd="warp:"+room.code;
  assert.equal(hospitalWarp(game,g,cmd),false);
  g.active=true;assert.equal(hospitalWarp(game,g,cmd),false);g.skillLock=0;at(p,room.spawn);
  assert.equal(hospitalWarp(game,g,cmd),false);
  assert.equal(hospitalWarp(game,g,"warp:outside"),false);
  at(p,{x:0,z:0,floor:F1});
  step(game,{1:input({use:cmd})},.025);assert.equal(g.floor,F2);
  assert.equal(g.warpWait,45);assert.ok(clear(g.x,g.z,F2));g.delay=0;
  assert.equal(hospitalWarp(game,g,"warp:B1-001"),false);
});

test("a larger group receives more tasks, with all four routes gated by the complete case",()=>{
  const large=round([0,1,2,3,4,5,6,7]);
  assert.equal(caseTotal(large.hospital),26);removePlayer(large,7);assert.equal(caseTotal(large.hospital),26);
  for(const {name,prep,exit,wait} of escapePlans){
    const game=round([0],{ghostSlot:1}),h=game.hospital;
    assert.deepEqual(escapeTasks(h),[]);
    use(game,prep[1]);use(game,exit);assert.equal(game.result,"");
    completeCaseFixture(h);game.installed=2;
    assert.ok(escapeTasks(h).includes(prep[0]));
    use(game,prep[0]);assert.ok(escapeTasks(h).includes(prep[1]));
    use(game,prep[1]);assert.ok(escapeTasks(h).includes(exit));
    use(game,exit);assert.equal(game.result,"");
    advance(game,wait+.1);use(game,exit);assert.equal(game.result,"won");assert.equal(h.escape,name);
    assert.equal(h.chapter,10);
  }
});

import { hospitalAcoustics } from "../src/hospital-sound.js";
test("device sounds respect left/right, height, closed doors and the hunter's private hearing",()=>{
  const game=round([0,1],{ghostSlot:1}),p=game.players[0];
  at(p,{floor:F1,x:0,z:38});
  const source={x:1,z:41,floor:F1};
  const open=hospitalAcoustics(game,p,0,source);
  assert.ok(open.at[0]>0&&hospitalAcoustics(game,p,Math.PI,source).at[0]<0);
  assert.ok(hospitalAcoustics(game,p,0,{...source,floor:F2}).at[1]>0);
  assert.ok(hospitalAcoustics(game,p,0,{...source,floor:B}).at[1]<0);
  game.installed=2;use(game,{x:0,z:39,floor:F1});
  at(p,{floor:F1,x:0,z:38});
  assert.ok(hospitalAcoustics(game,p,0,source).gain<open.gain);
  assert.equal(stateFor(game,1).hospital.last,undefined);
});

test("moving carts and curtains change host collision and broken panes cannot be reused",()=>{
  const game=round(),h=game.hospital;
  const q=kind=>hospitalPlans[F1].spots.find(s=>s.kind===kind);
  const cart=q("push");use(game,cart);assert.ok(h.closed[cart.id]);
  assert.equal(clear(cart.x,1.42,F1,true,true,game),true);
  const curtain=q("curtain");use(game,curtain);assert.ok(h.closed[curtain.id]);
  const pane=q("glass");use(game,pane);assert.ok(h.used.includes(pane.id));
  assert.notEqual(actionAt(game,game.players[0])?.kind,"glass");
});

test("the roof rescue call takes 50 active seconds; completion retains the open individual boarding point",()=>{
  const game=round([0],{ghostSlot:8}),h=game.hospital,route=escapePlans[3],helipad=route.exit;
  completeCaseFixture(h);game.installed=2;
  for(const q of route.prep)use(game,q);
  use(game,helipad);assert.equal(game.result,"");
  advance(game,10);use(game,helipad);assert.equal(game.result,"");
  advance(game,39);assert.equal(h.exitOpenings[3].open,false);
  advance(game,1);assert.equal(h.exitOpenings[3].open,true);use(game,helipad);
  assert.equal(game.result,"won");assert.equal(h.escape,"เฮลิคอปเตอร์");
});

test("the hunter plans a detour around both cart positions",()=>{
  const game=round(),p={x:24,z:1.4,floor:F2},goal={...p,x:32};
  const cart=hospitalPlans[F2].spots.find(q=>q.kind==="push"&&q.x>0);
  for(const pushed of [false,true]){
    game.hospital.closed[cart.id]=pushed;
    const next=hospitalWaypoint({...p},goal,game);
    assert.ok(next&&next.z!==p.z);
    for(let i=0;i<=16;i++)assert.ok(clear(p.x+(next.x-p.x)*i/16,p.z+(next.z-p.z)*i/16,p.floor,true,true,game));
  }
});
