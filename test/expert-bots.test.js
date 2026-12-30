import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {ghosts,stunGhost} from "../src/abilities.js";
import {beginAttack,attackTarget} from "../src/ghost-combat.js";
import {clear,distance} from "../src/floor.js";
import {shadowBotEnter,shadowBotIntent} from "../src/shadow-skill.js";
import {counterStep,rememberSwing,shadowBotTarget,shadowStrike,interceptPoint,motionForecast,swingBearing,selectPursuitTarget} from "../src/bot-pursuit.js";
import {specialistDefense,evadeTactic,shortEscapeInput} from "../src/arena-tactics.js";
import {tap} from "../src/echo.js";
import {journalistBotAim} from "../src/journalist.js";
import {kairosBotReady,pressKairos} from "../src/kairos.js";
import {aidBotInput,takeMedkitCache,firstAidInput,tickFirstAid} from "../src/first-aid.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {hospitalBotAssignments} from "../src/hospital-bot.js";
import {hospitalEscapePlans} from "../src/hospital.js";
import {botRomanWall} from "../src/roman-wall.js";
import {directDormHuntInput} from "../src/dorm-ai.js";

const dt=.025;
const maps={dorm:[-28,-23.5,1],hospital:[-5,-19.9,11]};
const idle={yaw:-Math.PI/2,pitch:0,forward:0,right:0,light:false};
function setup({map="dorm",type="shadow",role="runner",gap=4,wall=false,bot=false}={}){
 const game=newGame([0],{map,dormV2:true,ghostType:type,difficulty:"expert",careers:{0:role},spawnRandom:()=>.35,botSlots:bot?[0]:[]});
 const [x,z,floor]=wall?maps[map]:map==="dorm"?[-5,-19,1]:[-6,0,11];
 const p=game.players[0],g=game.ghost;
 Object.assign(g,{x,z,floor,yaw:Math.PI/2,skillLock:0,active:true,wakeRemaining:0,delay:0,recharge:0});
 Object.assign(p,{x:x+gap,z,floor,yaw:-Math.PI/2,shield:0,light:false});
 return {game,g,p};
}
for(const map of Object.keys(maps)){
 for(const forward of [0,1])test(map+": Vesper times reform against a "+(forward?"moving":"stationary")+" runner",()=>{
  for(const gap of [2.5,3,3.5,4,4.5,5]){
   const {game,p,g}=setup({map,gap,wall:true});
   let bearing;
   for(let i=0;i<136&&p.lives===2;i++){
    step(game,{0:{...idle,forward}},dt);
    assert.notEqual(g.attack?.outcome,"miss","first swing at "+gap+" m");
    if(g.attack?.phase==="windup"){
     bearing??=g.attack.yaw;
     assert.equal(g.attack.yaw,bearing);
     assert(!g.shadowActive&&!g.shadowReform);
    }
   }
   assert.equal(p.lives,1,"hit at "+gap+" m");
   if(forward)assert(g.shadowDashSeq>0);
   if(!forward&&gap<=3)assert(!g.shadowDashSeq,"walking is faster");
  }
 });

 test(map+": a cane pulse never turns a living survivor into an Osman image",()=>{
  const {game,g,p}=setup({map,type:"doll",role:"blind",gap:1.3});
  tap(game,p,()=>0);
  assert.equal(typeof p.echo,"object");
  assert(beginAttack(g));
  for(let t=0;t<.4;t+=dt)step(game,{0:{...idle}},dt);
  assert.equal(p.lives,1);
  p.shield=0;p.downed={};
  assert.equal(attackTarget(game),null);
 });

 test(map+": a bot can leave a locked swing without items or extra speed",()=>{
  const {game,g,p}=setup({map,type:"warden",role:"medic",gap:1.25,bot:true});
  p.items=[];
  assert(beginAttack(g));
  const yaw=g.attack.yaw;
  let read=false;
  for(let n=0;n<25&&!g.attack?.outcome;n++){
   const start={...p};
   step(game,{},dt);
   read||=!!evadeTactic(game,p);
   assert(distance(start,p)<=3.8*dt+1e-6);
   if(g.attack?.phase==="windup")assert.equal(g.attack.yaw,yaw);
  }
  assert(read);
  assert.equal(g.attack.outcome,"miss");
  assert.equal(p.lives,2);
 });
}

test("wait for a viable future impact, re-evaluate a stop, and respect lockouts",()=>{
 const {game,g,p}=setup({gap:2,wall:true});
 Object.assign(p,{motionX:3.8,motionZ:0});
 assert.equal(shadowStrike(game,g,p,.25,4.5),null);
 p.motionX=0;
 assert(shadowStrike(game,g,p,.25,4.5)?.attack);
 p.x+=3;
 assert(shadowBotEnter(game,g,p));
 // Vesper's own first-spawn lock is waived; respawn lock and the
 // ordinary cast cooldown/stun continue to prohibit the skill.
 g.skillLock=1;assert(shadowBotEnter(game,g,p));g.respawnSeq=1;
 for(const field of ["skillLock","recharge","stun"]){
  g[field]=1;assert.equal(shadowBotEnter(game,g,p),false);g[field]=0;
 }
 g.respawnSeq=0;
 p.motionX=-5;
 p.x-=1;
 assert(!shadowBotEnter(game,g,p),"save a rush when a runner is coming back");
});

test("the last Vesper sighting is a short-lived coordinate, never a hidden actor",()=>{
 const {game,g,p}=setup({wall:true});
 g.shadowActive=true;
 assert.equal(shadowBotTarget(game,g,[["0",p]]),p);
 const x=p.x;
 p.hidden=101;p.x+=2;
 const q=shadowBotTarget(game,g,[["0",p]]);
 assert.equal(q.x,x);assert(!q.job&&!q.motionX);
 assert(!shadowStrike(game,g,q,.25,4.5));
 g.worldId=1;assert.equal(shadowBotTarget(game,g,[]),null);
 g.worldId=0;game.team.time+=1;
 assert.equal(shadowBotTarget(game,g,[]),null);
});

test("all six hunters shorten the lead after a reversal and ignore unseen movement",()=>{
 for(const type of Object.keys(ghosts)){
  const {game,g,p}=setup({type});
  const target=["0",p];
  Object.assign(p,{motionZ:3.8,motionX:0});
  const a=interceptPoint(game,g,target,4.5);
  assert(a.z>p.z,type);
  game.team.time+=dt;p.motionZ=-3.8;
  const b=interceptPoint(game,g,target,4.5);
  assert(b.z<p.z&&p.z-b.z<a.z-p.z,type);
  assert(swingBearing(game,g,target)>Math.PI/2);
  p.hidden=101;
  assert.equal(interceptPoint(game,g,target,4.5),null);
  assert.equal(selectPursuitTarget(game,[target]),undefined);
 }
});

