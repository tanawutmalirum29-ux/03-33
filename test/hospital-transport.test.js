import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,removePlayer,stateFor,RULES } from "../src/game.js";
import { actionAt,interact,ending } from "../src/story.js";
import { B,F1,F2,ROOF,hospitalPlans,levels,hospitalClear,elevation } from "../src/hospital-plan.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import { currentTasks,escapeTasks,escapePlans,chapters,caseTotal,hospitalCaseComplete,hospitalTravel,startTravel,hospitalInteract,
  HOSPITAL_LIFT_CAPACITY,ESCAPE_WAIT_SECONDS,liftDoorOpen,sameLiftTrip } from "../src/hospital.js";
import { hospitalWaypoint } from "../src/hospital-bot.js";
import { height } from "../src/stairs.js";
import { boost } from "../src/abilities.js";
import {exitOpeningState,exitIsOpen,EXIT_OPEN_SECONDS} from "../src/exit-opening.js";

const dt=.025;
const neutral={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
const tick=(g,slot,extra={})=>step(g,{[slot]:{...neutral,...extra}},dt);
const advance=(g,seconds)=>{for(let i=0;i<Math.round(seconds/dt);i++)step(g,Object.fromEntries(Object.keys(g.players).map(slot=>[slot,{...neutral}])),dt);};
const put=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const port=(floor,id=0)=>({...hospitalPlans[floor].ports.find(p=>p.kind==="lift"&&p.id===id),floor});
const lobby=(slots=[0],extra={})=>newGame(slots,{map:"hospital",questEnabled:false,ghostSlot:8, ...extra});
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test("a shared car admits six same-floor, same-destination passengers with synchronized motion and different safe landings",()=>{
  const g=lobby([0,1,2,3,4,5,6,7]),h=g.hospital,origin=port(F1),target=ROOF;g.installed=2;
  for(const p of Object.values(g.players))put(p,origin);
  assert.ok(startTravel(g,g.players[0],"lift:"+target));
  advance(g,.9);
  assert.ok(liftDoorOpen(h,0,F1)>0);
  assert.equal(liftDoorOpen(h,0,F2),0);
  assert.equal(hospitalTravel(g,g.players[1]).destination,target);
  assert.equal(startTravel(g,g.players[1],"lift:"+B),false);
  put(g.players[7],port(F2));assert.equal(startTravel(g,g.players[7],"lift:"+target),false);
  for(let i=1;i<HOSPITAL_LIFT_CAPACITY;i++)assert.ok(startTravel(g,g.players[i],"lift:"+target));
  assert.equal(h.liftTrips[0].seats.length,6);
  assert.equal(startTravel(g,g.players[6],"lift:"+target),false);
  // A hit elsewhere can deduct time but cannot teleport a cab.
  g.seconds-=18;
  advance(g,3.2);
  const passengers=Object.values(g.players).slice(0,6);
  assert.ok(height(passengers[0])>0&&height(passengers[0])<9);
  for(const p of passengers){
    assert.ok(p.transit);
    assert.ok(Math.abs(height(p)-height(passengers[0]))<1e-8);
    assert.equal(p.transit.remaining,passengers[0].transit.remaining);
  }
  for(let i=0;i<passengers.length;i++)for(let j=0;j<i;j++)assert.ok(gap(passengers[i],passengers[j])>.5);
  advance(g,12);
  assert.equal(h.cars[0],ROOF);assert.equal(h.liftTrips[0],undefined);
  for(const p of passengers){
    assert.equal(p.floor,ROOF);assert.equal(p.transit,undefined);
    assert.ok(hospitalClear(p.x,p.z,p.floor,g));
  }
  for(let i=0;i<passengers.length;i++)for(let j=0;j<i;j++)assert.ok(gap(passengers[i],passengers[j])>.5);
});

test("an empty car finishes after a disconnect; there is no boarding late or from the wrong floor",()=>{
  const g=lobby([0,1,2]),h=g.hospital;g.installed=2;const a=g.players[0],b=g.players[1];
  put(a,port(B,1));put(b,port(B,1));
  assert.ok(startTravel(g,a,"lift:"+F2));
  const trip=h.liftTrips[1];
  advance(g,trip.departure-.4);
  assert.equal(startTravel(g,b,"lift:"+F2),false);
  removePlayer(g,0);
  assert.equal(h.liftTrips[1],trip);
  advance(g,12);
  assert.equal(h.cars[1],F2);assert.equal(h.liftTrips[1],undefined);
  put(b,port(B,1));assert.ok(startTravel(g,b,"lift:"+ROOF));
  assert.ok(b.transit.wait>1);
});

test("a hunter in a shared car receives only co-rider positions, not another cabin",()=>{
  const g=lobby([0,1,2],{humanPerks:{0:"economy"}});g.installed=2;
  const a=g.players[0],b=g.players[1],c=g.players[2];
  put(a,port(F1));put(g.ghost,port(F1));g.ghost.active=true;
  put(b,port(F1,1));put(c,port(F2));
  assert.ok(startTravel(g,a,"lift:"+ROOF));
  assert.ok(startTravel(g,g.ghost,"lift:"+ROOF));
  assert.ok(startTravel(g,b,"lift:"+ROOF));
  advance(g,4);
  assert.ok(sameLiftTrip(g.ghost,a));assert.equal(sameLiftTrip(g.ghost,b),false);
  const publicState=stateFor(g,8);
  assert.equal(publicState.players[0].transit.car,0);
  assert.equal(publicState.players[0].perk,undefined);
  assert.deepEqual(publicState.players[1],{obscured:true});
  assert.deepEqual(publicState.players[2],{obscured:true});
  assert.equal(g.players[0].lives,2);
});

test("stairs carry a survivor and both hunters at once before electricity on every core",()=>{
  for(const floor of levels)for(const q of hospitalPlans[floor].ports.filter(q=>q.kind==="stairs")){
    const g=lobby([0],{secondGhost:{slot:9}}),p=g.players[0];
    for(const rider of [p,g.ghost,g.partner]){
      put(rider,{...q,floor});if(!rider.job)rider.active=true;
      assert.ok(startTravel(g,rider,true),JSON.stringify(q));
    }
    advance(g,2.2);
    for(const rider of [p,g.ghost,g.partner])assert.ok(height(rider)>Math.min(elevation(floor),elevation(q.to))&&height(rider)<Math.max(elevation(floor),elevation(q.to)));
    advance(g,2.2);
    for(const rider of [p,g.ghost,g.partner]){
      assert.equal(rider.floor,q.to);assert.equal(rider.transit,undefined);
      assert.ok(hospitalClear(rider.x,rider.z,rider.floor,g));
    }
  }
});

// Walking uses normal per-frame host inputs and real collision. No position
// injection, inventory injection, direct story advancement, or clock jump.
function walkSameFloor(g,slot,target){
  const p=g.players[slot];
  for(let n=0;n<12000&&gap(p,target)>.095;n++){
    if(p.transit)break;
    const next=hospitalWaypoint(p,target,g);
    assert.ok(next,"unreachable "+JSON.stringify({floor:p.floor,x:p.x,z:p.z,target}));
    const d=gap(p,next),yaw=Math.atan2(p.x-next.x,p.z-next.z);
    tick(g,slot,{yaw,forward:Math.min(1,d/(dt*RULES.sprint*boost(p,true))),run:true});
    assert.equal(g.result,"","ended while walking");
  }
  assert.ok(p.transit||gap(p,target)<.11,"did not reach "+JSON.stringify(target));
}
function travelTo(g,slot,target){
  const p=g.players[slot];
  while(p.floor!==target.floor){
    const to=p.floor+Math.sign(target.floor-p.floor);
    const q=hospitalPlans[p.floor].ports.filter(q=>q.kind==="stairs"&&q.to===to).sort((a,b)=>gap(p,a)+gap(a,target)-gap(p,b)-gap(b,target)).find(q=>hospitalWaypoint(p,{...q,floor:p.floor},g));
    assert.ok(q,"no usable stairs");
    walkSameFloor(g,slot,{...q,floor:p.floor});
    if(!p.transit)tick(g,slot,{use:true});
    assert.equal(p.transit?.kind,"stairs");
    assert.equal(p.transit.end.floor,to);
    advance(g,4.5);
    assert.equal(p.floor,to);
  }
  walkSameFloor(g,slot,target);
  assert.equal(p.transit,undefined);
}
function useTarget(g,target,kind){
  travelTo(g,0,target);
  const p=g.players[0],action=actionAt(g,p);
  assert.equal(action?.kind,kind,"unexpected prompt: "+JSON.stringify({x:p.x,z:p.z,action,target}));
  tick(g,0,{use:true});
}

test("all four routes require completing every chapter before ordinary route-specific movement and interaction",()=>{
  for(const route of escapePlans){
    const g=lobby(),h=g.hospital,p=g.players[0];
    assert.deepEqual(escapeTasks(h),[]);
    assert.equal(hospitalInteract(g,p,route.prep[0],true),false);
    // Walk to an exit before solving the case; still blocked.
    travelTo(g,0,route.exit);assert.equal(actionAt(g,p)?.kind,"locked");
    tick(g,0,{use:true});assert.equal(g.result,"");
    for(let attempt=0;attempt<80&&!hospitalCaseComplete(h);attempt++){
      assert.deepEqual(escapeTasks(h),[]);
      const tasks=currentTasks(g,p),q=tasks.find(q=>q.floor===p.floor)??tasks[0];
      useTarget(g,q,q.kind);
      if(q.kind==="panel")for(let i=0;i<84;i++)tick(g,0);
      assert.equal(g.result,"");
    }
    assert.ok(hospitalCaseComplete(h),JSON.stringify({chapter:h.chapter,done:h.done,log:h.log,items:p.items,installed:g.installed}));assert.equal(h.log.length,caseTotal(h));
    assert.equal(escapeTasks(h).length,4);
    assert.equal(hospitalInteract(g,p,route.prep[1],true),false);
    assert.equal(hospitalInteract(g,p,route.exit,true),false);
    for(const q of route.prep){
      useTarget(g,q,"unlock");
      assert.equal(hospitalInteract(g,p,q,true),false);
    }
    useTarget(g,route.exit,"leaveSite");
    assert.equal(g.result,"");assert.equal(exitOpeningState(g,route.exit.route).owner,0);
    advance(g,route.wait-.25);assert.equal(exitIsOpen(g,route.exit.route),false);
    advance(g,.35);assert.equal(exitIsOpen(g,route.exit.route),true);assert.equal(actionAt(g,p).kind,"leaveSite");
    tick(g,0,{use:true});
    assert.equal(g.result,"won");assert.equal(h.escape,route.name);
    assert.equal(h.log.length,caseTotal(h));
    assert.match(ending(g)[0],route.name==="เฮลิคอปเตอร์"?/เวรสุดท้าย/:/หนีออกทาง/);
  }
});

test("ground escape preparation and cumulative opening are team-wide, follow shared five-second hunter wake, and reject stale phase requests",()=>{
  const g=lobby([0,1],{secondGhost:{slot:9}}),h=g.hospital,route=escapePlans[0];
  const a=g.players[0],b=g.players[1];
  completeCaseFixture(h);g.installed=2;
  put(a,route.prep[0]);tick(g,0,{use:true});
  assert.equal(h.routeProgress[0],1);assert.ok(!g.ghost.active&&!g.partner.active);advance(g,5);assert.ok(g.ghost.active&&g.partner.active);
  assert.equal(hospitalInteract(g,a,route.prep[0],true),false);
  put(b,route.prep[1]);tick(g,1,{use:true});
  assert.deepEqual(h.routes,[]);assert.equal(h.routeProgress[0],2);
  assert.equal(hospitalInteract(g,b,route.prep[1],true),false);
  put(a,route.exit);tick(g,0,{use:true});
  put(b,route.exit);step(g,{0:{...neutral},1:{...neutral,use:true}},dt);assert.equal(g.result,"");
  // Round-time penalties never accelerate the opening's host work clock.
  g.seconds-=18;
  assert.equal(actionAt(g,b).kind,"locked");assert.equal(exitOpeningState(g,0).owner,0);
  advance(g,49.5);assert(!exitIsOpen(g,0));
  advance(g,.6);assert(exitIsOpen(g,0));tick(g,1,{use:true});
  assert.equal(g.result,"");assert.deepEqual(h.escapedSlots,[1]);assert.equal(h.escape,route.name);
  tick(g,0,{use:true});assert.equal(g.result,"won");
});
