import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,stateFor } from "../src/game.js";
import { actionAt,interact } from "../src/story.js";
import { clear,sight } from "../src/floor.js";
import { B,F1,F2,ROOF,hospitalPlans,hospitalPlan,levels,hospitalClear } from "../src/hospital-plan.js";
import { hospitalDoorAction,toggleHospitalDoor,hospitalUtility } from "../src/hospital.js";
import { beginGhostInteraction,ghostInteraction,tickGhostInteraction } from "../src/ghost-interact.js";
import { hospitalDoorApproach,hospitalHunt,hospitalWaypoint } from "../src/hospital-bot.js";
const at=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const input=(extra={})=>({forward:0,right:0,yaw:0,pitch:0,...extra});
const make=()=>newGame([0,1],{map:"hospital",ghostSlot:2});
const advance=(g,t)=>{for(let i=0;i<Math.ceil(t/.025);i++)step(g,{},.025);};
const sides=[-1,1];
function approach(d,side){
  return {x:d.x+(d.w>d.d?0:side*.62),z:d.z+(d.w>d.d?side*.62:0),floor:d.floor};
}
function humanAim(p,q){return Math.atan2(p.x-q.x,p.z-q.z);}
function ghostAim(p,q){return Math.atan2(q.x-p.x,q.z-p.z);}

test("every enclosed room has unique operable doorway metadata and every floor has distinct switches",()=>{
  const allDoors=[],switches=[];
  for(const floor of levels){
    const plan=hospitalPlans[floor];
    allDoors.push(...plan.doors.map(d=>d.id));
    for(const room of plan.rooms){
      const sw=plan.spots.find(s=>s.kind==="switch"&&s.roomCode===room.code);
      assert.ok(sw,room.code);
      switches.push(sw.roomCode);
      assert.ok(clear(sw.x,sw.z,floor),room.code);
      if(room.style==="lobby") continue;
      assert.ok(room.doors.length>=1,room.code);
      for(const id of room.doors)assert.ok(plan.doors.some(d=>d.id===id),id);
    }
  }
  assert.equal(new Set(allDoors).size,allDoors.length);
  assert.equal(new Set(switches).size,switches.length);
  assert.equal(switches.length,levels.reduce((count,f)=>count+hospitalPlans[f].rooms.length,0));
});
test("a front door is not a clip-through: both floor collision and line of sight follow its state",()=>{
  const g=make(),p=g.players[0];
  let count=0;
  for(const floor of levels){
    const plan=hospitalPlan(g.hospital,floor);
    for(const room of plan.rooms.filter(r=>r.style!=="lobby")){
      const d=plan.doors.find(q=>q.id===room.doors[0]);
      const a=approach(d,-room.dir),b=approach(d,room.dir);
      assert.ok(hospitalClear(a.x,a.z,floor,g),d.id);
      assert.ok(hospitalClear(b.x,b.z,floor,g),d.id);
      at(p,a);p.yaw=humanAim(a,d);
      assert.equal(g.hospital.closed[d.id],undefined);
      assert.ok(clear(d.x,d.z,floor,true,true,g),d.id);
      assert.ok(sight(a,b,g),d.id);
      const action=hospitalDoorAction(g,p,d.id);
      assert.equal(action?.kind,"door",d.id);
      assert.ok(toggleHospitalDoor(g,p,d.id),d.id);
      assert.equal(g.hospital.closed[d.id],true);
      assert.equal(clear(d.x,d.z,floor,true,true,g),false,d.id);
      assert.equal(sight(a,b,g),false,d.id);
      at(p,b);p.yaw=humanAim(b,d);
      assert.ok(toggleHospitalDoor(g,p,d.id),d.id);
      assert.ok(sight(a,b,g),d.id);
      count++;
    }
  }
  assert.equal(count,levels.reduce((sum,f)=>sum+hospitalPlan(g.hospital,f).rooms.filter(r=>r.style!=="lobby").length,0));
});
test("a survivor and a controlled hunter can operate a room door, but not remotely or over another actor",()=>{
  const g=make(),p=g.players[0],other=g.players[1],hunter=g.ghost;
  const room=hospitalPlans[F1].rooms.find(r=>r.name==="แล็บ 2"),d=hospitalPlans[F1].doors.find(q=>q.id===room.doors[0]);
  const a=approach(d,-room.dir),b=approach(d,room.dir);
  at(p,a);p.yaw=humanAim(p,d);at(other,d);
  assert.equal(toggleHospitalDoor(g,p,d.id),false);
  at(other,{x:0,z:0,floor:F1});
  assert.equal(hospitalDoorAction(g,p)?.kind,"door");
  assert.equal(interact(g,p,true)?.kind,"door");
  assert.equal(g.hospital.closed[d.id],true);
  at(hunter,{x:0,z:0,floor:F1});hunter.active=true;hunter.delay=0;
  assert.equal(toggleHospitalDoor(g,hunter,d.id),false);
  at(hunter,b);hunter.yaw=ghostAim(hunter,d);
  assert.equal(ghostInteraction(g,hunter)?.kind,"door");
  assert.equal(beginGhostInteraction(g,hunter,"invalid"),false);
  assert.equal(beginGhostInteraction(g,hunter,true),true);
  assert.equal(g.hospital.closed[d.id],false);
});
test("same-number room switches remain independent on all four floors and both roles",()=>{
  const g=make(),p=g.players[0],hunter=g.ghost;
  const switches=levels.map(floor=>hospitalPlans[floor].spots.find(s=>s.kind==="switch"&&s.roomCode.endsWith("-001")));
  for(const q of switches){
    at(p,q);p.yaw=0;
    const a=hospitalUtility(g,p);
    assert.equal(a?.kind,"switch",q.roomCode);
    assert.equal(interact(g,p,true)?.kind,"switch",q.roomCode);
    assert.equal(g.hospital.lights[q.roomCode],true);
  }
  assert.deepEqual(Object.keys(g.hospital.lights).sort(),switches.map(s=>s.roomCode).sort());
  const q=switches[2];
  at(hunter,q);hunter.active=true;hunter.delay=0;hunter.yaw=0;
  assert.equal(ghostInteraction(g,hunter)?.kind,"switch");
  assert.equal(beginGhostInteraction(g,hunter,true),true);
  assert.equal(g.hospital.lights[q.roomCode],false);
  for(const s of switches.filter(s=>s!==q))assert.equal(g.hospital.lights[s.roomCode],true);
});
test("a hiding actor moves below a real bed or vehicle and emerges to a free tile without leaking its position",()=>{
  for(const type of ["bed","car"]){
    const g=make(),p=g.players[0],other=g.players[1],hunter=g.ghost;
    const q=levels.flatMap(f=>hospitalPlans[f].spots).find(s=>s.kind==="hide"&&s.shelter?.kind===type);
    assert.ok(q,type);
    const box=hospitalPlans[q.floor].props.find(r=>r.kind===type&&r.x===q.shelter.x&&r.z===q.shelter.z);
    assert.ok(box,type);
    at(p,q);p.yaw=0;
    assert.equal(actionAt(g,p)?.kind,"hide",type);
    assert.equal(interact(g,p,true)?.kind,"hide");
    assert.equal(p.hospitalHide.phase,"enter");assert.equal(p.hidden,0);
    advance(g,p.hospitalHide.duration+.025);
    assert.equal(p.hidden,q.id);
    assert.equal(p.x,box.x);assert.equal(p.z,box.z);
    assert.ok(p.hospitalHide.eye<.40);
    assert.deepEqual(stateFor(g,2).players[0],{hidden:true});
    assert.ok(hospitalClear(p.hospitalHide.exit.x,p.hospitalHide.exit.z,q.floor,g));
    at(other,q);
    assert.equal(interact(g,other,true),undefined);
    step(g,{0:input({use:true})},.025);
    assert.equal(p.hidden,0);assert.equal(p.hospitalHide.phase,"exit");
    advance(g,p.hospitalHide.duration+.025);
    assert.equal(p.hospitalHide,undefined);
    assert.ok(hospitalClear(p.x,p.z,p.floor,g));
    // Searching a shelter ejects the hidden actor at the same real exit.
    at(p,q);interact(g,p,true);advance(g,p.hospitalHide.duration+.025);assert.equal(p.hidden,q.id);
    at(hunter,q);hunter.active=true;hunter.delay=0;hunter.yaw=ghostAim(hunter,q);
    assert.equal(beginGhostInteraction(g,hunter,true),true);
    assert.ok(hunter.wardrobeSearch);
    tickGhostInteraction(g,hunter,1.3);
    assert.equal(p.hidden,0);assert.equal(p.hospitalHide.phase,"exit");
    advance(g,p.hospitalHide.duration+.025);
    assert.equal(p.hospitalHide,undefined);
    assert.ok(hospitalClear(p.x,p.z,p.floor,g));
  }
});

