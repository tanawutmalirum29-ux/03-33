import test from "node:test";
import assert from "node:assert/strict";
import { hospitalPlans, hospitalPlan, levels, outlines, insideHospital, hospitalClear, B,F1,F2,ROOF, elevation, closedDoors } from "../src/hospital-plan.js";
import { hospitalWaypoint } from "../src/hospital-bot.js";
import { newGame, step } from "../src/game.js";
import { chapters, escapePlans, hospitalTravel } from "../src/hospital.js";
import { hospitalPassable, distance } from "../src/floor.js";
import { height } from "../src/stairs.js";
import {walkStair} from "./hospital-stairs-walk-fixture.js";

const eps=.03;
const aabb=(a,b)=>Math.min(a.x+a.w/2,b.x+b.w/2)-Math.max(a.x-a.w/2,b.x-b.w/2)>eps&&
  Math.min(a.z+a.d/2,b.z+b.d/2)-Math.max(a.z-a.d/2,b.z-b.d/2)>eps;
const contains=({x,z},points)=>{
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [a,b]=points[i],[c,d]=points[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
  }
  return inside;
};
const rectangleCorners=a=>[-1,1].flatMap(i=>[-1,1].map(j=>({x:a.x+i*a.w/2,z:a.z+j*a.d/2})));
const label=a=>a.code??a.kind??JSON.stringify([a.x,a.z]);

// Separating axes of one axis-aligned prop and one potentially rotated
// thin wall. A small tolerance accepts intentional touching boundaries,
// but never a bed, machine or stair protruding through the room wall.
function propWallOverlap(p,w){
  const c=w.cos??1,s=w.sin??0,dx=p.x-w.x,dz=p.z-w.z;
  const px=p.w/2,pz=p.d/2,wx=w.w/2,wz=w.d/2;
  return Math.abs(dx*c+dz*s)<wx+px*Math.abs(c)+pz*Math.abs(s)-eps&&
    Math.abs(-dx*s+dz*c)<wz+px*Math.abs(s)+pz*Math.abs(c)-eps&&
    Math.abs(dx)<px+wx*Math.abs(c)+wz*Math.abs(s)-eps&&
    Math.abs(dz)<pz+wx*Math.abs(s)+wz*Math.abs(c)-eps;
}
const wallKey=w=>[w.x,w.z,w.w,w.d,w.angle??0,!!w.edge,!!w.fence,!!w.window,!!w.cover]
  .map(v=>typeof v==="number"?v.toFixed(5):v).join(":");

test("all 134 unique room footprints fit their own building outline, with no two-axis overlap or furniture interpenetration",()=>{
  const ids=new Set();
  for(const floor of levels){
    const {rooms,props,walls}=hospitalPlans[floor];
    for(const [i,r] of rooms.entries()){
      assert.ok(!ids.has(r.code),r.code);
      ids.add(r.code);
      assert.ok(rectangleCorners(r).every(p=>contains(p,outlines[floor])),r.code+" outside building");
      for(const other of rooms.slice(i+1))assert.ok(!aabb(r,other),r.code+" overlaps "+other.code);
      for(const p of props.filter(p=>p.kind==="stairwell"||p.kind==="lift"))
        assert.ok(!aabb(r,p),r.code+" overlaps "+p.kind);
    }
    for(const [i,p] of props.entries()){
      // Ramps straddle the ceiling slab by design. Exterior props on F1
      // use the larger playable grounds rather than the inner building rim.
      if(p.kind!=="ramp")
        assert.ok(rectangleCorners(p).every(q=>insideHospital({...q,floor})),label(p)+" outside playable floor "+floor);
      for(const other of props.slice(i+1))assert.ok(!aabb(p,other),label(p)+" overlaps "+label(other)+" floor "+floor);
      for(const w of walls)assert.ok(!propWallOverlap(p,w),label(p)+" penetrates wall "+label(w)+" floor "+floor);
    }
    assert.equal(new Set(walls.map(wallKey)).size,walls.length,"coincident wall mesh at "+floor);
  }
  assert.equal(ids.size,134);
});

test("the authored paired room passages really connect both sides without furniture blocking the opening",()=>{
  const game=newGame([0],{map:"hospital"});
  const pairs=[];
  for(const floor of [F1,F2]){
    const rooms=hospitalPlans[floor].rooms;
    for(const [i,r] of rooms.entries())for(const other of rooms.slice(i+1)){
      const link=r.links.find(a=>other.links.some(b=>Math.hypot(a.x-b.x,a.z-b.z)<1e-6));
      if(!link)continue;
      assert.ok(hospitalPassable(r.spawn,link,closedDoors(game,floor)),r.code);
      assert.ok(hospitalPassable(link,other.spawn,closedDoors(game,floor)),other.code);
      assert.ok(hospitalPassable(other.spawn,link,closedDoors(game,floor)),other.code);
      assert.ok(hospitalPassable(link,r.spawn,closedDoors(game,floor)),r.code);
      pairs.push([r.code,other.code]);
    }
  }
  assert.deepEqual(pairs,[
    ["F1-032","F1-033"],["F1-042","F1-043"],
    ["F2-043","F2-044"]
  ]);
});

