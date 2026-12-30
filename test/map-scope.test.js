import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,removePlayer,stateFor} from "../src/game.js";
import {closedDoors,hospitalClear,hospitalPlan,hospitalPlans,hospitalLevelsFor,hospitalFeedsFor,insideHospital,F1,F2,B,ROOF} from "../src/hospital-plan.js";
import {hospitalAvailableTasks,hospitalEscapePlans,hospitalCaseComplete,hospitalCaseProgress,hospitalQuestOverview,
  hospitalDependencyTasks,hospitalTraceStations,hospitalDoorAction,hospitalInteract,hospitalTravel,hospitalWarp,liftCanBoard,startTravel} from "../src/hospital.js";
import {bakeHospitalGrid,hospitalWaypoint,hospitalObjectiveInput} from "../src/hospital-bot.js";
import {scopeIds,hospitalCompact,mapProfile} from "../src/map-scope.js";
import {hospitalPassable,sight} from "../src/floor.js";
import {traceTargets,traceStationLanding} from "../src/trace-perk.js";
import {linkStations} from "../src/task-link-stations.js";
import {beginExitOpening} from "../src/exit-opening.js";
import {updateCamera} from "../src/cameras.js";
import {createPracticeGame} from "../src/practice.js";
import {practiceFloors,practiceDestinations,applyPracticeCommand} from "../src/practice-sandbox.js";
import {beginOsmanCapture,advanceOsmanWorld,osmanState,withOsmanMap,cameraControl,OSMAN} from "../src/osman-world.js";
import {roundSpawnClear,roundSpawnPads,spawnDistance,ROUND_HUNTER_GAP} from "../src/round-spawn.js";
import {shadowIndex,inspectShadowDash,inShadowZone} from "../src/shadow-zone.js";
import {ROMAN_WALL} from "../src/roman-wall-geometry.js";
import {romanWallPreview,placeRomanWall,beginVault,tickVault} from "../src/roman-wall.js";
import {tickCursedDolls,cursedDollAction,cursedDollsFor,advanceCursedSwap} from "../src/cursed-doll.js";

const options={map:"hospital",mapScope:"compact"};
const point=(x,z)=>({x,z,floor:F1});
function seeded(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);}
const fresh=(extra={})=>newGame([0,1],{...options,...extra});

test("Compact and Full coexist without modifying shared room IDs, counts, grids or escape gates",()=>{
  const full=newGame([0],{map:"hospital"}),g=fresh(),h=g.hospital;
  assert.equal(full.seconds,1593);
  assert.equal(g.seconds,933);
  assert.equal(h.profileVersion,hospitalCompact.profileVersion);
  assert.deepEqual(hospitalLevelsFor(h),[F1]);
  assert.equal(hospitalPlan(h,F1).rooms.length,26);
  assert.equal(hospitalPlan(full.hospital,F1).rooms.length,49);
  assert.equal(Object.values(hospitalPlans).flatMap(p=>p.rooms).length,134);
  assert.equal(hospitalCaseProgress(full.hospital).total,22);
  assert.equal(hospitalEscapePlans(full.hospital).length,4);
  assert.deepEqual(hospitalCaseProgress(h),{done:0,total:10});
  assert.equal(hospitalEscapePlans(h).length,2);
  assert.notEqual(shadowIndex(g,F1).static,shadowIndex(full,F1).static);
  assert.ok(bakeHospitalGrid(F1,h).filter(Boolean).length<bakeHospitalGrid(F1).filter(Boolean).length);
  assert.throws(()=>fresh({mapScope:"unknown"}),/profile/);
  assert.throws(()=>hospitalPlan({...h,profileVersion:h.profileVersion+1},F1),/profile/);
  assert.throws(()=>hospitalLevelsFor({...h,profileId:"unknown"}),/profile/);
  assert.throws(()=>fresh({questEnabled:false}),/quest mode/);
  assert.equal(beginExitOpening(g,g.players[0],2,g.players[0]),false);
  assert.equal(beginExitOpening(g,g.players[0],3,g.players[0]),false);
});

