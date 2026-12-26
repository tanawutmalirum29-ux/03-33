import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, removePlayer, stateFor } from "../src/game.js";
import { actionAt, interact } from "../src/story.js";
import { distance, sight, clear } from "../src/floor.js";
import { B,F1,F2,ROOF,hospitalPlans,levels,lift,outlines } from "../src/hospital-plan.js";
import { chapters, currentTasks, startTravel, taskTotal, hospitalTravel } from "../src/hospital.js";
import { hospitalWaypoint } from "../src/hospital-bot.js";
import { createRoom,syncMembers,capacity,canStart,addGhostBot,requestSeat,seatToken,seatIndex,roundHunters } from "../src/room.js";
import { emitNoise } from "../src/hearing.js";

const round=(slots=[0],options={})=>newGame(slots,{map:"hospital",...options});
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
  assert.equal(clear(-30,-7,B),true);
  assert.equal(clear(-30,-7,F1),false);
  assert.equal(clear(0,19,F1),true);
  assert.equal(clear(9,24,F1),false);
  assert.equal(clear(0,13,F2),false);
  assert.equal(clear(0,19,ROOF),true);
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
    const countBefore=p.items.length;
    for(let i=0;i<105;i++){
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
  assert.equal(count,16);
});

test("both stairs work before power, lift accepts only valid destinations at the landing",()=>{
  for(const floor of levels)for(const port of hospitalPlans[floor].ports.filter(q=>q.kind==="stairs")){
    const game=round(),p=game.players[0];
    use(game,{...port,floor});assert.equal(p.transit.kind,"stairs");
    advance(game,1.35);assert.equal(p.floor,port.to);
    assert.equal(hospitalTravel(game,p).port.to,floor);
  }
  const game=round(),p=game.players[0];game.installed=2;
  assert.equal(startTravel(game,p,"lift:"+ROOF),false);
  for(const floor of levels)for(const target of levels){
    at(p,{floor,...lift});
    assert.equal(startTravel(game,p,"lift:999"),false);
    assert.equal(startTravel(game,p,true),false);
    assert.equal(startTravel(game,p,"lift:"+target),floor!==target);
    advance(game,3.25);assert.equal(p.floor,target);
  }
});

test("shared fuses must actually be installed twice, with interrupted repairs and recovery after a disconnect",()=>{
  const game=round([0,1],{ghostSlot:2,secondGhost:{slot:3,perk:"lightborn"}}),p=game.players[0];
  for(const t of chapters[0])use(game,t);
  use(game,chapters[1][0],1);
  assert.ok(game.ghost.active&&game.partner.active);
  use(game,chapters[1][1]);
  assert.equal(game.hospital.chapter,2);
  const call=()=>use(game,{floor:B,...lift},"0","lift:"+F2);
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
  call();assert.equal(p.transit.kind,"lift");advance(game,3);assert.equal(p.floor,F2);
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
  assert.equal(capacity(room),8);assert.equal(canStart(room),false);
  assert.ok(addGhostBot(room,0,8));assert.ok(canStart(room));
  assert.ok(addGhostBot(room,0,9));assert.equal(addGhostBot(room,0,10),false);
  syncMembers(room,[1,2,3,4,5,6,7,8]);assert.equal(room.slots.length,8);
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
