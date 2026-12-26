import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {interact,actionAt} from "../src/story.js";
import {beginGhostInteraction} from "../src/ghost-interact.js";
import {B,F1,hospitalPlans,hospitalFeeds,outlines,hospitalClear,insideHospital,closedDoors,elevation} from "../src/hospital-plan.js";
import {hospitalTravel,startTravel,hospitalEscapePlans,hospitalAction,escapePlans} from "../src/hospital.js";
import {hospitalAudio} from "../src/hospital-sound.js";
import {parkingShutter,questPresentation} from "../src/quest-motion.js";
import {basementControlOffset} from "../src/hospital-basement.js";
import {hospitalPassable,sight} from "../src/floor.js";
import {thirdPersonCamera} from "../src/player-camera.js";
import {spectatorClear,orbitCamera} from "../src/spectator.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";

const plan=hospitalPlans[B];
const game=()=>newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
const point=(x,z)=>({x,z,floor:B});
const input=(yaw,forward=0)=>({yaw,pitch:0,forward,right:0,run:false,light:false});
function walk(g,slot,to){
  const p=slot?g.ghost:g.players[0];
  for(let i=0;i<300;i++){
    const dx=p.x-to.x,dz=p.z-to.z,dist=Math.hypot(dx,dz);
    if(dist<.025)return;
    step(g,{[slot]:input(Math.atan2(dx,dz),Math.min(1,dist*8))},.025);
    assert.ok(hospitalClear(p.x,p.z,B,g)&&p.floor===B);
  }
  assert.fail(JSON.stringify({slot,x:p.x,z:p.z,to}));
}

test("B1 anchors, numbered bays, occupied vehicles and refuge clearances",()=>{
  assert.deepEqual(plan.rooms.map(r=>[r.x,r.z,r.w,r.d]),[
    [-23,-33,10,8],[-36,-33.5,14,9],[-12,-33,8,8],[27,34,12,9],[6,34,6,6],
    [-2,-33,10,8],[10,-33,8,8],[23,-33,14,10],[36,-33.5,11,9],
    ...[-39,-31,-23,-15,-7,15,39].map(x=>[x,34,6,8])
  ]);
  assert.equal(plan.doors.length,21);
  assert.equal(plan.ports.length,10);
  assert.equal(plan.spots.length,61);
  assert.equal(plan.spots.filter(s=>s.kind==="hide").length,19);
  assert.equal(plan.spots.filter(s=>s.shelter?.kind==="car").length,6);
  assert.equal(new Set(plan.bays.map(q=>q.code)).size,112);
  for(const zone of "ABCD")assert.equal(plan.bays.filter(b=>b.zone===zone).length,28);
  const cars=plan.props.filter(p=>["car","ambulance"].includes(p.kind));
  assert.equal(cars.length,78);
  for(const p of cars){
    const q=plan.bays.find(b=>b.x===p.x&&b.z===p.z);
    assert(q&&p.w<=2.65&&p.d<=5.2);
    assert.equal(q.ambulance,p.kind==="ambulance");
    if(q.ambulance)assert.equal(q.code,"B15");
  }
  for(const m of ["washer","dryer"])assert.equal(plan.props.filter(p=>p.model===m).length,2);
  for(const [i,r] of plan.rooms.entries()){
    assert.equal(r.code,"B1-"+String(i+1).padStart(3,"0"));
    assert.deepEqual(r.station,point(r.x,r.z+r.dir*(r.d/2-2.08)));
    assert.deepEqual(r.warp,point(r.x,r.front+r.dir*1.3));
    const physical=plan.props.filter(p=>p.roomName===r.name);
    assert(physical.every(p=>p.model));
    if(i>=14)assert.equal(physical.filter(p=>p.model==="porcelain").length,i===14?2:3);
    for(const q of r.hides.filter(q=>q.shelter.kind==="shelf")){
      assert(physical.some(p=>p.model==="locker"&&p.x===q.shelter.x&&p.z===q.shelter.z));
    }
  }
  for(const p of plan.props.filter(p=>p.kind==="pillar")){
    for(const bay of plan.bays)assert(Math.abs(p.x-bay.x)>1.625||Math.abs(p.z-bay.z)>2.9);
    for(const q of plan.ports)assert(Math.hypot(p.x-q.x,p.z-q.z)>2);
  }
  const g=game();
  for(const d of g.drops.filter(q=>q.floor===B))assert(hospitalClear(d.x,d.z,B,g));
  const guard=plan.walls.filter(q=>q.guard);assert.equal(guard.length,2);
  for(const q of guard){
    assert(!hospitalClear(q.x,q.z,B,g));
    assert(sight(point(q.x,q.z+.4),point(q.x,q.z-.4),g));
  }
});