test("all rear and side leaves can be reached and opened from both sides",()=>{
 const g=make(),p=g.players[0];
 let count=0;
 for(const floor of levels)for(const d of hospitalPlan(g.hospital,floor).doors.filter(q=>q.kind==="room")){
   for(const side of sides){
    g.hospital.closed[d.id]=true;
    at(p,approach(d,side));
    const a=hospitalDoorApproach(g,p,d);
    assert.ok(a,d.id+" side "+side);
    assert.ok(hospitalClear(a.x,a.z,floor,g),d.id);
    at(p,a);p.yaw=humanAim(a,d);
    assert.equal(toggleHospitalDoor(g,p,d.id),true,d.id);
    assert.equal(g.hospital.closed[d.id],false,d.id);
    count++;
   }
 }
 assert.equal(count,2*levels.reduce((sum,f)=>sum+hospitalPlan(g.hospital,f).doors.filter(d=>d.kind==="room").length,0));
});
test("both host AI roles open a closed leaf when their actual path requires it",()=>{
 const r=hospitalPlans[F1].rooms[3],d=hospitalPlans[F1].doors.find(q=>q.id===r.doors[0]);
 const g=newGame([0],{map:"hospital",questEnabled:false,ghostSlot:2,botSlots:[0]}),p=g.players[0];
 at(p,r.entry);g.hospital.chapter=1;g.hospital.closed[d.id]=true;
 assert.ok(hospitalWaypoint(p,r.station,g));
 for(let i=0;i<700&&!g.fuses[0].taken;i++)step(g,{},.025);
 assert.equal(g.fuses[0].taken,true);
 assert.equal(g.hospital.closed[d.id],false);
 const h=newGame([0],{map:"hospital"}),hunter=h.ghost;
 at(hunter,r.entry);Object.assign(hunter,{active:true,delay:0,roam:{...r.station},roamClock:30});
 h.hospital.closed[d.id]=true;
 for(let i=0;i<30;i++)hospitalHunt(h,[],.025,1);
 assert.equal(h.hospital.closed[d.id],false);
 assert.ok(r.dir*(hunter.z-r.front)>0);
});
