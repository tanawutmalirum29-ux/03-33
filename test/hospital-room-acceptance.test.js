import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,removePlayer} from "../src/game.js";
import {actionAt} from "../src/story.js";
import {hospitalPlans,hospitalPlan,levels,hospitalClear,closedDoors,F1,F2,B} from "../src/hospital-plan.js";
import {hospitalAction,hospitalQuestSpecs,hospitalEscapePlans,caseTotal,currentTasks,hospitalTravel,startTravel} from "../src/hospital.js";
import {hospitalPassable,sight} from "../src/floor.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";
import {questView,questBotRequest} from "../src/quest-work.js";

const dt=.05,neutral=use=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use});
const put=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const fixture=(n=1)=>newGame(Array.from({length:n},(_,i)=>i),{map:"hospital",questEnabled:true,ghostSlot:9,spawnRandom:()=>.5});
function seededFixture(seed,n=1){
  const old=Math.random;let x=seed;
  Math.random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
  try{return fixture(n);}finally{Math.random=old;}
}
const walkable=(g,q)=>hospitalClear(q.x,q.z,q.floor,g);
const reachable=(g,q)=>{
  const p={x:0,z:0,floor:q.floor};
  for(let i=0;i<120;i++){
    if(Math.hypot(p.x-q.x,p.z-q.z)<1e-6)return true;
    const next=hospitalWaypoint(p,q,g);
    if(!next||Math.hypot(p.x-next.x,p.z-next.z)<1e-6||!hospitalPassable(p,next,closedDoors(g,q.floor)))return false;
    Object.assign(p,next);
  }
  return false;
};

// Coordinate fixtures are intentionally separate from ordinary gameplay
// simulation. Test the prompt returned by the live host, not just that the
// point is inside a room. A switch behind furniture would fail this audit.
test("each authored utility has an approachable context action, not merely a decorative marker",()=>{
  const g=seededFixture(2),p=g.players[0];g.installed=2;p.lives=1;
  const totals={};
  for(const f of levels)for(const q of hospitalPlan(g.hospital,f).spots){
    if(q.kind==="supply"&&q.id%2===0||q.kind==="heal"){
      if(!g.firstAid.points.includes("hospital:"+q.id)){put(p,q);assert.notEqual(hospitalAction(g,p)?.point?.id,q.id,"unselected finite medkit cache unavailable");continue;}
    }
    totals[q.kind]=(totals[q.kind]||0)+1;
    let found=false;
    outer:for(const r of [0,.2,.4,.6,.8,1,1.2])for(let i=0;i<16;i++){
      const a=i*Math.PI/8,at={x:q.x+Math.sin(a)*r,z:q.z+Math.cos(a)*r,floor:f};
      if(!walkable(g,at)||!sight(at,q,g))continue;
      put(p,at);p.yaw=a;
      const a0=hospitalAction(g,p);
      if(a0?.kind===q.kind&&(q.kind==="door"?a0.point?.door===q.door:a0.point?.id===q.id)){found=true;break outer;}
    }
    assert.ok(found,JSON.stringify(q));
  }
  assert.equal(totals.switch,124);
  assert.equal(totals.hide,135);
  assert.equal(totals.door,150);
  assert.ok(totals.supply>=14);
});

test("a locked randomized escape station cannot steal an ordinary nearby ward supply prompt",()=>{
  const g=seededFixture(2),p=g.players[0],route=hospitalEscapePlans(g.hospital)[2];
  assert.equal(route.prep[0].name,"เก็บของ 3");
  // The old collocated supply (11200) was a replacement flashlight and
  // is deliberately retired. Verify it cannot mask the locked route.
  const retired=hospitalPlans[F1].spots.find(q=>q.kind==="supply"&&q.id===11200);
  assert.ok(retired);put(p,retired);
  assert.notEqual(hospitalAction(g,p)?.point?.id,retired.id);
  const supply=hospitalPlans[F1].spots.find(q=>q.kind==="supply"&&q.id%2===1);
  assert.ok(supply);const before=g.hospital.log.length;
  let approach=null;
  outer:for(const r of [0,.2,.4,.6,.8,1,1.2])for(let i=0;i<16;i++){
    const a=i*Math.PI/8,at={x:supply.x+Math.sin(a)*r,z:supply.z+Math.cos(a)*r,floor:F1};
    if(!walkable(g,at)||!sight(at,supply,g))continue;
    put(p,at);if(hospitalAction(g,p)?.point?.id===supply.id){approach=at;break outer;}
  }
  assert.ok(approach);step(g,{0:neutral(true)},dt);
  assert.ok(g.hospital.used.includes(supply.id));
  assert.equal(g.hospital.log.length,before);
  assert.deepEqual(g.hospital.routeProgress,{});
  assert.equal(g.result,"");
  put(p,route.prep[0]);assert.equal(hospitalAction(g,p)?.kind,"locked");
});