test("50 seeds per map/profile, actual survivor seats 1–8, both hunter counts, reachable supplies and minimum spawn gap",t=>{
  const random=t.mock.method(Math,"random",seeded(1));
  for(const spec of scopeIds.flatMap(mapScope=>[mapScope==="compact"?options:{map:"hospital",mapScope},{dormV2:true,mapScope}])){
    for(let i=1;i<=50;i++)for(const pair of [false,true]){
      random.mock.mockImplementation(seeded(i));
      const count=(i-1)%8+1,slots=Array.from({length:count+1+Number(pair)},(_,k)=>k);
      const g=newGame(slots,{...spec,ghostSlot:0,secondGhost:pair?{slot:1,type:"doll"}:null,
        botSlots:slots.slice(-1),ghostType:i%2?"osman":"warden",spawnRandom:seeded(i)});
      assert.equal(Object.keys(g.players).length,count);
      for(const hunter of [g.ghost,g.partner].filter(Boolean)){
        assert.ok(roundSpawnClear(g,hunter));
        for(const p of Object.values(g.players)){
          assert.ok(roundSpawnClear(g,p));
          assert.ok(spawnDistance(hunter,p)>=ROUND_HUNTER_GAP);
          if(spec===options)assert.ok(!sight(p,hunter,g));
        }
      }
      if(!g.hospital)continue;
      const h=g.hospital;
      assert.equal(h.initialHumans,count);
      const spots=hospitalLevelsFor(h).flatMap(f=>hospitalPlan(h,f).spots);
      for(const id of g.firstAid.points)assert.ok(spots.some(q=>"hospital:"+q.id===id));
      for(const q of [...hospitalQuestOverview(g),...g.drops])assert.ok(hospitalClear(q.x,q.z,q.floor,g),q.title);
      if(spec===options){
        assert.equal(hospitalDependencyTasks(h).length,10);
        for(const p of [...Object.values(g.players),...roundSpawnPads(g),...g.drops,...(g.photoCameras||[]).map(cameraControl)])
          assert.ok(insideHospital(p,h));
      }
    }
  }
});

test("All Compact stations, shelter exits, vents and spawn pads connect to reception, including with tripods",()=>{
  const g=fresh({ghostType:"osman"}),h=g.hospital,plan=hospitalPlan(h,F1);
  assert.deepEqual(plan.rooms.map(r=>r.id+1),hospitalCompact.rooms);
  assert.ok(plan.ports.length&&plan.ports.every(p=>p.kind==="vent"));
  const start=point(0,0);
  for(const q of [...hospitalTraceStations(h),...plan.rooms.flatMap(r=>[r.entry,r.station,r.warp]),
    ...plan.spots.filter(p=>p.kind==="hide").map(p=>p.shelter.exit),...plan.ports.map(p=>p.end),
    ...g.photoCameras.map(cameraControl),...roundSpawnPads(g),...g.drops]){
    const p={...start};
    for(let i=0;i<100&&Math.hypot(p.x-q.x,p.z-q.z)>.01;i++){
      const next=hospitalWaypoint(p,q,g);
      assert.ok(next&&hospitalPassable(p,next,closedDoors(g,F1),h),JSON.stringify(q));
      Object.assign(p,next);
    }
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.01,JSON.stringify(q));
  }
  for(const z of [-9.7,8.91]){
    const loop=[point(-47,0),point(-47,z),point(-12,z),point(-12,0),point(-47,0)];
    for(const [i,a] of loop.slice(1).entries())assert.ok(hospitalPassable(loop[i],a,closedDoors(g,F1),h));
  }
});

test("Compact room doors change collision in both directions and the front switch requires power",()=>{
  const g=fresh(),h=g.hospital,p=g.players[0],plan=hospitalPlan(h,F1);
  const r=plan.rooms.find(q=>q.name==="เวชระเบียน"),id=r.doors[0];
  Object.assign(p,r.entry,{yaw:Math.PI});
  for(const closed of [true,false]){
    const a=hospitalDoorAction(g,p,id);
    assert.equal(a.kind,"door");
    assert.ok(hospitalInteract(g,p,a,true));
    assert.equal(h.closed[id],closed);
    assert.equal(hospitalClear(r.x,r.front,F1,g),!closed);
  }
  const front=plan.doors.find(q=>q.id==="front");
  Object.assign(p,point(front.x,front.z-.8));
  assert.equal(hospitalDoorAction(g,p,"front"),null);
  g.installed=2;
  assert.equal(hospitalDoorAction(g,p,"front")?.kind,"door");
});