test("only visible interruptions have priority and a wall clips the forecast",()=>{
 const {game,g,p}=setup({wall:true});
 const worker={...p,x:p.x+1,rescuing:1};
 const team=[["0",p],["1",worker]];
 assert.equal(selectPursuitTarget(game,team)[0],"1");
 worker.hidden=101;
 assert.equal(selectPursuitTarget(game,team)[0],"0");
 Object.assign(p,{motionX:0,motionZ:-3.8});
 const q=motionForecast(game,p,.6);
 assert(clear(q.x,q.z,q.floor,true,true,game));
 assert(q.z>p.z-1);
 p.motionX=100;
 assert.equal(distance(motionForecast(game,p,.5),p),0);
});

test("cloaked hunters do not trigger specialist skills or cancel safe treatment",()=>{
 const {game,g,p}=setup({type:"blackout",role:"medic",bot:true});
 g.power=3;p.lives=1;p.items=[];
 assert(takeMedkitCache(game,p,game.firstAid.points[0]));
 assert.match(aidBotInput(game,p,idle).use,/^heal:start:/);
 g.power=0;
 assert.equal(aidBotInput(game,p,idle).use,undefined);
 g.power=3;
 assert.equal(specialistDefense(game,p,g),null);
 p.job="roman";assert(!botRomanWall(game,p));
 p.job="journalist";assert(!journalistBotAim(game,p,idle).photoHold);
 p.job="kairos";p.lives=2;assert(!kairosBotReady(game,p,idle));
});

test("the journalist can finish a safe exposure, but cuts it short on a direct rush",()=>{
 const {game,g,p}=setup({type:"warden",role:"journalist",bot:true});
 const moving={...idle,forward:1};
 const aim=journalistBotAim(game,p,moving);
 assert(aim.photoHold);
 assert(Math.abs(aim.forward+1)<1e-6,"backpedal without reversing world movement");
 g.motionX=4.5;
 assert.equal(journalistBotAim(game,p,moving),moving);
 g.motionX=0;g.dash={phase:"windup",yaw:Math.PI/2};
 assert.equal(journalistBotAim(game,p,moving),moving);
});

test("a visible dive that beat the last swing earns an earlier counter for that runner only",()=>{
 const {game,g,p}=setup({type:"osman",gap:1.2});
 const team=[["0",p]];
 Object.assign(p,{motionX:-3.8,motionZ:0});
 assert(beginAttack(g));
 const first=g.attack;
 assert.equal(counterStep(game,g,team),null);
 game.team.time=.075;
 assert.equal(counterStep(game,g,team),null);
 g.attack={phase:"recovery",outcome:"miss"};
 rememberSwing(game,g,first);
 const attempt=(slot,now)=>{
  g.attack=null;assert(beginAttack(g));
  const start=g.attack.yaw;
  game.team.time=now;
  assert.equal(counterStep(game,g,[[slot,p]]),null);
  game.team.time+=.075;
  const input=counterStep(game,g,[[slot,p]]);
  assert.equal(g.attack.yaw,start);
  return input;
 };
 assert.equal(attempt("1",2),null);
 assert.equal(attempt("0",4)?.forward,-1);
 assert.equal(attempt("0",10),null);
});

test("counterplay is a movement input, not instant damage or a turn after commitment",()=>{
 const {game,g,p}=setup({type:"osman",role:"medic",gap:1.8,bot:true});
 p.items=p.items.filter(q=>q.type!=="ward");
 let backed=false;
 for(let i=1;i<=16;i++){
  const x=g.x;
  step(game,{},dt);
  if(i<16){
   assert.equal(p.lives,2);
   assert.equal(g.attack.yaw,Math.PI/2);
   if(g.x<x)backed=true;
  }
 }
 assert(backed);
 assert.equal(p.lives,1);
});

test("a safe medic completes real timing windows and consumes one box for one heart",()=>{
 const {game,g,p}=setup({role:"medic",bot:true});
 g.active=false;p.items=[];
 assert(takeMedkitCache(game,p,game.firstAid.points[0]));
 const q=game.players[1]={...p,job:"runner",items:[],lives:1};
 const start=aidBotInput(game,p,{...idle,forward:1});
 assert.match(start.use,/^heal:start:1:/);
 firstAidInput(game,p,start);
 assert.equal(q.firstAidPose?.role,"patient");
 for(let i=0;i<3200&&p.firstAidPose;i++){
  tickFirstAid(game,dt,()=>.5);
  assert(!p.firstAidPose?.penalty);
 }
 assert(game.firstAid.seq>=6);
 assert.equal(q.lives,2);
 assert.equal(p.items.length,0);
});

test("Kairos waits for danger, records a healthy anchor and rewinds a lost heart",()=>{
 const {game,g,p}=setup({role:"kairos",bot:true,type:"doll"});
 g.active=false;assert(!kairosBotReady(game,p,idle));
 g.active=true;assert(kairosBotReady(game,p,idle));
 const x=p.x;assert.equal(pressKairos(game,p),"armed");
 p.x+=1;assert(!kairosBotReady(game,p,idle));
 p.lives=1;assert(kairosBotReady(game,p,idle));
 assert.equal(pressKairos(game,p),"rewound");
 assert.equal(p.lives,2);assert.equal(p.x,x);
 assert(!kairosBotReady(game,p,idle));
});

test("a ready electrician with the same travel time gets an unopened hospital exit",()=>{
 const game=newGame([0,1],{map:"hospital",questEnabled:true,difficulty:"expert",careers:{0:"runner",1:"electrician"},botSlots:[0,1],spawnRandom:()=>.35});
 completeCaseFixture(game.hospital);game.installed=2;
 const plan=hospitalEscapePlans(game.hospital)[0];
 game.hospital.routeProgress[0]=plan.prep.length;
 for(const p of Object.values(game.players))Object.assign(p,{x:plan.exit.x,z:plan.exit.z,floor:plan.exit.floor});
 const allocation=hospitalBotAssignments(game);
 assert.equal(allocation.get("1")?.kind,"leaveSite");
 assert.equal(allocation.get("1")?.route,0);
 assert.notEqual(allocation.get("0")?.route,0);
});

test("Evelyn recovers from the same ward sooner without pressing an active skill",()=>{
 for(const type of ["doll","warden"]){
  const {game,g}=setup({type});
  assert(stunGhost(game,3.5));
  assert(Math.abs(g.stun-(type==="doll"?1.4:3.5))<1e-6);
 }
});

test("expert hunter keeps legal lateral tracking during a committed swing",()=>{
 const {game,g,p}=setup({type:"blackout",gap:1.6});
 p.z+=.7;
 const yaw=g.yaw,z=g.z;
 assert(beginAttack(g));
 step(game,{0:{...idle}},dt);
 assert.equal(g.attack.yaw,yaw);
 assert(g.z>z+.01,"expert must not discard the hard-level strafe");
 assert(Math.abs(g.z-z)<=4.5*dt+1e-6);
});

