import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {interact,actionAt} from "../src/story.js";
import {beginGhostInteraction} from "../src/ghost-interact.js";
import {B,F1,hospitalPlans,hospitalFeeds,grounds,hospitalClear,insideHospital,closedDoors} from "../src/hospital-plan.js";
import {hospitalEscapePlans,hospitalAction,escapePlans} from "../src/hospital.js";
import {hospitalAudio} from "../src/hospital-sound.js";
import {parkingShutter} from "../src/quest-motion.js";
import {hospitalPassable} from "../src/floor.js";
import {thirdPersonCamera} from "../src/player-camera.js";
import {spectatorClear,orbitCamera} from "../src/spectator.js";
import {outpatientPaths} from "../src/hospital-outpatients.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";

const plan=hospitalPlans[F1];
const game=()=>newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
const point=(x,z)=>({x,z,floor:F1});
const input=(yaw,forward=0)=>({yaw,pitch:0,forward,right:0,run:false,light:false});
function walk(g,slot,to){
  const p=slot?g.ghost:g.players[0];
  for(let i=0;i<900;i++){
    const dx=p.x-to.x,dz=p.z-to.z,dist=Math.hypot(dx,dz);
    if(dist<.025)return;
    step(g,{[slot]:input(Math.atan2(dx,dz),Math.min(1,dist*8))},.025);
    assert.ok(hospitalClear(p.x,p.z,F1,g)&&p.floor===F1);
  }
  assert.fail(JSON.stringify({slot,x:p.x,z:p.z,to}));
}

test("F1 dimensions, routes, refuges and outpatient equipment match the host rectangles",()=>{
  assert.equal(plan.rooms.length,49);
  assert.equal(plan.doors.length,78);
  assert.equal(plan.doors.filter(q=>q.w<q.d).length,4);
  assert.equal(plan.spots.filter(q=>q.kind==="hide").length,50);
  assert.equal(plan.spots.filter(q=>q.kind==="switch").length,49);
  assert.deepEqual(["stairs","lift","vent","ramp"].map(kind=>plan.ports.filter(q=>q.kind===kind).length),[8,4,8,2]);
  assert.equal(new Set(plan.ports.filter(q=>q.core).map(q=>q.core.id)).size,4);
  assert.equal(plan.props.filter(p=>p.model==="dining").length,4);
  assert.equal(plan.props.filter(p=>p.model==="openLeaf").length,6);
  const g=game();
  for(const [i,r] of plan.rooms.entries()){
    assert.equal(r.code,"F1-"+String(i+1).padStart(3,"0"));
    const parts=plan.props.filter(p=>p.roomName===r.name);
    assert(parts.every(p=>p.model));
    assert.equal(parts.find(p=>p.kind==="station").model,"desk"+(i+1));
    for(const p of parts){
      assert(Math.abs(p.x-r.x)+p.w/2<=r.w/2-.08&&Math.abs(p.z-r.z)+p.d/2<=r.d/2-.08,r.code+" "+p.model);
      for(const q of parts)if(p!==q)
        assert(Math.abs(p.x-q.x)>=(p.w+q.w)/2||Math.abs(p.z-q.z)>=(p.d+q.d)/2,r.code+" "+p.model+" "+q.model);
    }
    for(const h of r.hides){
      const s=h.shelter;
      if(s.kind==="curtain")assert(plan.devices.some(q=>q.kind===s.kind&&Math.hypot(q.x-s.x,q.z-s.z)<1));
      else assert(parts.some(p=>p.x===s.x&&p.z===s.z&&p.kind===s.kind),r.code);
      assert(hospitalClear(h.x,h.z,F1,g));
    }
  }
  const wc=plan.rooms[28];
  for(let i=0;i<360;i++){
    const a=i*Math.PI/180;
    assert(hospitalClear(wc.x-.2+.75*Math.cos(a),wc.z+.75*Math.sin(a),F1,g));
  }
  const vans=plan.props.filter(p=>p.kind==="ambulance");
  assert.deepEqual(vans.map(q=>[q.x,q.z]),[[-55,-19],[27,47]]);
  assert(plan.spots.every(q=>q.shelter?.kind!=="ambulance"));
  for(const p of vans)assert(!hospitalClear(p.x,p.z,F1,g));
  assert(hospitalClear(-27,47,F1,g));
});

function place(g,slot,at){
  Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
  Object.assign(slot?g.players[0]:g.ghost,{floor:B,x:0,z:0});
  Object.assign(slot?g.ghost:g.players[0],at);
}