test("permanent walls, empty shafts and disabled floor links survive power and gate changes",()=>{
  const g=fresh(),h=g.hospital;
  g.installed=2;
  h.exitOpenings={0:{open:true},1:{open:true}};
  for(const f of [B,F2,ROOF]){
    assert.equal(hospitalPlan(h,f),null);
    assert.equal(hospitalClear(0,0,f,g),false);
    assert.equal(liftCanBoard(g,F1,0,f),false);
  }
  for(const r of hospitalPlans[F1].rooms.filter(r=>!hospitalCompact.rooms.includes(r.id+1))){
    assert.equal(hospitalClear(r.x,r.z,F1,g),false,r.name);
  }
  for(const w of hospitalPlan(h,F1).walls.filter(w=>w.shutter)){
    const axis=w.d>w.w?"x":"z";
    const a={...point(w.x,w.z),[axis]:w[axis]-2},b={...point(w.x,w.z),[axis]:w[axis]+2};
    assert.equal(hospitalClear(w.x,w.z,F1,g),false);
    assert.equal(sight(a,b,g),false);
    assert.equal(hospitalPassable(a,b,[],h),false);
  }
  for(const port of hospitalPlans[F1].ports.filter(q=>q.kind!=="vent")){
    const p={...g.players[0],...point(port.x,port.z)};
    assert.equal(hospitalTravel(g,p),null);
    assert.equal(startTravel(g,p,"lift:"+B),false);
  }
});

test("Vesper cannot rush or slide past the west shutter, but can follow its inside edge",()=>{
  const g=fresh({ghostType:"shadow"}),h=g.hospital,p=point(-49,2);
  assert.ok(inShadowZone(g,p));
  const toward=inspectShadowDash(g,p,-Math.PI/2),along=inspectShadowDash(g,p,0);
  assert.ok(toward.blocked);
  assert.ok(along.success&&along.end.z>p.z+1.5);
  for(const step of [...toward.path,...along.path]){
    assert.ok(insideHospital(step,h)&&hospitalClear(step.x,step.z,step.floor,g));
  }
});

test("Roman cannot aim beyond a shutter and can vault a wall in the shared OPD corridor",()=>{
  const g=fresh({careers:{0:"roman"},ghostSlot:1}),p=g.players[0];
  Object.assign(p,point(-49,2),{yaw:Math.PI/2});
  assert.equal(romanWallPreview(g,p),null);
  Object.assign(p,point(-32,0),{yaw:-Math.PI/2});
  assert.ok(romanWallPreview(g,p));
  assert.ok(placeRomanWall(g,p));
  const w=g.romanWalls[0];
  assert.equal(hospitalClear(w.ax,0,F1,g),false);
  p.x+=.5;
  assert.ok(beginVault(g,p,w.id));
  const dt=.05,steps=Math.ceil(ROMAN_WALL.humanVault/dt);
  for(let i=1;i<steps;i++)tickVault(g,p,dt);
  assert.ok(p.vault,"still crossing before the configured survivor vault duration");
  tickVault(g,p,dt);
  assert.ok(!p.vault&&p.x>w.ax&&hospitalClear(p.x,p.z,p.floor,g));
});

test("Lilith checks both ends of a doll swap against the active hospital plan",()=>{
  const g=fresh({ghostSlot:1,ghostType:"cursedDoll"}),p=g.ghost;
  Object.assign(p,point(-49,2),{yaw:-Math.PI/2,active:true,wakeRemaining:0,delay:0});
  tickCursedDolls(g,21);
  assert.ok(cursedDollAction(g,p,{index:0,seq:1}));
  const [d]=cursedDollsFor(g,p);
  assert.ok(d&&insideHospital(d,g.hospital));
  Object.assign(p,point(40,-34));
  assert.equal(cursedDollAction(g,p,{index:0,seq:2}),false);
  Object.assign(p,point(-31,0));
  assert.ok(cursedDollAction(g,p,{index:0,seq:3}));
  advanceCursedSwap(g,p,1);
  assert.equal(p.x,d.x);assert.equal(p.z,d.z);
  assert.ok(insideHospital(cursedDollsFor(g,p)[0],g.hospital));
});

