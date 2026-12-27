// Static reachability is distinct from a successful playthrough. Use actual
// walkable approach points and production path graphs, never room centroids.
import assert from "node:assert/strict";
import {newGame} from "../src/game.js";
import {scopeIds,scopeName} from "../src/map-scope.js";
import {dormPlan,dormLevelsFor} from "../src/dorm-scope.js";
import {sites} from "../src/dorm-plan.js";
import {dormClear,dormRoute} from "../src/dorm-path.js";
import {dormQuestMarkerStations,dormTraceStations,dormRoutes,dormPages,plannedWork,target,tasks} from "../src/dorm-quests.js";
import {hospitalPlan,hospitalLevelsFor,hospitalClear,F1} from "../src/hospital-plan.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";
import {hospitalDependencyTasks,hospitalEscapePlans,hospitalCaseProgress,hospitalTraceStations} from "../src/hospital.js";
import {roundSpawnPads} from "../src/round-spawn.js";
import {EXIT_OPEN_SECONDS} from "../src/exit-work-rate.js";

const roster=Array.from({length:8},(_,i)=>i);
function summary(g,rooms,hides,doors,stations,required,exits){
  return {map:g.hospital?"hospital":"dorm",profile:scopeName(g.hospital??g.dorm),
    rooms,hides,hidesPerRoom:+(hides/rooms).toFixed(2),doors,stations,spawnPads:roundSpawnPads(g).length,
    required,seconds:g.seconds,exits,openingSeconds:EXIT_OPEN_SECONDS};
}
function dorm(mapScope){
  const g=newGame(roster,{dormV2:true,mapScope}),from=sites["ล็อบบี้"].stand;
  const plans=dormLevelsFor(g.dorm).map(f=>dormPlan(g.dorm,f)),routes=dormRoutes(g);
  const doors=plans.flatMap(p=>p.doors),hides=plans.flatMap(p=>p.hides);
  const check=(p,id)=>{
    assert.ok(p&&dormClear(g,p.x,p.z,p.floor)&&dormRoute(g,from,p).length,"Unreachable dorm "+id);
  };
  // Geometry fixtures for locks. No assertion about actually earning keys.
  if(target(g,"unlock")){
    assert.equal(dormRoute(g,from,sites[312].stand).length,0);
    check(target(g,"unlock").stand,"unlock");
    g.dorm.done.push("unlock");
  }
  if(target(g,"fireKey")){
    check(target(g,"fireKey").stand,"fireKey");
    g.dorm.done.push("fireKey");
  }
  const stations=plans.length===4?dormQuestMarkerStations():dormTraceStations(g.dorm);
  for(const [page] of dormPages(g.dorm))check(sites[page].stand,"page "+page);
  for(const q of stations)check(q.stand,q.id);
  for(const d of doors)check(d,d.number);
  for(const p of roundSpawnPads(g))check(p,JSON.stringify(p));
  for(const id of routes)assert.ok(tasks[id].requires.includes("report")&&tasks[id].requires.includes(id+"Key"));
  return summary(g,Object.values(plans).reduce((n,p)=>n+p.rooms.length,0),hides.length,doors.length,stations.length,plannedWork(g),routes.length);
}
function hospital(mapScope){
  const g=newGame(roster,{map:"hospital",mapScope}),h=g.hospital;
  const levels=hospitalLevelsFor(h),anchors=new Map(),connections=new Map();
  let rooms=0,hides=0,doors=0;
  function check(p,description){
    const anchor=anchors.get(p.floor);
    assert.ok(anchor&&hospitalClear(p.x,p.z,p.floor,g)&&hospitalWaypoint({...anchor},p,g),
      "Unreachable "+mapScope+" "+description+" "+JSON.stringify([p.floor,p.x,p.z]));
  }
  for(const f of levels){
    const plan=hospitalPlan(h,f);
    anchors.set(f,plan.rooms[0].station);
    rooms+=plan.rooms.length;
    hides+=plan.spots.filter(q=>q.kind==="hide").length;
    doors+=plan.doors.length;
    for(const r of plan.rooms){
      check(r.entry,r.code+" entry");
      check(r.station,r.code+" counter");
    }
    for(const q of plan.doors)check(q,q.id);
    for(const q of plan.ports){
      check({...q,floor:f},q.kind);
      if(q.kind==="stairs"&&q.to>f)connections.set(f,(connections.get(f)??0)+1);
    }
  }
  for(const f of levels){
    if(levels.includes(f+1))assert.ok(connections.get(f)>=2,"Missing second staircase");
    for(const q of hospitalPlan(h,f).ports)if(q.end)check(q.end,q.kind+" landing");
  }
  assert.ok(anchors.has(F1));
  const stations=hospitalTraceStations(h);
  for(const q of stations)check(q,q.title);
  for(const q of roundSpawnPads(g))check(q,"spawn");
  const pending=new Set(hospitalDependencyTasks(h)),done=new Set();
  while(pending.size){
    const next=[...pending].filter(n=>n.requires.every(id=>done.has(id)));
    assert.ok(next.length,"Cyclic or missing dependency");
    for(const n of next){
      check(n.task,n.id);
      done.add(n.id);pending.delete(n);
    }
  }
  const exits=hospitalEscapePlans(h);
  for(const plan of exits)for(const t of [...plan.prep,plan.exit])check(t,t.title);
  return summary(g,rooms,hides,doors,stations.length,hospitalCaseProgress(h).total,exits.length);
}
console.table([...scopeIds.map(dorm),...scopeIds.map(hospital)]);
