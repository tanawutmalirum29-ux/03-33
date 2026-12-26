import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,RULES} from "../src/game.js";
import {bedroomDepth,bedroomWidth,rooms,plans,doors,sites,drawers,hides,cameras} from "../src/dorm-plan.js";
import {dormClear,dormSight,dormRoute,nextTurn} from "../src/dorm-path.js";

const fixture=()=>{
  const g=newGame([0],{dormV2:true,spawnRandom:()=>.38});
  // Geometry-only walkthrough: this is deliberately not a hunt/balance run.
  g.ghost.wakeRemaining=5000;
  return g;
};
const inside=(p,r)=>Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2;

test("V2 keeps 46 rooms, 24 private rooms measuring 5.5 × 4 m and accessible en-suites",()=>{
  const g=fixture(),p=g.players[0];
  const bedrooms=[...rooms.values()].filter(r=>Number.isInteger(r.id));
  assert.equal(rooms.size,46);
  assert.equal(bedrooms.length,24);
  assert.equal(doors.length,24);
  assert.equal(hides.length,43);
  assert.equal(drawers.length,84);
  assert.equal(cameras.length,12);
  const lock=doors.find(d=>d.number===312);
  assert.equal(dormClear(g,lock.x,lock.z,lock.floor),false);
  assert.equal(dormRoute(g,p,sites[312].stand).length,0);
  g.dorm.done.push("unlock","fireKey");
  assert.ok(dormClear(g,lock.x,lock.z,lock.floor));
  for(const r of bedrooms){
    assert.deepEqual([r.w,r.d],[bedroomDepth,bedroomWidth]);
    assert.deepEqual([r.w,r.d],[5.5,4]);
    const b=r.bathroom;
    assert.equal(b.w,2.4);
    assert.equal(b.d,1.95);
    assert.ok(inside(b,r)&&inside(b.stand,b),String(r.id));
    assert.ok(dormClear(g,b.stand.x,b.stand.z,r.floor),String(r.id));
    assert.ok(dormRoute(g,p,b.stand).length,String(r.id));
    for(const kind of ["toilet","bathroom-sink","shower"]){
      const props=plans[r.floor].props.filter(q=>q.kind===kind&&q.room===r.id);
      assert.equal(props.length,1);
      assert.ok(inside(props[0],b),String(r.id)+":"+kind);
      assert.equal(dormClear(g,props[0].x,props[0].z,r.floor),kind==="shower");
    }
    const d=doors.find(d=>d.number===r.id);
    assert.ok(d.d>1.2);
    const outside={floor:r.floor,x:d.x-d.side*.52,z:d.z,v2:true};
    const inward={floor:r.floor,x:d.x+d.side*.52,z:d.z,v2:true};
    assert.ok(dormClear(g,outside.x,outside.z,outside.floor));
    assert.ok(dormClear(g,inward.x,inward.z,inward.floor));
    assert.ok(dormSight(g,outside,inward),String(r.id));
  }
  for(const q of Object.values(sites)){
    assert.ok(dormClear(g,q.stand.x,q.stand.z,q.floor),String(q.id));
    assert.ok(dormRoute(g,p,q.stand).length,String(q.id));
    assert.ok(dormSight(g,q.stand,q),String(q.id));
  }
  assert.ok(dormClear(g,-13.9,4,3)); // 304–305 breach remains open.
  assert.equal(dormClear(g,-13.9,4,2),false);
});

// Walk every named room and all 24 bathrooms back-to-back via actual game
// movement/collision. No coordinate teleportation or per-room state reset.
test("continuous V2 walkthrough visits all 46 rooms and 24 en-suites without clipping",()=>{
  const g=fixture(),p=g.players[0],dt=.025;
  g.dorm.done.push("unlock","fireKey");
  const goals=[];
  for(const floor of [1,2,3,4])for(const r of plans[floor].rooms){
    goals.push([String(r.id),sites[r.id]?.stand??{floor,x:r.x,z:r.z+.5,v2:true}]);
    if(r.bathroom)goals.push(["bath "+r.id,r.bathroom.stand]);
  }
  assert.equal(goals.length,70);
  for(const [label,q] of goals){
    const reached=()=>p.floor===q.floor&&Math.hypot(p.x-q.x,p.z-q.z)<=.35;
    for(let i=0;i<2000&&!reached();i++){
      const at=nextTurn(g,p,q);
      assert.ok(at,"missing route "+label);
      const d=Math.hypot(p.x-at.x,p.z-at.z);
      step(g,{0:{yaw:Math.atan2(p.x-at.x,p.z-at.z),pitch:0,forward:Math.min(1,d/(RULES.walk*dt)),right:0}},dt);
      assert.ok(dormClear(g,p.x,p.z,p.floor),"clipping at "+label);
    }
    assert.ok(reached(),"stuck en route to "+label);
  }
});