test("practice reset, CCTV, blackout warp, trace and engineer catalogues stay inside Compact",()=>{
  const g=createPracticeGame({...options,count:1,ghostType:"blackout"}),h=g.hospital;
  assert.deepEqual(practiceFloors(g).map(q=>q.floor),[F1]);
  assert.equal(practiceDestinations(g,F2).length,0);
  assert.equal(practiceDestinations(g,F1).length,27);
  assert.equal(createPracticeGame(g.practice).hospital.profileId,"compact");
  for(const target of ["floor:10","room:11:F1-025","floor:13"]){
    assert.equal(applyPracticeCommand(g,{action:"warp",target},{localHost:true}).ok,false);
  }
  assert.equal(hospitalWarp(g,g.ghost,"warp:F1-025"),false);
  const t=hospitalPlan(h,F1).spots.find(q=>q.kind==="camera");
  const viewer={...g.players[0],...point(t.x,t.z),camera:0,monitorTime:15};
  assert.equal(hospitalFeedsFor(h).length,2);
  for(const channel of [-1,1,1,1]){
    assert.ok(updateCamera(g,viewer,{channel}));
    assert.equal(hospitalFeedsFor(h)[viewer.camera].floor,F1);
  }
  const ghost={...g.ghost,perk:"trace",traceAiming:true};
  const all=traceTargets(g,ghost);
  assert.equal(all.length,16);
  assert.ok(all.every(q=>q.floor===F1&&traceStationLanding(g,q.id)));
  assert.ok(linkStations(g).every(q=>q.floor===F1));
  h.log.push([0,0]);
  assert.deepEqual(traceTargets(g,ghost),all);
  assert.equal(hospitalCaseComplete(h),false);
});

test("Osman's photograph uses only working cameras and the same immutable layout",()=>{
  const g=createPracticeGame({...options,side:"ghost",ghostType:"osman",count:1});
  const c=g.photoCameras.find(q=>spawnDistance(cameraControl(q),g.ghost)<.01);
  assert.ok(c&&beginOsmanCapture(g,g.ghost,c.id));
  advanceOsmanWorld(g,OSMAN.capture);
  const {world}=osmanState(g);
  assert.ok(world);
  withOsmanMap(g,world.id,()=>{
    assert.equal(g.hospital.profileId,"compact");
    assert.equal(hospitalClear(0,0,B,g),false);
    assert.equal(hospitalClear(40,-34,F1,g),false);
    g.hospital.closed.front=true;
  });
  assert.ok(!g.hospital.closed.front);
});

test("disconnect drops a required fuse and preserves the host graph, clock and snapshot identity",()=>{
  const g=fresh(),h=g.hospital;
  h.log.push([0,1],[1,0]);g.fuses[0].taken=true;
  g.players[1].items.push({type:"fuse",id:g.nextItemId++});
  const nodes=hospitalDependencyTasks(h);
  removePlayer(g,1);
  assert.equal(h.initialHumans,2);
  assert.equal(g.seconds,933);
  assert.equal(hospitalDependencyTasks(h),nodes);
  assert.ok(hospitalAvailableTasks(g,g.players[0]).some(t=>t.item?.type==="fuse"&&insideHospital(t,h)));
  const view=JSON.parse(JSON.stringify(stateFor(g,0)));
  assert.equal(view.hospital.profileId,h.profileId);
  assert.equal(view.hospital.profileVersion,h.profileVersion);
  assert.equal(hospitalCaseProgress(view.hospital).total,10);
  assert.deepEqual(hospitalEscapePlans(view.hospital),hospitalEscapePlans(h));
  assert.ok(!Object.hasOwn(view.hospital,"rooms"));
});