test("all 144 authored route search combinations preserve access to every supply while all exits remain locked",()=>{
  const choices=Array.from({length:4},()=>new Set());
  for(let seed=1;seed<=600;seed++){
    const g=seededFixture(seed);
    for(const [i,route] of hospitalEscapePlans(g.hospital).entries())choices[i].add(route.prep[0].id);
  }
  assert.deepEqual(choices.map(x=>x.size),[4,3,4,3]);
  // Each row is composed entirely of authentic per-route random choices;
  // no quest is completed to force the expected result.
  const combos=choices.reduce((all,options)=>all.flatMap(row=>[...options].map(id=>[...row,id])),[[]]);
  assert.equal(combos.length,144);
  let tested=0;
  for(const ids of combos){
    const g=seededFixture(2),p=g.players[0];g.hospital.routeSearchRooms=ids;g.installed=2;p.lives=1;
    for(const f of levels)for(const q of hospitalPlan(g.hospital,f).spots.filter(x=>x.kind==="supply"&&x.id%2===1)){
      let found=false;
      outer:for(const r of [0,.2,.4,.6,.8,1,1.2])for(let i=0;i<16;i++){
        const a=i*Math.PI/8,at={x:q.x+Math.sin(a)*r,z:q.z+Math.cos(a)*r,floor:f};
        if(!walkable(g,at)||!sight(at,q,g))continue;
        put(p,at);p.yaw=a;
        const act=hospitalAction(g,p);
        if(act?.kind==="supply"&&act.point?.id===q.id){found=true;break outer;}
      }
      assert.ok(found,JSON.stringify({ids,id:q.id}));tested++;
    }
    for(const route of hospitalEscapePlans(g.hospital)){
      put(p,route.exit);
      assert.equal(hospitalAction(g,p)?.kind,"locked",route.name);
    }
  }
  assert.equal(tested,144*14);
});

test("randomized investigation and exit stations remain body-clear and connected in actual map navigation",()=>{
  const targets=new Map(),variants=new Set(),old=Math.random;
  for(let seed=1;seed<=120;seed++){
    let x=seed;
    Math.random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
    try{
      const g=fixture(8),h=g.hospital;
      variants.add(JSON.stringify([h.fuseRooms,h.routeSearchRooms]));
      for(const q of hospitalQuestSpecs(g))targets.set([q.floor,q.x,q.z].join(","),q);
    }finally{Math.random=old;}
  }
  assert.ok(variants.size>=20,"must vary actual authored choices, not only one seed");
  assert.ok(targets.size>=70);
  const g=fixture(8);
  for(const q of targets.values()){
    assert.ok(walkable(g,q),q.title);
    assert.ok(reachable(g,q),q.title);
  }
});

test("three ground controls have tangible collision footprints, but the four original escape terminals remain approachable and gated",()=>{
  const g=fixture(),p=g.players[0];
  for(const [i,plan] of hospitalEscapePlans(g.hospital).entries()){
    const q=plan.exit,controls=hospitalPlans[q.floor].props.filter(x=>x.kind==="exitControl"&&x.route===i);
    assert.ok(walkable(g,q)&&reachable(g,q),plan.name);
    put(p,q);
    assert.equal(hospitalAction(g,p)?.kind,"locked");
    step(g,{0:neutral(true)},dt);assert.equal(g.result,"");
    if(i===3){assert.equal(controls.length,0,"flare/landing pad stays clear");continue;}
    assert.equal(controls.length,1);
    const control=controls[0];
    assert.ok(Math.hypot(control.x-q.x,control.z-q.z)<1);
    assert.equal(hospitalClear(control.x,control.z,q.floor,g),false);
  }
});

test("every cab and destination preserves six distinct clear physical interior positions for mixed roles",()=>{
  let count=0;
  for(const floor of levels)for(const destination of levels.filter(f=>f!==floor))for(let car=0;car<4;car++){
    const g=fixture(5);g.installed=2;
    const q={...hospitalPlans[floor].ports.find(p=>p.kind==="lift"&&p.id===car),floor};
    const actors=[...Object.values(g.players),g.ghost];g.ghost.active=true;g.ghost.delay=0;
    g.hospital.cars[car]=floor;g.hospital.liftOpen[car]=true;
    for(const [i,p] of actors.entries()){
      put(p,{...q,x:q.x+[-.8,0,.8][i%3],z:24.7+Math.floor(i/3)*.9});
      assert.equal(hospitalTravel(g,p)?.kind,"lift");assert.equal(hospitalTravel(g,p)?.port?.id,car);
    }
    assert.ok(startTravel(g,actors[0],"lift:"+destination));
    assert.equal(new Set(actors.map(p=>p.transit.end.x+","+p.transit.end.z)).size,6);
    for(const p of actors){assert.equal(walkable(g,p.transit.end),false,"missing car is not a walkable floor");assert.equal(p.transit.end.floor,destination);count++;}
    const duration=actors[0].transit.duration;
    for(let i=0;i<Math.ceil((duration+.15)/dt);i++)step(g,{},dt);
    for(const p of actors){assert.equal(p.floor,destination);assert.equal(p.transit,undefined);assert.ok(walkable(g,p));}
  }
  assert.equal(count,288);
});