test("expert journalist preserves real camera focus with legal retreat, not stale reset motion",()=>{
 const {game,g,p}=setup({type:"doll",role:"journalist",bot:true,gap:5});
 p.motion=p.motionX=p.motionZ=0;
 g.motionX=3.0;
 const aim=journalistBotAim(game,p,{...idle,forward:1});
 assert(aim.photoHold);
 assert(aim.forward<0);
 assert(Math.hypot(aim.forward,aim.right)<=1.001);
 g.power=0;
 g.dash={phase:"windup",yaw:Math.PI/2};
 assert(!journalistBotAim(game,p,idle).photoHold);
});


test("expert Vesper completes a swept rush before committing a new reform",()=>{
 const {game,g,p}=setup({wall:true,gap:1.7});
 g.shadowActive=true;
 p.motionX=p.motionZ=0;
 assert(shadowStrike(game,g,p,.25,4.5)?.attack);
 g.shadowRush={remaining:.03,yaw:g.yaw};
 assert.deepEqual(shadowBotIntent(game,g,p,4.5),{});
 delete g.shadowRush;
 assert(shadowBotIntent(game,g,p,4.5)?.attack);
});

test("expert mobile role creates lawful space before a visible uncommitted swing",()=>{
 const {game,g,p}=setup({type:"doll",role:"magician",gap:1.25,bot:true});
 p.items=[];p.recharge=20;
 const cmd=specialistDefense(game,p,g);
 assert.equal(cmd.forward,1);
 assert(Math.hypot(cmd.forward,cmd.right)<=1);
 assert(!cmd.skill);
 const old={...p};
 step(game,{},dt);
 assert(distance(old,p)<=3.8*dt+1e-6);
});


test("Nox uses direct legal body lane while concealed, never across floors or walls",()=>{
 const {game,g,p}=setup({map:"dorm",type:"blackout",gap:3.4});
 const walk=directDormHuntInput(game,g,p,.025,4.5);
 assert(walk&&walk.forward===1);
 assert.equal(directDormHuntInput(game,g,{...p,floor:2},.025,4.5),null);
 assert.equal(directDormHuntInput(game,g,{...p,x:100},.025,4.5),null);
});

test("frozen Osman echoes never lead from shutter-time movement",()=>{
 const {game,p}=setup({type:"osman"});
 const echo={...p,echo:true,motionX:3.8,motionZ:1};
 const at=motionForecast(game,echo,.65);
 assert.equal(at.x,echo.x);
 assert.equal(at.z,echo.z);
});


test("expert team releases unstarted hospital assignments while a teammate is receiving first aid",()=>{
 const game=newGame([0,1],{map:"hospital",questEnabled:true,difficulty:"expert",careers:{0:"medic",1:"engineer"},botSlots:[0,1],spawnRandom:()=>.35});
 const before=hospitalBotAssignments(game);
 assert(before.has("0"));
 game.players[0].firstAidPose={role:"self"};
 const after=hospitalBotAssignments(game);
 assert(!after.has("0"));
 assert(after.has("1"));
});

test("expert magician casts a sideways decoy and leaves the visible melee lane with ordinary steps",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 for(const map of ["dorm","hospital"]){
  let seed=1413;
  const priorRandom=Math.random;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  try{
   const game=createBotArena({map,mapScope:"full",survivorCount:1,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard",
    survivors:[{role:"magician",perk:"composure"}],hunters:[{role:"warden",perk:"silent"}]});
   const p=game.players[0],g=game.ghost,[x,z,floor]=map==="dorm"?[-5,-19,1]:[-6,0,11];
   Object.assign(g,{floor,x,z,yaw:Math.PI/2,active:true,wakeRemaining:0,skillLock:0});
   Object.assign(p,{floor,x:x+1.8,z,yaw:Math.PI/2,shield:0,items:[]});
   const start={...p};step(game,{},dt);
   assert(p.power>0&&p.x>start.x,map+" real exit away from hunter");
   assert(distance(start,p)<=3.8*dt+1e-6,map+" ordinary walk");
   for(let i=1;i<36;i++){
    const before={...p};step(game,{},dt);
    assert(distance(before,p)<=3.8*dt+1e-6,map);
   }
   assert.equal(p.lives,2,map+" no contact damage in opening melee");
  }finally{Math.random=priorRandom;}
 }
});

test("normal or harder hunters can follow a visible unobstructed lane on both maps, without changing speed",async()=>{
 const {hospitalDirectTarget}=await import("../src/hospital-bot.js");
 for(const map of ["dorm","hospital"]){
  const {game,g,p}=setup({map,type:"doll",role:"medic",gap:4});
  if(map==="dorm"){
   const input=directDormHuntInput(game,g,p,.025,4.5);
   assert(input&&input.forward<=1&&input.right===0);
   assert.equal(directDormHuntInput(game,g,{...p,floor:2},.025,4.5),null);
  }else{
   assert.equal(hospitalDirectTarget(game,g,p),p);
   assert.equal(hospitalDirectTarget(game,g,{...p,floor:12}),null);
   assert.equal(hospitalDirectTarget(game,g,{...p,x:100}),null);
  }
 }
});

test("hard and expert dorm survivors choose a clear visible retreat lane, keeping the same speed",async()=>{
 const {setBotLevels}=await import("../src/bot-level.js");
 for(const level of ["easy","normal","hard","expert"]){
  const {game,p,g}=setup({map:"dorm",type:"doll",role:"medic",gap:4.6,bot:true});
  setBotLevels(game,{survivorsLevel:level,huntersLevel:"hard"});
  const input=shortEscapeInput(game,p,g);
  if(level==="easy"||level==="normal"){assert.equal(input,null);continue;}
  assert(input&&Math.hypot(input.forward,input.right)<=1+1e-8);
  const dx=Math.cos(input.yaw)*input.right-Math.sin(input.yaw)*input.forward;
  const dz=-Math.cos(input.yaw)*input.forward-Math.sin(input.yaw)*input.right;
  assert((p.x-g.x)*dx+(p.z-g.z)*dz>0);
  assert.equal(shortEscapeInput(game,p,{...g,type:"blackout",power:5}),null);
  assert.equal(shortEscapeInput(game,p,{...g,floor:p.floor+1}),null);
 }
});

