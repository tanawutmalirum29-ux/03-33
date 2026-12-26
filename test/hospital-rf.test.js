import test from "node:test";
import assert from "node:assert/strict";
import {newGame,stateFor,step} from "../src/game.js";
import {pad,ROOF,B,hospitalLocation,hospitalPlans,hospitalClear,insideHospital,closedDoors} from "../src/hospital-plan.js";
import {roofLanes,roofPower} from "../src/hospital-roof.js";
import {execFileSync} from "node:child_process";
import {hospitalObjectiveInput,hospitalHunt} from "../src/hospital-bot.js";
import {hospitalHideVisual} from "../src/hospital-hide-motion.js";
import {hospitalAcoustics} from "../src/hospital-sound.js";
import {roofModel} from "../src/hospital-roof-models.js";
import {actionAt,interact} from "../src/story.js";
import {hospitalPassable,sight} from "../src/floor.js";
import {thirdPersonCamera} from "../src/player-camera.js";
import {spectatorClear,orbitCamera} from "../src/spectator.js";

const plan=hospitalPlans[ROOF],dt=.025,PI=Math.PI;
const fixture=()=>newGame([0],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
const point=(x,z)=>({x,z,floor:ROOF});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2-1e-7&&Math.abs(a.z-b.z)<(a.d+b.d)/2-1e-7;
const shut=Object.fromEntries(plan.doors.map(d=>[d.id,true]));
const atDoor=(d,t)=>point(d.x+(d.w<d.d?t:0),d.z+(d.w>d.d?t:0));
function place(g,slot,at){
  Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
  Object.assign(slot?g.players[0]:g.ghost,hospitalPlans[B].rooms[0].spawn);
  return Object.assign(slot?g.ghost:g.players[0],at);
}

test("both RF mast plinths are the actual solid, stop both roles and leave the tuning quest accessible",()=>{
  const masts=plan.props.filter(p=>p.kind==="mast");
  assert.deepEqual(masts.map(p=>[p.x,p.z,p.w,p.d]),[[29,-12,1.8,1.8],[44,-12,1.8,1.8]]);
  for(const p of masts){
    assert(plan.opaque.includes(p)&&!hospitalClear(p.x,p.z,ROOF));
    const boxes=[];
    roofModel({box:(...q)=>boxes.push(q),part:g=>g.dispose()},p);
    assert.deepEqual(boxes[0].slice(0,6),[p.x,.24,p.z,p.w,.48,p.d]);
    assert.equal(boxes.filter(([x,y,z,w,h,d])=>h>5&&Math.abs(x-p.x)+w/2<=p.w/2&&Math.abs(z-p.z)+d/2<=p.d/2).length,4);
  }
  const results=execFileSync(process.execPath,["scripts/check-hospital-rf-masts.mjs"],{encoding:"utf8"}).trim().split("\n").map(JSON.parse);
  assert.equal(results.filter(r=>r.throughOldSite).length,4);
  assert.equal(new Set(results.filter(r=>r.mast).map(r=>[r.slot,r.mast,r.from].join("/"))).size,16);
  assert.equal(results.filter(r=>r.completed==="hospital:chapter:7:1").length,8);
});

test("RF service gallery carries a simultaneous two-survivor and hunter chase",()=>{
  const run=JSON.parse(execFileSync(process.execPath,["scripts/check-hospital-rf-group.mjs"]));
  assert(run.nearest>.46&&run.locked>0&&run.lengths.every(n=>n>27));
});

test("RF fixtures have distinct equipment, service clearance and the correct location code",()=>{
  assert.equal(plan.rooms.length,9);assert.equal(plan.doors.length,15);
  assert.equal(plan.spots.filter(q=>q.kind==="hide").length,3);
  assert.equal(plan.walls.filter(q=>q.cover).length,8);
  const models=new Set();
  for(const r of plan.rooms){
    const own=plan.props.filter(p=>p.roomName===r.name),station=own.find(p=>p.contacts);
    assert.equal(hospitalLocation(r.spawn),r.code+" · "+r.display);
    models.add(station.model);
    for(const c of Object.values(station.contacts)){
      assert(Math.abs((station.z-c.z)*r.dir-station.d/2-.045)<1e-6);
      assert(dist(c,r.station)>.55&&dist(c,r.station)<.77);
    }
    for(const p of own){
      assert(Math.abs(p.x-r.x)+p.w/2<=r.w/2-.085&&Math.abs(p.z-r.z)+p.d/2<=r.d/2-.085,r.code);
      for(const q of [...own,...plan.doors])if(q!==p)assert(!overlaps(p,q),p.model+" "+q.model);
    }
    for(const a of [r.spawn,r.warp])for(let i=0;i<120;i++)
      assert(hospitalClear(a.x+.62*Math.cos(i*PI/60),a.z+.62*Math.sin(i*PI/60),ROOF),r.code);
  }
  assert.equal(models.size,9);
  assert(!roofPower({log:[[2,0],[7,1]]})&&roofPower({log:[[7,0]]}));
});

test("the entire RF landing disc is free of obstacles and the edges stop both controlled roles",()=>{
  for(const b of plan.solid.filter(b=>!b.edge))
    assert(Math.hypot(Math.max(0,Math.abs(b.x-pad.x)-b.w/2),Math.max(0,Math.abs(b.z-pad.z)-b.d/2))>=13.7+.23);
  for(const w of plan.walls.filter(w=>w.edge))for(const slot of [0,1])for(const frac of [-.4,0,.4]){
    const x=w.x+frac*w.w*w.cos,z=w.z+frac*w.w*w.sin;
    const start=point(x-w.sin*.83,z+w.cos*.83);
    assert(hospitalClear(start.x,start.z,ROOF));
    const g=fixture(),p=place(g,slot,start);
    for(let i=0;i<25;i++){
      step(g,{[slot]:{yaw:Math.atan2(-w.sin,w.cos),pitch:0,forward:1,right:0,run:true}},dt);
      assert(insideHospital(p)&&hospitalClear(p.x,p.z,ROOF));
    }
    const gap=(p.z-z)*w.cos-(p.x-x)*w.sin;
    assert(gap>=.38-1e-6&&gap<.57);
  }
});

test("ROOF internal flood at 5 cm leaves no disconnected body tiles, with all room leaves shut",()=>{
  const g=fixture();g.hospital.closed={...shut};
  for(const r of plan.rooms){
    const cells=new Set();
    for(let i=Math.ceil(-r.w*10+1);i<r.w*10;i++)for(let j=Math.ceil(-r.d*10+1);j<r.d*10;j++)
      if(hospitalClear(r.x+i/20,r.z+j/20,ROOF,g))cells.add(i*1024+j);
    const queue=[0];assert(cells.delete(0));
    for(const n of queue)for(const k of [1,-1,1024,-1024])if(cells.delete(n+k))queue.push(n+k);
    assert.equal(cells.size,0,r.code);
  }
});

test("each ROOF door blocks body, voice line and view, both AI controllers open it and cross without a detour",()=>{
  for(const d of plan.doors)for(const s of [-1,1])for(const slot of [0,1]){
    const g=fixture(),p=place(g,slot,atDoor(d,-s*.95)),goal=atDoor(d,s*.94),axis=d.w>d.d?"z":"x";
    g.hospital.closed={...shut,[d.id]:false};
    assert(hospitalPassable(p,goal,closedDoors(g,ROOF))&&sight(p,goal,g),d.id);
    const gain=hospitalAcoustics(g,p,0,goal).gain;
    g.hospital.closed[d.id]=true;
    assert(!sight(p,goal,g)&&!hospitalPassable(p,goal,closedDoors(g,ROOF)));
    assert(hospitalAcoustics(g,p,0,goal).gain<gain);
    if(slot)Object.assign(p,{trail:{...goal,ttl:10},roam:goal,roamClock:20});
    for(let i=0;i<120&&(p[axis]-d[axis])*s<.46;i++){
      if(slot)hospitalHunt(g,[],dt,1);
      else step(g,{0:hospitalObjectiveInput(g,0,p,goal,dt)},dt);
      assert(dist(p,d)<1.45&&hospitalClear(p.x,p.z,ROOF,g),d.id);
    }
    assert((p[axis]-d[axis])*s>=.46&&!g.hospital.closed[d.id],d.id+" "+slot+" "+s);
    assert.equal(Object.values(g.hospital.closed).filter(v=>!v).length,1);
    assert.equal(stateFor(g,slot).hospital.closed[d.id],false);
  }
});

test("ROOF marked routes admit a 96 cm wide trolley and both walking controllers",()=>{
  for(const [id,,points] of roofLanes)for(const slot of [0,1]){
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
        assert(p.floor===ROOF&&!p.transit&&hospitalClear(p.x,p.z,ROOF,g));
      }
      assert(dist(p,target)<.021,id);
    }
  }
});

test("ROOF shoulder and observer views stay within the swept body volume",()=>{
  const g=fixture();
  for(const r of plan.rooms)for(const p of [r.entry,r.warp,r.spawn,r.station,...r.hides,...r.links.slice(1)])for(let i=0;i<24;i++){
    for(const lens of [thirdPersonCamera(g,p,i*Math.PI/12,Math.sin(i)*.44),orbitCamera(g,p,i*Math.PI/12,-.22)]){
      const at=lens.position;
      assert(spectatorClear(g,at,ROOF)&&insideHospital({...at,floor:ROOF})&&hospitalPassable(p,at,closedDoors(g,ROOF)),r.code);
    }
  }
});

test("all ROOF hide cameras enter and return through their own aperture, concealed coordinates stay private",()=>{
  for(const r of plan.rooms)for(const q of r.hides){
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
    assert(!p.hospitalHide&&dist(p,h.exit)<1e-6&&hospitalClear(p.x,p.z,ROOF,g),r.code);
  }
});