test("survivor and hunter cross every F1 entrance, service passage and adjoining door on foot",()=>{
  for(const slot of [0,1]){
    let rear=0,side=0;
    for(const r of plan.rooms){
      const g=game();
      place(g,slot,r.entry);
      const go=(u,v)=>walk(g,slot,point(r.x+u,r.z+r.dir*v));
      if(r.style==="lobby"){go(3.3,6);go(3.3,2);}
      walk(g,slot,r.warp);walk(g,slot,r.spawn);walk(g,slot,r.station);
      const link=r.links[1];
      if(r.style==="lobby"){
        walk(g,slot,r.links[1]);
      }else if(!link){
        walk(g,slot,r.entry);
      }else if(link.x===r.x){
        const turn=r.d/2-.45,u=r.code==="F1-026"?1.27:-1.27;
        go(u,r.d/2-1.83);go(u,turn);go(0,turn);
        walk(g,slot,link);rear++;
      }else{
        const next=plan.rooms.find(q=>q!==r&&q.doors?.includes(r.doors[1]));
        walk(g,slot,r.spawn);walk(g,slot,link);walk(g,slot,next.spawn);walk(g,slot,next.entry);side++;
      }
    }
    assert.deepEqual([rear,side],[25,8]);
  }
});

test("both roles can follow the west stretcher run and walk the front approach",()=>{
  for(const slot of [0,1]){
    const g=game();
    place(g,slot,point(-55,-15.7));
    for(const to of [point(-51.62,-15.7),point(-51.62,-10),point(-42,-10),point(-32,-10),plan.rooms[4].warp,plan.rooms[4].spawn])
      walk(g,slot,to);
    place(g,slot,point(0,50));
    for(const z of [40,29,20,10,6])walk(g,slot,point(0,z));
  }
});

test("F1 door leaves, third-person lens and spectator clear every sampled collision segment",()=>{
  const g=game();
  for(const d of plan.doors){
    const u=d.w<d.d?.44:0,v=u?0:.44;
    const a=point(d.x-u,d.z-v),b=point(d.x+u,d.z+v);
    assert(hospitalPassable(a,b,closedDoors(g,F1)),d.id);
    g.hospital.closed[d.id]=true;
    assert(!hospitalPassable(a,b,closedDoors(g,F1)),d.id);
    delete g.hospital.closed[d.id];
  }
  for(const r of plan.rooms){
    for(const p of [r.entry,r.warp,r.spawn,r.station,...r.hides])for(let i=0;i<24;i++){
      const lens=thirdPersonCamera(g,p,i*Math.PI/12,Math.sin(i)*.44);
      const orbit=orbitCamera(g,p,i*Math.PI/12,-.22);
      for(const {position} of [lens,orbit]){
        assert(spectatorClear(g,position,F1)&&insideHospital({...position,floor:F1}),r.code);
        assert(hospitalPassable(p,position,closedDoors(g,F1)),r.code+" "+i+(position===lens.position?" third":" spectator"));
      }
    }
  }
});

test("F1 has no isolated walkable pockets behind the open stall leaves, worktables or appliances",()=>{
  const g=game(),unit=20;
  // Flood the interior only. Exits cannot stand in for an internal route.
  for(const r of plan.rooms){
    const cells=new Set();
    for(let i=-r.w*unit/2+1;i<r.w*unit/2;i++)for(let j=-r.d*unit/2+1;j<r.d*unit/2;j++){
      if(hospitalClear(r.x+i/unit,r.z+j/unit,F1,g))cells.add(1024*i+j);
    }
    const queue=[0];assert(cells.delete(0));
    for(const n of queue)for(const d of [1,-1,1024,-1024])if(cells.delete(n+d))queue.push(n+d);
    assert.equal(cells.size,0,r.code);
  }
});

test("all 49 switches respond to both roles and the live console still cycles through all eight feeds",()=>{
  const g=game(),p=g.players[0],hunter=g.ghost;
  const switches=plan.spots.filter(q=>q.kind==="switch");
  assert.equal(switches.length,49);
  for(const q of switches){
    Object.assign(p,point(q.x,q.z),{yaw:0});
    assert(hospitalClear(q.x,q.z,F1,g));
    assert.equal(interact(g,p,true)?.kind,"switch",q.roomCode);
    assert.equal(g.hospital.lights[q.roomCode],true);
  }
  const terminal=hospitalPlans[F1].spots.find(q=>q.kind==="camera");
  Object.assign(p,{x:terminal.x,z:terminal.z,floor:F1});
  assert.equal(actionAt(g,p)?.kind,"locked");
  g.installed=2;assert.equal(interact(g,p,true)?.kind,"camera");
  assert.equal(p.monitorTime,15);
  for(const i of hospitalFeeds.keys()){
    assert.equal(p.camera,i);
    const feed=hospitalFeeds[i];
    // The original lobby camera is mounted 2.8 m above a waiting bench.
    assert(insideHospital(feed)&&feed.y===2.8);
    if(i===2)assert(plan.props.some(q=>q.kind==="bench"&&q.x===feed.x&&q.z===feed.z));
    else assert(hospitalClear(feed.x,feed.z,feed.floor,g));
    step(g,{0:{...input(0),channel:1}},.025);
  }
  step(g,{0:{...input(0),use:true}},.025);assert.equal(p.camera,null);
  for(const q of switches){
    Object.assign(hunter,point(q.x,q.z),{yaw:0,active:true,delay:0});
    assert(beginGhostInteraction(g,hunter,true));
    assert.equal(g.hospital.lights[q.roomCode],false);
  }
});