test("expert Kairos uses a safe existing anchor before a visible close windup without an automatic hit or revive",()=>{
 for(const map of ["dorm","hospital"]){
  const {game,g,p}=setup({map,type:"doll",role:"kairos",bot:true});
  // Actual open lanes in both authored maps; save the initial healthy pose.
  const z=map==="dorm"?-19:0,floor=map==="dorm"?1:11;
  Object.assign(p,{x:-8,z,floor,lives:2,shield:0});
  const saved={x:p.x,z:p.z,floor:p.floor};
  assert(clear(p.x,p.z,p.floor,true,true,game),map);
  assert.equal(pressKairos(game,p),"armed");
  Object.assign(p,{x:-2,z,floor});
  Object.assign(g,{x:-3.5,z,floor,yaw:Math.PI/2,attack:{phase:"windup",remaining:.2,yaw:Math.PI/2}});
  assert(clear(p.x,p.z,p.floor,true,true,game)&&clear(g.x,g.z,g.floor,true,true,game),map);
  assert(kairosBotReady(game,p,idle),map);
  assert.equal(pressKairos(game,p),"rewound");
  assert.equal(p.x,saved.x);assert.equal(p.floor,saved.floor);assert.equal(p.lives,2);assert.equal(p.shield,0);
 }
});

test("expert dorm assigns a reachable nearby rescue ally before the first distant bot",async()=>{
 const {beginDown}=await import("../src/rescue.js");
 const {dormSurvivor,observeDormBotAllocation}=await import("../src/dorm-ai.js");
 const game=newGame([0,1,2,8],{map:"dorm",dormV2:true,ghostSlot:8,rescuePilot:true,botSlots:[0,1],difficulty:"expert",mapScope:"full"});
 const [far,near,patient]=Object.values(game.players);
 Object.assign(far,{x:-10,z:-19,floor:1,shield:0});Object.assign(near,{x:-4.5,z:-19,floor:1,shield:0});
 Object.assign(patient,{x:-3,z:-19,floor:1,lives:1,shield:0});game.ghost.active=false;
 assert(beginDown(game,patient,{x:patient.x,z:patient.z,floor:1}));
 dormSurvivor(game,far,dt);dormSurvivor(game,near,dt);
 assert.notEqual(observeDormBotAllocation(game,far).kind,"rescue");
 assert.equal(observeDormBotAllocation(game,near).kind,"rescue");
 for(let i=0;i<300&&patient.downed;i++)step(game,{},dt);
 assert(!patient.downed&&patient.lives===1);
});

test("expert hospital hunter rotates through public static exits after the case, independent of hidden route preparation",async()=>{
 const {expertHospitalExitPatrol}=await import("../src/hospital-bot.js");
 const {createBotArena}=await import("../src/bot-arena.js");
 const game=createBotArena({map:"hospital",mapScope:"full",survivorCount:4,hunterCount:1,huntersLevel:"expert"}),g=game.ghost;
 assert.equal(expertHospitalExitPatrol(game,g),null);
 completeCaseFixture(game.hospital);game.installed=2;
 const plans=hospitalEscapePlans(game.hospital);
 const publicExits=plans.map(p=>p.exit);
 const another=createBotArena({map:"hospital",mapScope:"full",survivorCount:4,hunterCount:1,huntersLevel:"expert"});
 completeCaseFixture(another.hospital);another.installed=2;
 Object.assign(another.ghost,{x:g.x,z:g.z,floor:g.floor});
 another.hospital.routeProgress={0:1,1:2,2:2,3:1};
 another.hospital.routeSearchRooms=[];
 const first=expertHospitalExitPatrol(game,g);
 assert.deepEqual(expertHospitalExitPatrol(another,another.ghost),first);
 assert(publicExits.some(q=>q.x===first.x&&q.z===first.z&&q.floor===first.floor));
 Object.assign(g,first);
 const second=expertHospitalExitPatrol(game,g);
 assert(publicExits.some(q=>q.x===second.x&&q.z===second.z&&q.floor===second.floor));
 assert.notDeepEqual(first,second);
});

test("stunned expert remembers only the last visible standing target, never follows its hidden coordinates or moves during stun",async()=>{
 const {setBotLevels}=await import("../src/bot-level.js");
 for(const map of ["dorm","hospital"]){
  for(const level of ["expert","hard"]){
   const {game,g,p}=setup({map,type:"doll",role:"runner",gap:4});
   setBotLevels(game,{huntersLevel:level});
   const at={x:g.x,z:g.z,floor:g.floor};
   assert(stunGhost(game,3.5));
   assert.equal(g.trail,null);
   step(game,{0:{...idle}},dt);
   assert.equal(g.x,at.x);assert.equal(g.z,at.z);assert(!g.attack);
   if(level==="hard"){assert.equal(g.trail,null);continue;}
   assert(g.trail&&g.trail.x===p.x&&g.trail.z===p.z);
   const last={x:g.trail.x,z:g.trail.z,floor:g.trail.floor,ttl:g.trail.ttl};
   // Teleport the fixture out of sight on another floor; the real host
   // must not update the remembered point from invisible live coordinates.
   p.floor=map==="dorm"?2:12;
   step(game,{0:{...idle}},dt);
   assert.equal(g.x,at.x);assert.equal(g.z,at.z);
   assert.deepEqual([g.trail.x,g.trail.z,g.trail.floor],[last.x,last.z,last.floor]);
   assert(g.trail.ttl<last.ttl);
  }
 }
});

test("expert sidesteps a visibly committed guard charge instead of swinging into the stun",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 for(const [type,gap] of [["warden",1.25],["doll",4.6]]){
  const old=Math.random;let s=type==="warden"?420003:420011;
  Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
  try{
   const game=createBotArena({map:"dorm",mapScope:"full",survivorCount:1,hunterCount:1,survivorsLevel:"hard",huntersLevel:"expert",survivors:[{role:"guard",perk:"composure"}],hunters:[{role:type,perk:"silent"}]});
   const p=game.players[0],g=game.ghost,[x,z]=type==="warden"?[-5,-19]:[-28,-23.5];
   Object.assign(g,{floor:1,x,z,yaw:Math.PI/2,active:true,wakeRemaining:0,skillLock:0});
   Object.assign(p,{floor:1,x:x+gap,z,yaw:Math.PI/2,shield:0});
   if(type==="warden")p.items=[];else p.items=p.items.filter(i=>i.type!=="ward");
   let sawCharge=false,stunned=false;
   for(let i=0;i<240&&p.lives===2;i++){
    let before={...g};step(game,{},dt);
    sawCharge||=!!p.guardDash;stunned||=!!g.stun;
    assert(distance(before,g)<=4.5*dt+1e-6,"ordinary speed, not a dodge teleport");
   }
   assert(sawCharge&&!stunned,type);
   assert.equal(p.lives,1,type+" legal hit after sidestep");
  }finally{Math.random=old;}
 }
});