function finishQuest(g,p,slot,q){
  put(p,q);step(g,{[slot]:neutral(true)},dt);assert.ok(questView(g,p),q.title);
  for(let i=0;i<2000&&questView(g,p);i++)step(g,{[slot]:neutral(questBotRequest(g,p))},dt);
  assert.equal(questView(g,p),null);
}
test("a real collected fuse survives last-survivor handoff on a stair disconnect and installs without duplication",()=>{
  const g=fixture(2),[a,b]=Object.values(g.players),total=caseTotal(g.hospital);
  // Complete actual chapter checkpoints until the first physical fuse is
  // revealed. No synthetic fuse, chapter index, quest result, or inventory.
  for(let i=0;i<30&&!a.items.some(x=>x.type==="fuse");i++){
    const q=currentTasks(g,a).find(t=>t.kind==="fuse")??currentTasks(g,a)[0];
    assert.ok(q);finishQuest(g,a,0,q);
  }
  const fuse=a.items.find(x=>x.type==="fuse");assert.ok(fuse);
  const port=hospitalPlans[a.floor].ports.find(p=>p.kind==="stairs");
  const origin={...port,floor:a.floor};
  put(a,origin);
  for(let i=0;i<40;i++)step(g,{0:{...neutral(false),yaw:port.dir>0?Math.PI:0,forward:1}},dt);
  assert.ok(!a.transit);
  assert.ok(Math.abs(a.z-port.core.z)>0.1);
  removePlayer(g,0);
  assert.equal(Object.keys(g.players).length,1);
  assert.equal(caseTotal(g.hospital),total);
  const drop=g.drops.find(d=>d.item.id===fuse.id);assert.ok(drop);
  assert.equal(drop.floor,origin.floor);
  assert.ok(walkable(g,drop)&&reachable(g,drop));
  assert.equal(g.drops.filter(d=>d.item.id===fuse.id).length,1);
  const pickup=currentTasks(g,b).find(q=>q.kind==="pickup"&&q.item.id===fuse.id);assert.ok(pickup);
  put(b,drop);step(g,{1:{...neutral(fuse.id),pitch:-1.1}},dt);
  assert.equal(b.items.find(i=>i.id===fuse.id),fuse);
  assert.ok(!g.drops.some(d=>d.item.id===fuse.id));
  const panel=currentTasks(g,b).find(q=>q.kind==="panel");assert.ok(panel);
  finishQuest(g,b,1,panel);
  assert.equal(g.installed,1);assert.ok(!b.items.some(i=>i.id===fuse.id));
  assert.equal(caseTotal(g.hospital),total);
});

test("last survivor inherits completed real checkpoint after a teammate disconnects",()=>{
  const g=fixture(2),[a,b]=Object.values(g.players),total=caseTotal(g.hospital);
  const q=currentTasks(g,a)[0],initialLog=g.hospital.log.length;
  put(a,q);step(g,{0:neutral(true)},dt);
  const opened=questView(g,a);assert.ok(opened);
  for(let i=0;i<1000&&questView(g,a)?.stage===0;i++)step(g,{0:neutral(questBotRequest(g,a))},dt);
  const partial=questView(g,a);assert.ok(partial&&partial.stage>=1);
  assert.equal(g.hospital.log.length,initialLog);
  const oldRequest=questBotRequest(g,a);
  removePlayer(g,0);assert.equal(Object.keys(g.players).length,1);
  assert.equal(caseTotal(g.hospital),total);
  put(b,q);step(g,{1:neutral(true)},dt);
  const resumed=questView(g,b);assert.ok(resumed);
  assert.equal(resumed.id,opened.id);
  assert.equal(resumed.stage,partial.stage);
  assert.notEqual(resumed.nonce,partial.nonce);
  step(g,{1:neutral(oldRequest)},dt);
  assert.equal(g.hospital.log.length,initialLog);
  for(let i=0;i<1500&&questView(g,b);i++)step(g,{1:neutral(questBotRequest(g,b))},dt);
  assert.equal(questView(g,b),null);
  assert.equal(g.hospital.log.length,initialLog+1);
  assert.equal(caseTotal(g.hospital),total);
});