test("ordinary survivor and hunter movement crosses each front door, all rear passages and each open cubicle",()=>{
  for(const slot of [0,1]){
    for(const r of plan.rooms){
      const g=game(),p=slot?g.ghost:g.players[0];
      Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
      Object.assign(p,r.entry);
      const go=(u,v)=>walk(g,slot,point(r.x+u,r.z+r.dir*v));
      walk(g,slot,r.warp);walk(g,slot,r.spawn);walk(g,slot,r.station);
      if(r.links.length>1){
        const turn=r.d/2-.424;
        go(1.48,r.d/2-2.08);go(1.48,turn);go(0,turn);
        walk(g,slot,r.links[1]);
      }else{
        if(r.id>=14){
          for(const q of plan.props.filter(p=>p.model==="porcelain"&&p.roomName===r.name)){
            walk(g,slot,point(r.x,q.z+.18));
            walk(g,slot,point(r.x+1.52,q.z+.18));
            walk(g,slot,point(r.x,q.z+.18));
          }
        }
        walk(g,slot,r.entry);
      }
    }
  }
});

test("B1 camera sweep, entrances and physical clearance with doors closed and open",()=>{
  const g=game();
  for(const r of plan.rooms){
    for(const id of r.doors){
      const door=plan.doors.find(d=>d.id===id);
      const from=point(door.x,door.z-.44),to=point(door.x,door.z+.44);
      assert(hospitalPassable(from,to,closedDoors(g,B)),id);
      g.hospital.closed[id]=true;
      assert(!hospitalPassable(from,to,closedDoors(g,B)),id);
      delete g.hospital.closed[id];
    }
    for(const p of [r.entry,r.warp,r.spawn,r.station,...r.hides])for(let i=0;i<24;i++){
      const lens=thirdPersonCamera(g,p,i*Math.PI/12,Math.sin(i)*.44);
      assert(spectatorClear(g,lens.position,B),r.code);
      assert(insideHospital({...lens.position,floor:B}),r.code);
      assert(hospitalPassable(p,lens.position,closedDoors(g,B)),r.code);
      const orbit=orbitCamera(g,p,i*Math.PI/12,-.22);
      assert(spectatorClear(g,orbit.position,B)&&hospitalPassable(p,orbit.position,closedDoors(g,B)),r.code);
    }
  }
});

test("B1 has no isolated walkable pockets behind the open stall leaves, worktables or appliances",()=>{
  const g=game(),unit=20;
  // Flood the interior only. Exits cannot stand in for an internal route.
  for(const r of plan.rooms){
    const cells=new Set();
    for(let i=-r.w*unit/2+1;i<r.w*unit/2;i++)for(let j=-r.d*unit/2+1;j<r.d*unit/2;j++){
      if(hospitalClear(r.x+i/unit,r.z+j/unit,B,g))cells.add(1024*i+j);
    }
    const queue=[0];assert(cells.delete(0));
    for(const n of queue)for(const d of [1,-1,1024,-1024])if(cells.delete(n+d))queue.push(n+d);
    assert.equal(cells.size,0,r.code);
  }
});

test("ramp journeys match the deck and both flat landings for humans and ghosts",()=>{
  for(const from of [B,F1])for(const q of hospitalPlans[from].ports.filter(p=>p.kind==="ramp")){
    for(const slot of [0,1]){
      const g=game(),p=slot?g.ghost:g.players[0];
      Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
      Object.assign(p,{x:q.x+.36,z:q.z+Math.sign(q.z)*.42,floor:from});
      assert.equal(hospitalTravel(g,p).kind,"locked");
      assert(!startTravel(g,p,true));
      g.installed=2;assert(startTravel(g,p,true));
      assert.equal(p.transit.duration,5.8);
      for(let i=0;i<232;i++){
        step(g,{},.025);
        if(p.transit){
          const y=elevation(B)+Math.max(0,Math.min(28,p.z+14))/7;
          assert(Math.abs(p.transit.y-y)<1e-7);
          assert(Math.abs(p.x-q.x)<3.2);
        }
      }
      assert.equal(p.floor,q.end.floor);
      assert(!p.transit&&hospitalClear(p.x,p.z,p.floor,g));
    }
  }
});