test("every room entrance, spawn, warp, mission station, utility and port has a complete body-clear walking route",()=>{
  const game=newGame([0,1,2,3,4,5,6,7],{map:"hospital"});
  for(const p of [...Object.values(game.players),game.ghost,...game.drops])assert.ok(hospitalClear(p.x,p.z,p.floor,game),"initial position");
  let total=0;
  for(const floor of levels){
    const plan=hospitalPlan(game.hospital,floor);
    const points=new Map();
    const add=(p,name)=>points.set(p.x+":"+p.z,{...p,floor,label:name});
    for(const r of plan.rooms){
      for(const [name,p] of Object.entries({entry:r.entry,spawn:r.spawn,warp:r.warp,station:r.station}))
        add(p,r.code+" "+name);
      for(const p of r.links)add(p,r.code+" link");
      for(const p of r.hides)add(p,r.code+" hide");
    }
    for(const p of plan.spots)add(p,"utility "+p.kind+" "+p.id);
    for(const p of plan.ports)add(p,"port "+p.kind);
    for(const f of levels)for(const port of hospitalPlan(game.hospital,f).ports)if(port.end?.floor===floor)add(port.end,"arrival "+port.kind);
    for(const p of [...chapters.flat(),...escapePlans.flatMap(p=>[p.key,p.exit])].filter(p=>p.floor===floor))
      add(p,"chapter "+p.title);
    for(const target of points.values()){
      const from={x:0,z:0,floor};
      const show=floor+" "+target.label+" ("+target.x+","+target.z+")";
      assert.ok(hospitalClear(target.x,target.z,floor,game),"blocked destination "+show);
      let n=0;
      for(;distance(from,target)>1e-6&&n<100;n++){
        const next=hospitalWaypoint(from,target,game);
        assert.ok(next,"no complete route "+show);
        const leg=Math.hypot(next.x-from.x,next.z-from.z);
        assert.ok(leg>1e-6,"no progress "+show);
        assert.ok(hospitalPassable(from,next,closedDoors(game,floor)),"blocked leg "+show);
        const samples=Math.ceil(leg*4);
        for(let i=0;i<=samples;i++){
          const t=i/samples,x=from.x+(next.x-from.x)*t,z=from.z+(next.z-from.z)*t;
          assert.ok(hospitalClear(x,z,floor,game),"walking through barrier "+show);
        }
        Object.assign(from,{x:next.x,z:next.z});
      }
      assert.ok(n<100,"path failed to arrive at "+show);
      total++;
    }
  }
  assert.ok(total>=790,"must exercise all room points and all landings");
});

const idle=(more={})=>({yaw:0,pitch:0,forward:0,right:0,...more});

test("every authored stair landing sends a human and a controlled ghost to the opposite landing through the intermediate elevation",()=>{
  let count=0;
  for(const floor of levels)for(const port of hospitalPlans[floor].ports.filter(p=>p.kind==="stairs")){
    for(const actorSlot of [0,1]){
      const game=newGame([0,1],{map:"hospital",ghostSlot:1}),actor=actorSlot?game.ghost:game.players[0];
      game.ghost.active=true;game.ghost.delay=0;
      Object.assign(actor,{x:port.x,z:port.z,floor});
      assert.notEqual(hospitalTravel(game,actor)?.kind,"stairs");
      walkStair(game,actor,actorSlot,port,{reverse:true});
      walkStair(game,actor,actorSlot,port);
      assert.equal(actor.floor,port.to);
      assert.ok(hospitalClear(actor.x,actor.z,actor.floor,game));
      count++;
    }
  }
  assert.equal(count,48);
});

test("each room code resolves to a collision-safe Blackout arrival through actual host input",()=>{
  let count=0;
  const active=newGame([0],{map:"hospital"}).hospital;
  for(const floor of levels)for(const r of hospitalPlan(active,floor).rooms){
    const game=newGame([0,1],{map:"hospital",ghostSlot:1,ghostType:"blackout"});
    const g=game.ghost;
    // Keep the sole survivor far from arrival points so warp's legitimate
    // three-metre player exclusion cannot mask a geometry failure.
    Object.assign(game.players[0],{x:0,z:55,floor:F1});
    g.active=true;g.skillLock=0;g.delay=0;
    step(game,{1:idle({use:"warp:"+r.code})},.025);
    assert.equal(g.floor,floor,r.code);
    assert.equal(g.warpWait,45,r.code);
    assert.ok(hospitalClear(g.x,g.z,floor,game),r.code);
    assert.ok([r.warp,r.spawn,r.station].some(p=>distance(g,p)<1e-8),r.code);
    count++;
  }
  assert.equal(count,124);
});

test("the ten boarded ward rooms reject actual host Blackout warp input",()=>{
 const game=newGame([0,1],{map:"hospital",ghostSlot:1,ghostType:"blackout"}),g=game.ghost;
 Object.assign(g,{active:true,skillLock:0,delay:0});
 const raw=hospitalPlans[F2].rooms.filter(r=>!hospitalPlan(game.hospital,F2).rooms.some(q=>q.code===r.code));
 assert.equal(raw.length,10);
 for(const r of raw){
   const before={x:g.x,z:g.z,floor:g.floor};
   step(game,{1:idle({use:"warp:"+r.code})},.025);
   assert.deepEqual({x:g.x,z:g.z,floor:g.floor},before,r.code);
   assert(!g.warpWait,r.code);
 }
});
