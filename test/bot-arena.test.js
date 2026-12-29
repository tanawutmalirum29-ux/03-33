import test from "node:test";
import assert from "node:assert/strict";
import {BotArena,createBotArena} from "../src/bot-arena.js";
import {dormClear,dormRoute} from "../src/dorm-path.js";
import {dormProfiles,scopeIds} from "../src/map-scope.js";
import {specialistDefense} from "../src/arena-tactics.js";
import {tacticalDashYaw} from "../src/ghost-powers.js";
import {chaseAt,DROP_SECONDS} from "../src/chase-plan.js";
import {dormHunt,dormSurvivor} from "../src/dorm-ai.js";
import {target} from "../src/dorm-quests.js";

test("an all-AI match has two extra upstairs routes and no observer seat",()=>{
  const g=createBotArena(()=>.5);
  assert.equal(g.dorm.profileId,"arena");
  assert(!scopeIds.includes("arena"));
  assert.equal(g.ghost.slot,null);assert.equal(g.ghost.difficulty,"hard");
  assert.deepEqual(Object.values(g.players).map(p=>p.job),["runner","guard","novice","magician"]);
  assert(Object.values(g.players).every(p=>p.bot&&p.perk));
  assert.equal(g.roundOutcomeRoster.survivors.length,4);
  for(const side of [-1,1]){
    const from={x:9*side,z:-7,floor:2,v2:true},to={...from,x:17*side};
    assert.equal(dormRoute(g,from,to).length,2);
    for(let x=9;x<=17;x+=.2)assert(dormClear(g,side*x,-7,2));
    assert(!dormClear({dorm:{...dormProfiles.compact,done:[]}},12*side,-7,2));
  }
  assert.equal(target(g,"tape").id,205);
});
test("switching follows the actor's aim without writing to the simulation and skips eliminated seats",()=>{
  const a=new BotArena(()=>.3),g=a.game,initial=JSON.stringify(g);
  a.cycle(-1);
  assert.equal(a.current.actor,g.ghost);
  assert.equal(a.camera.yaw,g.ghost.yaw-Math.PI);
  a.select(3);assert.equal(a.camera.yaw,g.players[3].yaw);
  assert.equal(JSON.stringify(g),initial);
  g.players[3].eliminated=true;a.advance(.03);
  assert.equal(a.current.actor,g.ghost);
  a.select(3);assert.equal(a.current.actor,g.ghost);
  a.cycle(-1);assert.equal(a.current.actor,g.players[2]);
  a.speed=.5;const at=g.team.time;a.advance(.2);
  assert(Math.abs(g.team.time-at-.1)<1e-8);
  assert(!JSON.stringify(g).includes('"history"'));
});
test("real board taps, movement and character skills are recorded per bot, including while looking elsewhere",()=>{
  const a=new BotArena(()=>.2),g=a.game,p=g.players[0],q=target(g,"tools");
  Object.assign(p,q.stand,{yaw:Math.atan2(q.stand.x-q.x,q.stand.z-q.z)});
  a.select(4);a.advance(.8);
  assert(a.tracks[0].history.some(e=>e.key==="E"));
  assert(a.tracks[0].history.some(e=>/^\d+$/.test(e.key)));
  assert(a.tracks.slice(1,4).some(t=>t.keys.has("W")));
  assert.equal(a.current.history.length,0);
  Object.assign(g.ghost,{x:0,z:-19,floor:1,wakeRemaining:0,active:true,skillLock:0});
  Object.assign(g.players[2],{x:0,z:-15,floor:1,shield:0});
  a.advance(.05);
  assert(a.tracks[2].keys.has("R"));
  assert.equal(g.players[2].noviceUses,1);
  assert(!a.tracks[0].keys.has("R"));
  a.advance(.4);assert(!a.tracks[2].keys.has("R"));
});
test("specialists choose a sidestep, charge, field and decoy against visible threats",()=>{
  const g=createBotArena(()=>.3),h=g.ghost;
  Object.assign(h,{x:0,z:-19,floor:1,active:true,wakeRemaining:0,yaw:0});
  for(const p of Object.values(g.players))Object.assign(p,{x:0,z:-15,floor:1,shield:0});
  const [runner,guard,novice,magician]=Object.values(g.players);
  assert(specialistDefense(g,guard,h).skill);
  assert(specialistDefense(g,novice,h).skill);
  assert(specialistDefense(g,magician,h).skill);
  h.dash={phase:"travel",yaw:0};
  assert(Math.abs(specialistDefense(g,runner,h).right)===1);
  assert(!specialistDefense(g,guard,h).skill);
  delete h.dash;
  Object.assign(runner,{motion:3.8,motionX:3.8,motionZ:0});
  assert.equal(tacticalDashYaw(g,runner),null,"do not dash through the building");
  h.z=15;runner.z=19;
  assert(tacticalDashYaw(g,runner)>0);
  runner.hidden=101;assert.equal(tacticalDashYaw(g,runner),null);
});

test("an expert waits for the pursuer to be on course for contact before dropping a pallet",()=>{
  const game=createBotArena(()=>.3),p=game.players[0],h=game.ghost,w=chaseAt(game,1).pallets[0];
  Object.assign(p,{floor:1,x:w.x+w.landing,z:w.z,shield:0});
  Object.assign(h,{floor:1,x:w.x-2,z:w.z,active:true,wakeRemaining:0,motionX:-4,motionZ:0});
  assert(!dormSurvivor(game,p,.025).use);
  h.motionX=2/DROP_SECONDS;
  assert.equal(dormSurvivor(game,p,.025).use,"pallet:"+w.id);
  h.motionZ=5;
  assert(!dormSurvivor(game,p,.025).use);
});
test("without a target the Warden patrols both exit gates after the report",()=>{
  const game=createBotArena(()=>.3),h=game.ghost;
  game.dorm.done.push("report");
  Object.assign(h,{floor:1,x:0,z:15,active:true,wakeRemaining:0,roam:{x:8,z:-9.8,floor:1}});
  const gates=["front","rear"].map(id=>target(game,id).stand);
  dormHunt(game,[],.025,4);
  assert(gates.includes(h.roam));
  const first=h.roam;Object.assign(h,first);
  dormHunt(game,[],.025,4);
  assert(gates.includes(h.roam)&&first!==h.roam);
});