test("expert Nara finishes a safe nearly-completed exposure inside 3.2m instead of dropping focus",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 for(const map of ["dorm","hospital"]){
  let s=map==="dorm"?72092:72592;
  const old=Math.random;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
  try{
   const game=createBotArena({map,mapScope:"full",survivorCount:1,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard",survivors:[{role:"journalist",perk:"composure"}],hunters:[{role:"doll",perk:"silent"}]});
   const p=game.players[0],g=game.ghost,[x,z,floor]=map==="dorm"?[-5,-19,1]:[-6,0,11];
   Object.assign(g,{floor,x,z,yaw:Math.PI/2,active:true,wakeRemaining:0,delay:0,skillLock:0});
   Object.assign(p,{floor,x:x+5,z,yaw:-Math.PI/2,shield:0,items:[]});
   let closeFocus=false,t=0;
   for(let i=1;i<=160&&!p.photoUses;i++){
    const before={...p};step(game,{},dt);t=i*dt;
    assert(distance(before,p)<=3.8*dt+1e-6,map+" normal walk");
    if(distance(p,g)<3.2&&p.photoProgress>0)closeFocus=true;
   }
   assert(closeFocus,map+" actual shorter range focus");
   assert.equal(p.photoUses,1);assert.equal(t,3.5);assert.equal(p.lives,2);
  }finally{Math.random=old;}
 }
});

test("Vesper re-aims a visibly escaped bearing during legal reform before windup locks",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {scoreSnapshot}=await import("../src/score-system.js");
 const old=Math.random;let s=72194;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
 try{
  const game=createBotArena({map:"dorm",mapScope:"full",survivorCount:1,hunterCount:1,survivorsLevel:"hard",huntersLevel:"expert",survivors:[{role:"electrician",perk:"composure"}],hunters:[{role:"shadow",perk:"silent"}]});
  const p=game.players[0],g=game.ghost;
  Object.assign(g,{floor:1,x:-28,z:-23.5,yaw:Math.PI/2,active:true,wakeRemaining:0,delay:0,skillLock:0});
  Object.assign(p,{floor:1,x:-23,z:-23.5,yaw:-Math.PI/2,shield:0,items:[]});
  let movedAim=false,lockedYaw;
  for(let i=0;i<200&&p.lives===2;i++){
   const before={x:g.x,z:g.z,yaw:g.yaw,reform:g.shadowReform},oldAttack=g.attack;
   step(game,{},dt);
   if(before.reform>0){
    assert.equal(g.x,before.x);assert.equal(g.z,before.z);
    movedAim||=Math.abs(Math.sin(g.yaw-before.yaw))>.1;
   }
   if(g.attack?.phase==="windup"){lockedYaw??=g.attack.yaw;assert.equal(g.attack.yaw,lockedYaw);}
  }
  assert(movedAim);assert.equal(p.lives,1);assert(scoreSnapshot(game,g).skill>0);
 }finally{Math.random=old;}
});

test("expert close-body juke continues through the real strike window instead of turning back into the blade",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const old=Math.random;let s=410013;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
 try{
  const game=createBotArena({map:"dorm",mapScope:"full",survivorCount:1,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard",survivors:[{role:"medic",perk:"composure"}],hunters:[{role:"shadow",perk:"silent"}]});
  const p=game.players[0],g=game.ghost;
  Object.assign(g,{floor:1,x:-5,z:-19,yaw:Math.PI/2,active:true,wakeRemaining:0,skillLock:0});
  Object.assign(p,{floor:1,x:-3.75,z:-19,yaw:Math.PI/2,shield:0,items:[]});
  let miss=false;
  for(let i=0;i<240&&p.lives===2;i++){
   const before={...p};step(game,{},dt);
   assert(distance(before,p)<=3.8*dt+1e-6);
   miss||=g.attack?.outcome==="miss";
  }
  assert(miss);assert.equal(p.lives,2);
 }finally{Math.random=old;}
});

test("expert patrol searches a static area near a public completion map mark, never a hidden worker",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {publishQuestCompletion}=await import("../src/quest-completion.js");
 const {publicPatrolChoice}=await import("../src/bot-patrol.js");
 for(const map of ["dorm","hospital"]){
  const configs={map, mapScope:"full",survivorCount:4,hunterCount:1,huntersLevel:"expert",survivorsLevel:"hard"};
  const a=createBotArena(configs),b=createBotArena(configs);
  const floor=map==="dorm"?1:11;
  const point={x:-5,z:0,floor};
  const choices=[{x:0,z:0,floor},{x:-5,z:5,floor},{x:30,z:20,floor}];
  for(const g of [a,b]){
   Object.assign(g.ghost,{x:-15,z:0,floor,active:true});
   assert.equal(publicPatrolChoice(g,g.ghost,()=>choices),null);
   assert(publishQuestCompletion(g,point));
  }
  // The identical public map marker must yield the identical choice even
  // after every hidden worker moves to an entirely different area/floor.
  for(const p of Object.values(b.players))Object.assign(p,{x:30,z:30,floor:floor+1,hidden:1});
  const first=publicPatrolChoice(a,a.ghost,()=>choices),second=publicPatrolChoice(b,b.ghost,()=>choices);
  assert(first&&second);assert.deepEqual(first,second);
  assert.notDeepEqual(first,point);
  assert.equal(publicPatrolChoice(a,a.ghost,()=>choices),null,"do not chase one public marker repeatedly");
  const hard=createBotArena({...configs,huntersLevel:"hard"});assert(publishQuestCompletion(hard,point));
  assert.equal(publicPatrolChoice(hard,hard.ghost,()=>choices),null);
 }
});

test("expert hospital gate patrol visits all public options and gives a distant opened gate priority",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {expertHospitalExitPatrol}=await import("../src/hospital-bot.js");
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert"});
 completeCaseFixture(game.hospital);game.installed=2;const g=game.ghost;
 Object.assign(g,{x:0,z:50,floor:11});
 const plans=hospitalEscapePlans(game.hospital);
 const visited=new Set();
 for(let i=0;i<plans.length;i++){
   const q=expertHospitalExitPatrol(game,g);assert(q);
   visited.add(q.exitRoute);Object.assign(g,{x:q.x,z:q.z,floor:q.floor});
 }
 assert.equal(visited.size,plans.length,"does not alternate just two nearby exits");
 const opened=plans.find(p=>p.exit.route===1).exit;
 // Public gate open flag, no hidden opening progress or target worker.
 game.exitOpenings={1:{open:true,elapsed:50,owner:null,point:opened}};game.hospital.exitOpenings=game.exitOpenings;
 Object.assign(g,{x:0,z:50,floor:11});
 const q=expertHospitalExitPatrol(game,g);assert.equal(q.exitRoute,1);
 assert.deepEqual([q.x,q.z,q.floor],[opened.x,opened.z,opened.floor]);
 Object.assign(g,opened);const approach=expertHospitalExitPatrol(game,g);assert.equal(approach.exitRoute,1);assert(Math.hypot(approach.x-opened.x,approach.z-opened.z)>2);
});