// Ordinary pilot against a stationary human hunter. No repositioning,
// injected inventory, checkpoint writes, time credit or changed movement.
for(const mapScope of ["compact","standard","large"])for(const route of mapProfile("hospital",mapScope).routes)
test("walk the entire "+mapScope+" case and escape via route "+route,()=>{
  const original=Math.random;
  Math.random=seeded(mapScope==="standard"?6:2);
  try{
    const g=fresh({mapScope,ghostSlot:1,rescuePilot:true}),p=g.players[0],h=g.hospital;
    let openedAt=null,startedAt=null;
    for(let i=0;i<Math.ceil(mapProfile("hospital",mapScope).seconds/.08)&&!g.result;i++){
      const tasks=hospitalAvailableTasks(g,p),goal=hospitalCaseComplete(h)?tasks[route]:tasks[0];
      const input=hospitalObjectiveInput(g,0,p,goal,.08);
      step(g,{0:input,1:{}},.08);
      assert.ok(insideHospital(p,h));
      if(p.exitPose)startedAt??=i;
      if(h.exitOpenings[route]?.open)openedAt??=i;
    }
    assert.equal(g.result,"won");
    assert.equal(g.installed,2);
    const {required}=mapProfile("hospital",mapScope);
    assert.deepEqual(hospitalCaseProgress(h),{done:required,total:required});
    assert.equal(h.routeProgress[route],2);
    assert.ok(openedAt!=null&&startedAt!=null&&Math.abs((openedAt-startedAt)*.08-50)<.1);
    assert.ok(mapProfile("hospital",mapScope).routes.every(i=>i===route||!h.exitOpenings[i]?.open));
    assert.deepEqual(h.escapedSlots,[0]);
  }finally{Math.random=original;}
});

test("hospital zone sizes shrink monotonically by survivor count using the host's real movement grid",()=>{
 const old=[3560,19711,24888,31479],expected=[3560,11740,16548,24547];
 for(const [i,id] of scopeIds.entries()){
   const profile=mapProfile("hospital",id),g=newGame([0],{map:"hospital",mapScope:id,questEnabled:true,spawnRandom:()=>.5});
   const active=hospitalLevelsFor(g.hospital);
   const area=active.reduce((n,f)=>n+bakeHospitalGrid(f,g.hospital).filter(Boolean).length,0);
   assert.equal(area,expected[i],id);
   assert(i===0?area===old[i]:area<old[i],id);
   assert.deepEqual(active,profile.floors);
   for(const f of active){
     const plan=hospitalPlan(g.hospital,f);
     for(const q of plan.ports){
       assert(insideHospital({...q,floor:q.floor??f},g.hospital),id+" port");
       if(q.end)assert(insideHospital({...q.end,floor:q.end.floor??f},g.hospital),id+" destination");
     }
   }
 }
 const full=newGame([0],{map:"hospital",mapScope:"full",questEnabled:true});
 assert.equal(hospitalPlan(full.hospital,F2).rooms.length,50);
 assert.equal(hospitalPlans[F2].rooms.length,60);
 assert(hospitalPlan(full.hospital,F2).walls.some(w=>w.zoneBoundary&&w.shutter&&w.z===29));
});

test("raw blueprint navigation and live Full navigation have isolated grids and refuse closed ward paths",()=>{
 const g=newGame([0],{map:"hospital",mapScope:"full",questEnabled:true});
 const active=hospitalPlan(g.hospital,F2);
 const closed=hospitalPlans[F2].rooms.find(r=>!active.rooms.some(q=>q.code===r.code));
 assert(closed);
 const from={x:0,z:0,floor:F2},to={...closed.spawn,floor:F2};
 assert(hospitalWaypoint({...from},to));
 assert.equal(hospitalWaypoint({...from},to,g),null);
 assert.equal(hospitalPassable(to,to,[],g.hospital),false);
 assert.equal(hospitalPassable(to,to,[]),true);
 const open=active.rooms[0].spawn;
 assert(hospitalWaypoint({...from},open,g));
 assert(hospitalWaypoint({...from},to));
});