test("real console edges align with repair poses including shared fuse drawers and keypad",()=>{
  const g=game();
  for(const [i,type,y] of [[0,"fuse",1.39],[1,"generator",1.30],[2,"wires",1.15],[3,"cctv",1.075],
    [4,"documents",1.055],[5,"valve",1.35],[6,"documents",1.055],[7,"pickup",1.055],[9,"radio",1.055],
    ...[9,10,11,12].flatMap(i=>[[i,"pickup",1.055],[i,"safe",1.16]])]){
    const r=plan.rooms[i],q=plan.props.find(p=>p.kind==="station"&&p.roomName===r.name);
    const p={...point(q.x+basementControlOffset(q,type),q.z-r.dir*(q.d/2+.52)),
      questPose:{...r.station,type,progress:.49,phase:"working"}};
    assert(hospitalClear(p.x,p.z,B,g));
    const pose=questPresentation(g,p);
    assert(pose.near&&Math.abs(pose.contact.z-.475)<.001,type);
    assert.equal(pose.contact.y,y);
    assert(Math.abs(Math.cos(pose.yaw)-r.dir)<.001);
  }
});

test("the B1 gate never pre-arms, and its local motor and stop cues follow one clock",()=>{
  const g=game(),p=g.players[0],h=g.hospital,route=hospitalEscapePlans(h)[2],wait=escapePlans[2].wait;
  for(const q of [...route.prep,route.exit]){
    Object.assign(p,point(q.x,q.z),{floor:q.floor});
    assert.equal(hospitalAction(g,p).kind,"locked");
    step(g,{0:{...input(0),use:true}},.025);
    assert.deepEqual(h.routeProgress,{});assert.deepEqual(h.routeReadyAt,{});
    assert.equal(g.result,"");
  }
  assert(!hospitalClear(0,40,B,g)&&!hospitalClear(0,40.2,B,g));
  const state={next:Infinity},heard=[],play=(kind,cue)=>heard.push({kind,...cue});
  h.routeReadyAt[2]=h.liftClock+wait;
  assert.equal(parkingShutter(h,wait),0);
  completeCaseFixture(h);h.routes=[2];h.routeProgress={2:4};
  const start=h.liftClock;
  for(const t of [0,2,3,3.1,6,9,12,14,15,16]){
    h.liftClock=start+t;
    const before=JSON.stringify(g);
    hospitalAudio(g,p,0,t*1000,state,play);
    assert.equal(JSON.stringify(g),before);
    const phase=parkingShutter(h,wait);
    assert(t<2.7?phase===0:t>=15?phase===1:phase>0&&phase<1);
  }
  assert.deepEqual(heard.map(m=>m.kind),["motor","motor","motor","motor","metal"]);
  assert(heard.every(c=>c.gain>0&&c.at.every(Number.isFinite)));
});

test("all B1 light controls respond to both roles and the two powered camera feeds remain on the live console",()=>{
  const g=game(),p=g.players[0],hunter=g.ghost;
  const switches=plan.spots.filter(q=>q.kind==="switch");
  assert.equal(switches.length,16);
  for(const q of switches){
    Object.assign(p,point(q.x,q.z),{yaw:0});
    assert(hospitalClear(q.x,q.z,B,g));
    assert.equal(interact(g,p,true)?.kind,"switch",q.roomCode);
    assert.equal(g.hospital.lights[q.roomCode],true);
  }
  const terminal=hospitalPlans[F1].spots.find(q=>q.kind==="camera");
  Object.assign(p,{x:terminal.x,z:terminal.z,floor:F1});
  assert.equal(actionAt(g,p)?.kind,"locked");
  g.installed=2;assert.equal(interact(g,p,true)?.kind,"camera");
  assert.equal(p.monitorTime,15);
  for(const i of [0,1]){
    assert.equal(p.camera,i);
    const feed=hospitalFeeds[i];
    assert.equal(feed.floor,B);assert(hospitalClear(feed.x,feed.z,B,g));
    step(g,{0:{...input(0),channel:1}},.025);
  }
  step(g,{0:{...input(0),use:true}},.025);assert.equal(p.camera,null);
  for(const q of switches){
    Object.assign(hunter,point(q.x,q.z),{yaw:0,active:true,delay:0});
    assert(beginGhostInteraction(g,hunter,true));
    assert.equal(g.hospital.lights[q.roomCode],false);
  }
});

test("B1 perimeter, including both ramp wings and the exit, has no body-width leak",()=>{
  const g=game(),outline=outlines[B];
  for(const [i,[x,z]] of outline.entries()){
    const [u,v]=outline[(i+1)%outline.length],length=Math.hypot(u-x,v-z);
    const samples=Math.ceil(length/.05);
    for(let j=0;j<samples;j++)for(const offset of [-.15,0,.15]){
      const a=x+(u-x)*j/samples-(v-z)*offset/length;
      const b=z+(v-z)*j/samples+(u-x)*offset/length;
      assert(!hospitalClear(a,b,B,g),"edge "+i+" at "+a+","+b);
    }
  }
});
