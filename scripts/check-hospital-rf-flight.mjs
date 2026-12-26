// After a completed case, walk the full preparation route from F2. No
// assignment to the escape clock, route state or actor after initial setup.
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";
import {F2,ROOF,hospitalPlans,hospitalClear,hospitalStationLabel} from "../src/hospital-plan.js";
import {hospitalEscapePlans,hospitalTaskId,escapeClockWait} from "../src/hospital.js";
import {hospitalAircraftPose,hospitalFlarePose} from "../src/quest-motion.js";
import {questView,questBotRequest} from "../src/quest-work.js";
import {completeCaseFixture} from "../test/hospital-case-fixture.js";
const dt=.025,seen=new Set();
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
for(const seed of [1,185,559]){
  let n=seed,g;
  const real=Math.random;
  try{
    Math.random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
    g=newGame([0],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
  }finally{Math.random=real;}
  const p=g.players[0],h=g.hospital;
  completeCaseFixture(h);g.installed=2;
  const route=hospitalEscapePlans(h)[3];
  seen.add(route.prep[0].id);
  const stair=hospitalPlans[F2].ports.find(q=>q.core?.id==="A"&&q.to===ROOF);
  Object.assign(p,{x:stair.x,z:stair.z,floor:F2});
  const tick=(use=false,yaw=0,forward=0)=>{
    step(g,{0:{use,yaw,pitch:0,right:0,run:true,forward}},dt);
    if(!p.transit)assert(hospitalClear(p.x,p.z,p.floor,g));
  };
  tick(true);assert.equal(p.transit?.kind,"stairs");
  for(let i=0;i<400&&p.transit;i++)tick();
  assert.equal(p.floor,ROOF);
  const journey=[];
  for(const q of [...route.prep,route.exit]){
    let metres=0;
    for(let i=0;dist(p,q)>.03;i++){
      assert(i<2700);
      const a=hospitalWaypoint(p,q,g),prev={x:p.x,z:p.z};assert(a);
      tick(false,Math.atan2(p.x-a.x,p.z-a.z),Math.min(1,dist(p,a)*8));
      assert(!p.transit&&p.floor===ROOF&&!g.result&&dist(prev,p)<.19);
      metres+=dist(prev,p);
    }
    tick(true);
    const id=hospitalTaskId(g,q);assert.equal(questView(g,p)?.id,id);
    for(let i=0;questView(g,p);i++){assert(i<2000);tick(questBotRequest(g,p));}
    if(q.kind==="unlock")assert.equal(h.routeProgress[3],q.phase+1);
    journey.push({id,name:hospitalStationLabel(q),metres:+metres.toFixed(2),at:+h.liftClock.toFixed(3)});
  }
  assert(hospitalFlarePose(h)&&!hospitalAircraftPose(h).landed);
  const wait=h.routeReadyAt[3]-h.liftClock;
  assert(Math.abs(wait-12)<dt);
  tick(true);assert(!g.result);
  while(h.liftClock<h.routeReadyAt[3])tick();
  assert.equal(hospitalAircraftPose(h).door,1);
  assert(escapeClockWait(h)>0);tick(true);assert(!g.result);
  while(escapeClockWait(h)>0){assert(!g.result&&g.elapsedPlay<798);tick();}
  tick(true);
  assert.equal(g.result,"won");assert.equal(h.escapedRoute,3);assert.equal(h.escapedBy,0);
  console.log(JSON.stringify({seed,from:"F2 A",journey,wait,elapsed:g.elapsedPlay,route:h.escapedRoute,result:g.result}));
}
assert.deepEqual([...seen].sort(),[4,5,7]);