test("public completion-map search scales reaction and never changes geometry or speed",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {publishQuestCompletion,tickQuestCompletions}=await import("../src/quest-completion.js");
 const {publicPatrolChoice}=await import("../src/bot-patrol.js");
 for(const [level,delay] of [["easy",Infinity],["normal",2.5],["hard",1],["expert",0]]){
   const game=createBotArena({map:"dorm",mapScope:"full",survivorCount:4,hunterCount:1,huntersLevel:level});
   const g=game.ghost;Object.assign(g,{x:-15,z:0,floor:1,active:true});
   const marker={x:-5,z:0,floor:1},choices=[{x:0,z:0,floor:1},{x:-5,z:5,floor:1}];assert(publishQuestCompletion(game,marker));
   const immediate=publicPatrolChoice(game,g,()=>choices);
   if(delay===0){assert(immediate);continue;}
   assert.equal(immediate,null);
   tickQuestCompletions(game,Number.isFinite(delay)?delay:3);game.team.time+=Number.isFinite(delay)?delay:3;
   const later=publicPatrolChoice(game,g,()=>choices);
   if(level==="easy")assert.equal(later,null);else assert(later&&choices.some(q=>q.x===later.x&&q.z===later.z));
 }
});

test("Nara holds a useful exposure lane after a real hit rather than retreating beyond sight",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const old=Math.random;let s=72091;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
 try{
  const game=createBotArena({map:"dorm",mapScope:"full",survivorCount:1,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard",survivors:[{role:"journalist",perk:"composure"}],hunters:[{role:"warden",perk:"silent"}]});
  const p=game.players[0],g=game.ghost;
  Object.assign(g,{floor:1,x:-5,z:-19,yaw:Math.PI/2,active:true,wakeRemaining:0,delay:0,skillLock:0});
  Object.assign(p,{floor:1,x:-1,z:-19,yaw:-Math.PI/2,shield:0,items:[]});
  for(let i=0;i<240&&!p.photoUses&&!game.result;i++)step(game,{},dt);
  assert.equal(p.photoUses,1);
  assert.equal(p.lives,1,"the hit is not prevented or repaired by the camera policy");
 }finally{Math.random=old;}
});

test("Vesper shortens a visibly reversing target forecast but preserves the faster runner case",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {scoreSnapshot}=await import("../src/score-system.js");
 for(const [i,role,gap] of [[0,"medic",4],[1,"runner",4.3]]){
  const old=Math.random;let s=72191+i;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
  try{
   const game=createBotArena({map:"dorm",mapScope:"full",survivorCount:i===0?2:1,hunterCount:1,survivorsLevel:"hard",huntersLevel:"expert",survivors:[{role,perk:"composure"},{role:"runner",perk:"composure"}],hunters:[{role:"shadow",perk:"silent"}]});
   const p=game.players[0],g=game.ghost;
   Object.assign(g,{floor:1,x:-28,z:-23.5,yaw:Math.PI/2,active:true,wakeRemaining:0,delay:0,skillLock:0});
   Object.assign(p,{floor:1,x:-28+gap,z:-23.5,yaw:-Math.PI/2,shield:0,items:[]});
   if(game.players[1])Object.assign(game.players[1],{floor:1,x:p.x-.4,z:p.z,yaw:0,shield:0,items:[]});
   for(let j=0;j<200&&!game.result&&!scoreSnapshot(game,g).skill;j++)step(game,{},dt);
   assert(scoreSnapshot(game,g).skill&&scoreSnapshot(game,g).heartsHit,role);
  }finally{Math.random=old;}
 }
});

test("expert squad facing two hunters works required case and supply instead of optional audits",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {observeDormBotAllocation}=await import("../src/dorm-ai.js");
 const game=createBotArena({map:"dorm",mapScope:"full",survivorCount:8,hunterCount:2,survivorsLevel:"expert",huntersLevel:"hard"});
 for(let i=0;i<12;i++)step(game,{},dt);
 const goals=Object.values(game.players).map(p=>observeDormBotAllocation(game,p));
 assert(goals.some(q=>q.key==="spare"||q.key==="tools"||q.key==="breaker"));
 assert(goals.every(q=>!/^audit\d+$/.test(q.key??"")));
});

test("expert hospital squad reserves required case work before optional records when facing two hunters",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {currentTasks,hospitalRequiredTask}=await import("../src/hospital.js");
 const game=createBotArena({map:"hospital",mapScope:"full",survivorCount:8,hunterCount:2,survivorsLevel:"expert",huntersLevel:"hard"});
 const available=Object.values(game.players).flatMap(p=>currentTasks(game,p));
 assert(available.some(t=>!hospitalRequiredTask(game,t)),"fixture actually offers optional jobs");
 const goals=[...hospitalBotAssignments(game).values()];
 assert(goals.length>0);
 assert(goals.every(t=>hospitalRequiredTask(game,t)));
});

test("normal hospital hunter checks public static exits only after case completion",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {expertHospitalExitPatrol}=await import("../src/hospital-bot.js");
 const options={map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal"};
 const a=createBotArena(options),b=createBotArena(options),easy=createBotArena({...options,huntersLevel:"easy"});
 for(const g of [a,b,easy])Object.assign(g.ghost,{x:0,z:50,floor:11});
 assert.equal(expertHospitalExitPatrol(a,a.ghost),null);
 for(const g of [a,b,easy]){completeCaseFixture(g.hospital);g.installed=2;}
 for(const p of Object.values(b.players))Object.assign(p,{x:40,z:40,floor:10,hidden:1});
 const x=expertHospitalExitPatrol(a,a.ghost),y=expertHospitalExitPatrol(b,b.ghost);
 assert(x);assert.deepEqual(x,y);
 assert.equal(expertHospitalExitPatrol(easy,easy.ghost),null);
});

test("expert standard hospital hands an unstarted station to a substantially closer idle teammate",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {hospitalTaskId}=await import("../src/hospital.js");
 for(const level of ["expert","hard"]){
   const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,survivorsLevel:level,huntersLevel:"hard"});
   const before=hospitalBotAssignments(game);
   const [owner,q]=[...before][0];
   const idle=Object.keys(game.players).find(s=>!before.has(s));
   assert(idle,"at least one unassigned teammate");
   // Fixture only: position the idle actor close to an actual unstarted
   // task and its owner 25 m away. No work progress is granted.
   Object.assign(game.players[owner],{x:q.x+25,z:q.z,floor:q.floor});
   Object.assign(game.players[idle],{x:q.x,z:q.z,floor:q.floor});
   game.elapsedPlay+=1;
   const after=hospitalBotAssignments(game),id=hospitalTaskId(game,q);
   assert.equal(hospitalTaskId(game,after.get(level==="expert"?idle:owner)),id);
 }
});