test("F1 perimeter, including both exits, has no body-width leak",()=>{
  const g=game(),outline=grounds;
  for(const [i,[x,z]] of outline.entries()){
    const [u,v]=outline[(i+1)%outline.length],length=Math.hypot(u-x,v-z);
    const samples=Math.ceil(length/.05);
    for(let j=0;j<samples;j++)for(const offset of [-.15,0,.15]){
      const a=x+(u-x)*j/samples-(v-z)*offset/length;
      const b=z+(v-z)*j/samples+(u-x)*offset/length;
      assert(!hospitalClear(a,b,F1,g),"edge "+i+" at "+a+","+b);
    }
  }
});

test("front and ER gates cannot be primed early, and use the host timer for movement and sound",()=>{
  for(const i of [0,1]){
    const g=game(),p=g.players[0],h=g.hospital,route=hospitalEscapePlans(h)[i],wait=escapePlans[i].wait;
    for(const q of [...route.prep,route.exit]){
      Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
      const cart=i===1&&q===route.prep.at(-1);
      assert.equal(hospitalAction(g,p).kind,cart?"push":"locked");
      if(cart)assert(!hospitalClear(-27,1.42,F1,g));
      step(g,{0:{...input(0),use:true}},.025);
      if(cart){
        assert(hospitalClear(-27,1.42,F1,g));
        assert(!hospitalClear(-29.25,1.42,F1,g));
      }
      assert.deepEqual(h.routeProgress,{});assert.deepEqual(h.routeReadyAt,{});
      assert.equal(g.result,"");
    }
    const state={next:Infinity},heard=[],play=(kind,cue)=>heard.push({kind,...cue});
    h.routeReadyAt[i]=h.liftClock+wait;
    assert.equal(parkingShutter(h,wait,i),0);
    completeCaseFixture(h);h.routes=[i];h.routeProgress={[i]:4};
    const start=h.liftClock;
    for(const t of [0,2,3,3.1,6,9,12,14,15,16]){
      h.liftClock=start+t;
      const before=JSON.stringify(g);
      hospitalAudio(g,p,0,t*1000,state,play);
      assert.equal(JSON.stringify(g),before);
      const phase=parkingShutter(h,wait,i);
      assert(t<2.7?phase===0:t>=15?phase===1:phase>0&&phase<1);
      assert.equal(parkingShutter(h,wait,1-i),0);
    }
    assert.deepEqual(heard.map(m=>m.kind),["motor","motor","motor","motor","metal"]);
    assert(heard.every(c=>c.gain>0&&c.at.every(Number.isFinite)));
  }
});

test("every painted OPD path can be walked without passing through furniture or walls",()=>{
  for(const slot of [0,1])for(const [name,path] of Object.entries(outpatientPaths)){
    const g=game();
    place(g,slot,point(...path[0]));
    for(const [x,z] of path){
      assert(hospitalClear(x,z,F1,g),name);
      walk(g,slot,point(x,z));
    }
  }
});

test("F1 optional ward behind a service opening cannot strand a bot en route to the pharmacy",async()=>{
  const {hospitalObjectiveInput}=await import("../src/hospital-bot.js");
  for(const dt of [.025,.05]){
    const g=game(),p=g.players[0];
    place(g,0,point(43.19,9.12));p.items=[];
    const goal={...plan.rooms[3].station,kind:"fuse"};
    const ward=g.drops.find(q=>q.floor===F1&&q.item.type==="ward"&&q.x===42.1&&q.z===5.4);
    assert(ward);
    assert(!hospitalPassable(p,ward,closedDoors(g,F1)));
    for(let j=0;j<12/dt&&Math.hypot(p.x-goal.x,p.z-goal.z)>1.1;j++){
      step(g,{0:hospitalObjectiveInput(g,0,p,goal,dt)},dt);
      assert(hospitalClear(p.x,p.z,F1,g));
    }
    assert(Math.hypot(p.x-goal.x,p.z-goal.z)<1.1);
    assert(g.drops.includes(ward));
    Object.assign(p,point(ward.x,ward.z+.3));
    assert.equal(hospitalObjectiveInput(g,0,p,goal,dt).use,ward.item.id);
  }
});
