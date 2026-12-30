import test from "node:test";
import {HUMAN_SCALE} from "../src/movement-speeds.js";
import assert from "node:assert/strict";
import {newGame,stateFor,step} from "../src/game.js";
import {F1,F2,B,hospitalPlans,hospitalPlan,hospitalClear,insideHospital,closedDoors} from "../src/hospital-plan.js";
import {routes} from "../src/hospital-inpatients.js";
import {hospitalObjectiveInput,hospitalHunt,hospitalWaypoint} from "../src/hospital-bot.js";
import {hospitalHideVisual} from "../src/hospital-hide-motion.js";
import {hospitalAcoustics} from "../src/hospital-sound.js";
import {hospitalTravel,startTravel,utility} from "../src/hospital.js";
import {actionAt,interact} from "../src/story.js";
import {hospitalPassable,sight} from "../src/floor.js";
import {thirdPersonCamera} from "../src/player-camera.js";
import {spectatorClear,orbitCamera} from "../src/spectator.js";

const plan=hospitalPlans[F2],dt=.025;
const fixture=()=>newGame([0],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
const point=(x,z)=>({x,z,floor:F2});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2-1e-7&&Math.abs(a.z-b.z)<(a.d+b.d)/2-1e-7;
const active=hospitalPlan(fixture().hospital,F2);
const shut=Object.fromEntries(active.doors.map(d=>[d.id,true]));
const atDoor=(d,t)=>point(d.x+(d.w<d.d?t:0),d.z+(d.w>d.d?t:0));
function place(g,slot,at){
  Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
  Object.assign(slot?g.players[0]:g.ghost,hospitalPlans[B].rooms[0].spawn);
  return Object.assign(slot?g.ghost:g.players[0],at);
}

test("F2 room inventory, real refuge count, service doors and non-overlapping equipment",()=>{
  const g=fixture();
  assert.equal(plan.rooms.length,60);assert.equal(plan.doors.length,74);
  assert.equal(plan.spots.filter(q=>q.kind==="hide").length,73);
  assert.equal(plan.spots.filter(q=>q.kind==="switch").length,60);
  for(const [key,r] of plan.rooms.entries()){
    assert.equal(r.code,"F2-"+String(key+1).padStart(3,"0"));
    const own=plan.props.filter(p=>p.roomName===r.name);
    const bedCount=own.filter(p=>p.kind==="bed").length;
    if(r.style==="surgery"||r.style==="bed")assert.equal(bedCount,r.zone==="critical"?2:r.name.startsWith("ผู้ป่วยรวม")?4:1,r.code);
    assert(r.zone&&own.every(q=>q.model));
    if(r.style==="surgery")for(const m of ["theatre","tray","anaesthetic","meds","instruments","scrub"])assert(own.some(p=>p.model===m));
    const desk=own.find(p=>p.kind==="station");
    assert(Math.abs((desk.z-r.station.z)*r.dir-desk.d/2-.74)<1e-6,r.name);
    for(const p of own){
      assert(Math.abs(p.x-r.x)+p.w/2<=r.w/2-.085&&Math.abs(p.z-r.z)+p.d/2<=r.d/2-.085,r.code);
      for(const q of [...own,...plan.devices])if(p!==q)assert(!overlaps(p,q),r.name+" "+p.model+" "+q.model);
    }
    const service=[1,2,8,9,10,11,12,14,17,36,45,46,47].includes(key+1);
    assert.equal(r.doors.length,service||key===42||key===43?2:1,r.code);
    if(service){
      assert(r.service,r.code);
      const passage=plan.doors.find(d=>d.id===r.doors[1]);
      assert(passage.w>passage.d&&Math.abs(passage.z-r.z-r.dir*r.d/2)<1e-6);
      assert.equal(plan.rooms.filter(a=>a.doors.includes(passage.id)).length,1);
    }
    if(r.zone==="wash")for(let i=0;i<360;i++)
      assert(hospitalClear(r.x+.75*Math.cos(i*Math.PI/180),r.z+.75*Math.sin(i*Math.PI/180),F2,g));
  }
  assert.equal(new Set(plan.props.filter(q=>q.model==="theatre").map(q=>q.variant)).size,4);
});

test("F2 internal flood at 5 cm leaves no disconnected body tiles, with all room leaves shut",()=>{
  const g=fixture();g.hospital.closed={...shut};
  for(const r of active.rooms){
    const cells=new Set();
    for(let i=Math.ceil(-r.w*10+1);i<r.w*10;i++)for(let j=Math.ceil(-r.d*10+1);j<r.d*10;j++)
      if(hospitalClear(r.x+i/20,r.z+j/20,F2,g))cells.add(i*1024+j);
    const queue=[0];assert(cells.delete(0));
    for(const n of queue)for(const k of [1,-1,1024,-1024])if(cells.delete(n+k))queue.push(n+k);
    assert.equal(cells.size,0,r.code);
  }
});

test("each F2 door blocks body, voice line and view, both AI controllers open it and cross without a detour",()=>{
  for(const d of active.doors)for(const s of [-1,1])for(const slot of [0,1]){
    const g=fixture(),p=place(g,slot,atDoor(d,-s*.95)),goal=atDoor(d,s*.94),axis=d.w>d.d?"z":"x";
    g.hospital.closed={...shut,[d.id]:false};
    assert(hospitalPassable(p,goal,closedDoors(g,F2))&&sight(p,goal,g),d.id);
    const gain=hospitalAcoustics(g,p,0,goal).gain;
    g.hospital.closed[d.id]=true;
    assert(!sight(p,goal,g)&&!hospitalPassable(p,goal,closedDoors(g,F2)));
    assert(hospitalAcoustics(g,p,0,goal).gain<gain);
    if(slot)Object.assign(p,{trail:{...goal,ttl:10},roam:goal,roamClock:20});
    for(let i=0;i<120&&(p[axis]-d[axis])*s<.46;i++){
      if(slot)hospitalHunt(g,[],dt,1);
      else step(g,{0:hospitalObjectiveInput(g,0,p,goal,dt)},dt);
      assert(dist(p,d)<1.45&&hospitalClear(p.x,p.z,F2,g),d.id);
    }
    assert((p[axis]-d[axis])*s>=.46&&!g.hospital.closed[d.id],d.id+" "+slot+" "+s);
    assert.equal(Object.values(g.hospital.closed).filter(v=>!v).length,1);
    assert.equal(stateFor(g,slot).hospital.closed[d.id],false);
  }
});

test("F2 marked routes admit a 96 cm wide trolley and both walking controllers",()=>{
  for(const {id,points} of routes)for(const slot of [0,1]){
    const g=fixture(),p=place(g,slot,point(...points[0]));
    for(const [x,z] of points.slice(1)){
      const target=point(x,z);
      // Sweep an expanded square envelope by enlarging static footprints
      // by another .25 m on either side in addition to the body radius.
      const expanded=[...plan.props,...plan.devices,...plan.walls.filter(b=>!b.edge)].map(b=>({...b,w:b.w+.5,d:b.d+.5}));
      assert(hospitalPassable(p,target,expanded),id+" "+x+","+z);
      for(let i=0;i<1000&&dist(p,target)>.02;i++){
        const yaw=Math.atan2(p.x-x,p.z-z);
        step(g,{[slot]:{yaw,pitch:0,forward:Math.min(1,dist(p,target)*8),right:0,run:false}},dt);
        assert(p.floor===F2&&!p.transit&&hospitalClear(p.x,p.z,F2,g));
      }
      assert(dist(p,target)<.021,id);
    }
  }
});

test("F2 vent pairs are reciprocal across exactly one partition, with the exit facing away",()=>{
  const vents=plan.ports.filter(q=>q.kind==="vent");
  assert.deepEqual(vents.map(q=>q.name).sort(),["VIP 1","VIP 2","ฆ่าเชื้อ","เวชภัณฑ์"].sort());
  for(const q of vents){
    const mate=vents.find(b=>dist(q.mate,b)<1e-6);
    assert(mate&&mate.dir===-q.dir&&dist(mate.mate,q)<1e-6);
    const dest=plan.rooms.find(r=>r.name===q.name);
    assert(dest.zone!=="isolation");
    assert.equal(plan.walls.filter(w=>Math.abs(w.x-(q.x+mate.x)/2)<.001&&Math.abs(w.z-q.z)<w.d/2).length,1);
    assert((q.end.x-mate.x)*q.dir>0&&Math.abs(q.end.x-dest.x)<dest.w/2);
    const g=fixture(),p=place(g,0,point(q.x,q.z));
    assert(hospitalPassable({...mate,floor:F2},q.end,closedDoors(g,F2)));
    assert(startTravel(g,p,true));
    const duration=5.3/HUMAN_SCALE;assert.equal(p.transit.duration,duration);
    for(let i=0;i<Math.ceil(duration/dt)-1;i++){step(g,{},dt);assert.equal(p.transit.kind,"vent");}
    step(g,{},dt);assert.equal(p.yaw,-q.dir*Math.PI/2);
    assert.equal(hospitalTravel(g,p)?.port,mate);assert(dist(p,q.end)<1e-7);
  }
});

test("F2 shoulder and observer views stay within the swept body volume",()=>{
  const g=fixture();
  for(const r of active.rooms)for(const p of [r.entry,r.warp,r.spawn,r.station,...r.hides,...r.links.slice(1)])for(let i=0;i<24;i++){
    for(const lens of [thirdPersonCamera(g,p,i*Math.PI/12,Math.sin(i)*.44),orbitCamera(g,p,i*Math.PI/12,-.22)]){
      const at=lens.position;
      assert(spectatorClear(g,at,F2)&&insideHospital({...at,floor:F2})&&hospitalPassable(p,at,closedDoors(g,F2)),r.code);
    }
  }
});

test("all F2 hide cameras enter and return through their own aperture, concealed coordinates stay private",()=>{
  for(const r of active.rooms)for(const q of r.hides){
    const g=fixture(),p=place(g,0,point(q.x,q.z)),h=q.shelter;
    assert.equal(actionAt(g,p)?.point?.id,q.id,r.code);
    assert.equal(interact(g,p,true).kind,"hide");
    const sample=()=>{
      const pose=hospitalHideVisual(p.hospitalHide);
      for(const b of plan.props){
        if(Math.abs(b.x-pose.x)>=b.w/2||Math.abs(b.z-pose.z)>=b.d/2)continue;
        assert.equal(b.x,h.x);assert.equal(b.z,h.z);
        if(b.kind==="shelf")assert(Math.abs(pose.z-b.z)<.02&&pose.eye<1.22);
        else assert(Math.abs(pose.x-b.x)<.02&&pose.eye<.5,r.code);
      }
    };
    for(let i=0;i<100&&!p.hidden;i++){sample();step(g,{},dt);}
    assert.equal(p.hidden,q.id);assert.deepEqual(stateFor(g,1).players[0],{hidden:true});
    assert.equal(hospitalHideVisual(p.hospitalHide).eye,h.eye);
    step(g,{0:{yaw:p.yaw,pitch:0,use:true,forward:0,right:0}},dt);
    for(let i=0;i<100&&p.hospitalHide;i++){sample();step(g,{},dt);}
    assert(!p.hospitalHide&&dist(p,h.exit)<1e-6&&hospitalClear(p.x,p.z,F2,g),r.code);
  }
});

test("F2 approach from lift to stair B does not board the adjacent flight",()=>{
  for(const slot of [0,1]){
    const g=fixture(),p=place(g,slot,point(13,22.6));
    const target=plan.ports.find(q=>q.core?.id==="B"&&q.to===F1);
    for(let i=0;i<600&&dist(p,target)>.055;i++){
      const n=hospitalWaypoint(p,target,g);assert(n);
      step(g,{[slot]:{yaw:Math.atan2(p.x-n.x,p.z-n.z),pitch:0,forward:Math.min(1,dist(p,n)*8),right:0,run:true}},dt);
      assert(!p.transit&&p.floor===F2);
    }
    assert(dist(p,target)<.055);assert.notEqual(hospitalTravel(g,p)?.kind,"stairs");
  }
});

test("Full closes ten southern ward rooms without destroying their authored geometry",()=>{
  const g=fixture(),actual=hospitalPlan(g.hospital,F2);
  const closed=plan.rooms.filter(r=>!actual.rooms.some(a=>a.code===r.code));
  assert.equal(plan.rooms.length,60);assert.equal(actual.rooms.length,50);
  assert.deepEqual(closed.map(r=>r.name),Array.from({length:10},(_,i)=>"วอร์ด "+(211+i)));
  for(const r of closed){
    assert(!hospitalClear(r.x,r.z,F2,g),r.code);
    assert(!hospitalClear(r.spawn.x,r.spawn.z,F2,g),r.code);
    for(const q of r.hides){
      assert(!actual.spots.some(s=>s.id===q.id),r.code);
      assert.equal(utility(g,g.players[0],q),false,r.code);
    }
    for(const d of r.doors)assert(!actual.doors.some(s=>s.id===d),r.code);
  }
  for(const r of actual.rooms)assert(hospitalClear(r.spawn.x,r.spawn.z,F2,g),r.code);
});