test("expert dorm pursuit commits to the grid only after repeated direct-lane switches with no net travel",async()=>{
 const {holdDormDirectRoute}=await import("../src/dorm-ai.js");
 const mind={},moving={};let held=false;
 for(let i=0;i<40;i++){
   const direct=i%2===0,g={floor:1,x:-11.5-(i%2)*.1114,z:.5+(i%2)*.0156};
   const committed=holdDormDirectRoute(mind,g,direct,i*.025);
   if(i<24)assert.equal(committed,false);
   held=committed||held;
   assert.equal(holdDormDirectRoute(moving,{floor:1,x:-11.5-i*.1125,z:.5},direct,i*.025),false);
 }
 assert(held,"a genuine two-position oscillation must release the old node");
 assert.equal(holdDormDirectRoute(mind,{floor:1,x:-14,z:.5},true,2),false);
});

test("hard standard hospital only hands off a remote unstarted station at the larger distance threshold",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {hospitalTaskId}=await import("../src/hospital.js");
 for(const level of ["hard","normal"]){
   const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,survivorsLevel:level,huntersLevel:"hard"});
   const before=hospitalBotAssignments(game),[owner,q]=[...before][0];
   const idle=Object.keys(game.players).find(s=>!before.has(s));assert(idle);
   Object.assign(game.players[owner],{x:q.x+40,z:q.z,floor:q.floor});
   Object.assign(game.players[idle],{x:q.x,z:q.z,floor:q.floor});
   game.elapsedPlay+=1;
   assert.equal(hospitalTaskId(game,hospitalBotAssignments(game).get(level==="hard"?idle:owner)),hospitalTaskId(game,q));
 }
});

test("wounded Nara maintains exposure in the larger lane but not a compact pair or two-hunter match",async()=>{
 const {preserveExposureLane}=await import("../src/journalist.js");
 const p={lives:1};
 assert(preserveExposureLane({dorm:{profileId:"standard",humanCount:4}},p));
 assert(!preserveExposureLane({dorm:{profileId:"compact",humanCount:2}},p));
 assert(preserveExposureLane({dorm:{profileId:"compact",humanCount:1}},p));
 assert(!preserveExposureLane({dorm:{},partner:{}},p));
 assert(!preserveExposureLane({dorm:{}},{lives:2}));
});

test("expert standard hospital keeps a nearby partly opened escape when the open route is far away",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 for(const level of ["expert","hard"]){
   const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,survivorsLevel:level,huntersLevel:"hard"});
   completeCaseFixture(game.hospital);game.installed=2;
   const plans=hospitalEscapePlans(game.hospital),open=plans[1].exit,local=plans[2].exit;
   for(const p of plans)game.hospital.routeProgress[p.exit.route]=p.prep.length;
   game.exitOpenings={1:{open:true,elapsed:50,owner:null,point:open},2:{open:false,elapsed:35,owner:null,point:local}};
   game.hospital.exitOpenings=game.exitOpenings;
   Object.assign(game.players[0],{x:local.x,z:local.z,floor:local.floor});
   for(const p of Object.values(game.players).slice(1))Object.assign(p,{x:open.x,z:open.z,floor:open.floor});
   const goals=hospitalBotAssignments(game);
   assert.equal(goals.get("0").route,level==="expert"?2:1);
   assert([...goals].filter(([slot])=>slot!=="0").every(([,q])=>q.route===1));
   assert.equal(game.exitOpenings[2].elapsed,35,"planning grants no opening progress");
 }
});

test("expert last-runner hospital patrol includes other known gates without hidden survivor location",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {expertHospitalExitPatrol}=await import("../src/hospital-bot.js");
 for(const level of ["expert","hard"]){
  const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:level});
  completeCaseFixture(game.hospital);game.installed=2;
  const plans=hospitalEscapePlans(game.hospital),opened=plans[1].exit;
  game.exitOpenings={1:{open:true,elapsed:50,owner:null,point:opened}};game.hospital.exitOpenings=game.exitOpenings;
  const g=game.ghost;Object.assign(g,{x:0,z:50,floor:11});
  assert.equal(expertHospitalExitPatrol(game,g).exitRoute,1);
  const p=Object.values(game.players);p[0].escaped=true;p[1].eliminated=p[2].eliminated=true;
  Object.assign(p[3],{hidden:1,x:40,z:-40,floor:10});
  const q=expertHospitalExitPatrol(game,g);assert(q);
  if(level==="expert")assert.notEqual(q.exitRoute,1);
  else assert.equal(q.exitRoute,1);
 }
});

test("Nox reconsiders an open-gate patrol on the public last-survivor announcement while Vesper holds his current route",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {expertHospitalExitPatrol,hospitalHunt}=await import("../src/hospital-bot.js");
 for(const role of ["blackout","shadow"]){
  const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role,perk:"silent"}]});
  completeCaseFixture(game.hospital);game.installed=2;
  const open=hospitalEscapePlans(game.hospital)[1].exit;
  game.exitOpenings={1:{open:true,elapsed:50,owner:null,point:open}};game.hospital.exitOpenings=game.exitOpenings;
  const g=game.ghost;Object.assign(g,{x:0,z:35,floor:11,roamClock:40});
  g.roam=expertHospitalExitPatrol(game,g);assert.equal(g.roam.exitRoute,1);
  const p=Object.values(game.players);p[0].escaped=true;p[1].eliminated=p[2].eliminated=true;
  Object.assign(p[3],{hidden:1,x:40,z:-40,floor:10});
  hospitalHunt(game,[],.025,1);
  assert(g.roam);
  if(role==="blackout")assert.notEqual(g.roam.exitRoute,1);
  else assert.equal(g.roam.exitRoute,1);
 }
});

test("expert hospital room sweep visits real neighbouring stations without consulting unseen actors",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {hospitalRoomSweep}=await import("../src/hospital-bot.js");
 const {hospitalPlan,hospitalClear}=await import("../src/hospital-plan.js");
 const config={map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert"};
 const a=createBotArena(config),b=createBotArena(config),ga=a.ghost,gb=b.ghost;
 const at=hospitalPlan(a.hospital,11).rooms[0].station;
 Object.assign(ga,at);Object.assign(gb,at);
 for(const p of Object.values(b.players))Object.assign(p,{x:33,z:30,floor:10,hidden:1});
 const visited=new Set();
 for(let i=0;i<6;i++){
   const x=hospitalRoomSweep(a,ga),y=hospitalRoomSweep(b,gb);
   assert(x&&y);assert.deepEqual(x,y);assert(hospitalClear(x.x,x.z,x.floor,a));
   assert.equal(x.floor,11);
   const key=[x.floor,x.x,x.z].join(":");assert(!visited.has(key));visited.add(key);
   Object.assign(ga,x);Object.assign(gb,y);a.team.time+=5;b.team.time+=5;
 }
 const easy=createBotArena({...config,huntersLevel:"easy"});assert.equal(hospitalRoomSweep(easy,easy.ghost),null);
 // Lower ranks have their own bounded visit retention, not the expert's
 // 75-second memory. They still use real static station visits only.
 for(const level of ["normal","hard"]){
  const lower=createBotArena({...config,huntersLevel:level},()=>.5);
  const copy=createBotArena({...config,huntersLevel:level},()=>.5);
  Object.assign(lower.ghost,at);Object.assign(copy.ghost,at);
  for(const p of Object.values(copy.players))Object.assign(p,{x:-32,z:30,floor:10,hidden:1});
  const points=new Set();
  for(let i=0;i<3;i++){
   const x=hospitalRoomSweep(lower,lower.ghost),y=hospitalRoomSweep(copy,copy.ghost);
   assert(x&&y);assert.deepEqual(x,y);assert(hospitalClear(x.x,x.z,x.floor,lower));
   const key=x.floor+":"+x.x+":"+x.z;assert(!points.has(key));points.add(key);
   Object.assign(lower.ghost,x);Object.assign(copy.ghost,y);lower.team.time+=4;copy.team.time+=4;
  }
 }
 ga.worldId=1;assert.equal(hospitalRoomSweep(a,ga),null);
});

test("Nara maintains a legal exposure when visible Nox or Vesper moves across a corridor",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 for(const [type,gap,seed] of [["blackout",6,72093],["shadow",7,72094]]){
  const old=Math.random;let s=seed;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
  try{
   const game=createBotArena({map:"dorm",mapScope:"full",survivorCount:1,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard",survivors:[{role:"journalist",perk:"composure"}],hunters:[{role:type,perk:"silent"}]});
   const p=game.players[0],g=game.ghost;
   Object.assign(g,{floor:1,x:-5,z:-19,yaw:Math.PI/2,active:true,wakeRemaining:0,delay:0,skillLock:0});
   Object.assign(p,{floor:1,x:-5+gap,z:-19,yaw:-Math.PI/2,shield:0,items:[]});
   for(let i=0;i<240&&!p.photoUses&&!game.result;i++)step(game,{},dt);
   assert.equal(p.photoUses,1,type);assert.equal(p.lives,2,type);
  }finally{Math.random=old;}
 }
});

test("expert nearby free helper can conserve a self-revive without reading private uses or adding rescue speed",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js"),{conserveHospitalSelfRecovery}=await import("../src/hospital-bot.js"),{setBotLevels}=await import("../src/bot-level.js");
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,survivorsLevel:"expert"},()=>.5),p=game.players[0],helper=game.players[1];
 p.downed={self:true,helper:null,progress:4.8,remaining:30};Object.assign(helper,{floor:p.floor});
 Object.defineProperty(p,"selfRevives",{get(){throw Error("private remaining uses")},configurable:true});
 assert(conserveHospitalSelfRecovery(game,p,helper,0));
 assert(!conserveHospitalSelfRecovery(game,p,helper,4));
 helper.questPose={};assert(!conserveHospitalSelfRecovery(game,p,helper,0));delete helper.questPose;
 p.downed.self=false;assert(!conserveHospitalSelfRecovery(game,p,helper,0));p.downed.self=true;
 setBotLevels(game,{survivorsLevel:"hard"});assert(!conserveHospitalSelfRecovery(game,p,helper,0));
});

test("expert Large and Full sweep actual mapped rooms, never blocked ward or hidden target locations",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {hospitalRoomSweep}=await import("../src/hospital-bot.js");
 const {hospitalPlan,hospitalClear}=await import("../src/hospital-plan.js");
 for(const mapScope of ["large","full"]){
  const config={map:"hospital",mapScope,survivorCount:mapScope==="large"?5:8,hunterCount:2,huntersLevel:"expert"};
  const a=createBotArena(config),b=createBotArena(config),ga=a.ghost,gb=b.ghost;
  const at=hospitalPlan(a.hospital,12).rooms[0].station;
  Object.assign(ga,at);Object.assign(gb,at);
  // Same public ally pin in both rounds; vary only hidden survivors.
  Object.assign(a.partner,{x:0,z:0,floor:11});Object.assign(b.partner,{x:0,z:0,floor:11});
  for(const p of Object.values(b.players))Object.assign(p,{x:33,z:30,floor:10,hidden:1});
  const visited=new Set();
  for(let i=0;i<5;i++){
   const x=hospitalRoomSweep(a,ga),y=hospitalRoomSweep(b,gb);
   assert(x&&y);assert.deepEqual(x,y);assert(hospitalClear(x.x,x.z,x.floor,a));
   assert(hospitalPlan(a.hospital,x.floor).rooms.some(r=>r.station.x===x.x&&r.station.z===x.z));
   const key=[x.floor,x.x,x.z].join(":");assert(!visited.has(key));visited.add(key);
   Object.assign(ga,x);Object.assign(gb,y);a.team.time+=4;b.team.time+=4;
  }
  const hard=createBotArena({...config,huntersLevel:"hard"});assert.equal(hospitalRoomSweep(hard,hard.ghost),null);
  const solo=createBotArena({...config,hunterCount:1});assert.equal(hospitalRoomSweep(solo,solo.ghost),null);
 }
});

test("Normal Evelyn may check public escape gates eight seconds after report, without reading hidden workers",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {dormHunt}=await import("../src/dorm-ai.js");
 const {dormRoutes,target}=await import("../src/dorm-quests.js");
 const config={map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal",hunters:[{role:"doll",perk:"silent"}]};
 const a=createBotArena(config,()=>.5),b=createBotArena(config,()=>.5);
 for(const game of [a,b]){
  const g=game.ghost;
  Object.assign(g,{x:0,z:0,floor:1,roam:null,roamClock:0,roamSeed:42,active:true,delay:0,wakeRemaining:0,skillLock:0});
  game.dorm.done.push("report");
  dormHunt(game,[],.025,4);
 }
 for(const p of Object.values(b.players))Object.assign(p,{hidden:1,x:15,z:-15,floor:2});
 const gate=(game,q)=>dormRoutes(game).some(id=>{let p=target(game,id).stand;return p.x===q?.x&&p.z===q?.z&&p.floor===q?.floor});
 for(const game of [a,b]){
  game.team.time+=7.99;game.ghost.roam=null;dormHunt(game,[],.025,4);assert(!gate(game,game.ghost.roam));
  game.team.time+=.02;game.ghost.roam=null;dormHunt(game,[],.025,4);assert(gate(game,game.ghost.roam));
 }
 assert.deepEqual(a.ghost.roam,b.ghost.roam);
});
