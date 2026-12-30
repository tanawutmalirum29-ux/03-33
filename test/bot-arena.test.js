import test from "node:test";
import assert from "node:assert/strict";
import {BotArena,createBotArena} from "../src/bot-arena.js";
import {dormClear,dormRoute} from "../src/dorm-path.js";
import {arenaOptions,arenaPerks,shuffleArena} from "../src/arena-config.js";
import {newGame} from "../src/game.js";
import {jobs,ghosts} from "../src/abilities.js";
import {finishRound} from "../src/round-outcome.js";
import {roundSummaryTitle} from "../src/round-summary-ui.js";
import {dormProfiles,scopeIds,isArena,scopeName} from "../src/map-scope.js";
import {specialistDefense} from "../src/arena-tactics.js";
import {tacticalDashYaw} from "../src/ghost-powers.js";
import {chaseAt,DROP_SECONDS} from "../src/chase-plan.js";
import {dormHunt,dormSurvivor} from "../src/dorm-ai.js";
import {target} from "../src/dorm-quests.js";

test("an all-AI match has two extra upstairs routes and no observer seat",()=>{
  const g=createBotArena(()=>.5);
  assert.equal(g.dorm.profileId,"arena");
  assert(!scopeIds.includes("arena"));
  assert.equal(g.ghost.slot,null);assert.equal(g.ghost.difficulty,"expert");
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

const custom={
  survivorCount:8,hunterCount:2,mapScope:"full",
  survivors:["kairos","electrician","psychologist","engineer","roman","medic","journalist","blind"]
    .map(role=>({role,perk:"quiet"})),
  hunters:[{role:"cursedDoll",perk:"listen"},{role:"osman",perk:"trace"}]
};
for(const map of ["dorm","hospital","arena"])test(map+" exhibition honors all ten slots, perks and both hunter cameras",()=>{
  const a=new BotArena({...custom,map},()=>.39),g=a.game;
  assert.ok(isArena(g));
  assert.equal(!!g.hospital,map==="hospital");
  assert.equal(scopeName(g.hospital??g.dorm),map==="arena"?"arena":"full");
  assert.equal(a.tracks.length,10);
  assert.equal(g.roundOutcomeRoster.survivors.length,8);
  assert.equal(g.roundOutcomeRoster.hunters.length,2);
  assert.deepEqual(a.tracks.map(t=>({role:t.actor.job??t.actor.type,perk:t.actor.perk})),[...custom.survivors,...custom.hunters]);
  assert(Object.values(g.players).every(p=>p.bot&&Number.isFinite(p.x)&&Number.isFinite(p.z)));
  const first=g.ghost,second=g.partner;
  for(const h of [first,second]){
    assert.equal(h.slot,null);assert.equal(h.difficulty,"expert");
  }
  a.advance(.1);
  assert.ok(g.team.time>0);
  assert.match(a.progress,/หนีแล้ว 0\/8$/);
  for(let i=0;i<10;i++){
    a.select(i);
    assert.equal(a.index,i);
    assert(a.technique);
    a.withView((round,actor,slot)=>{
      assert.equal(slot==null?round.ghost:round.players[slot],actor);
      if(i>=8)assert.equal(a.camera.yaw,actor.yaw-Math.PI);
    });
    assert.equal(g.ghost,first);assert.equal(g.partner,second);
  }
  assert.throws(()=>a.withView(()=>{throw Error("render failed");}),/render failed/);
  assert.equal(g.ghost,first);
  assert.equal(g.partner,second);
  a.cycle(1);assert.equal(a.index,0);
  a.cycle(-1);assert.equal(a.index,9);
  (g.hospital??g.dorm).escapedSlots.push(0,1,2,3);
  assert.equal(a.escaped,"4/8");
  finishRound(g,"won");
  assert.equal(roundSummaryTitle(g,-1),"เสมอ");
});

test("team sizes preserve edited seats, validate perks and enforce a single photo world",()=>{
  const draft=arenaOptions({...custom,survivorCount:0,hunterCount:77,
    hunters:[{role:"osman",perk:"restless"},{role:"osman",perk:"listen"}]});
  assert.equal(draft.survivorCount,1);
  assert.equal(draft.hunterCount,2);
  assert.equal(draft.hunters[0].role,"osman");
  assert.notEqual(draft.hunters[1].role,"osman");
  assert.notEqual(draft.hunters[0].perk,"restless");
  const restored=arenaOptions({...draft,survivorCount:8,hunterCount:1});
  assert.deepEqual(restored.survivors,custom.survivors);
  const bad=arenaOptions({map:"bad",mapScope:"bad",survivors:[{role:"electrician",perk:"mastery"},{role:"constructor"}]});
  assert.equal(bad.mapScope,"auto");assert.equal(bad.map,"arena");
  assert.notEqual(bad.survivors[0].perk,"mastery");
  assert.equal(bad.survivors[1].role,"guard");
});

test("random teams retain the chosen arena and counts, use legal perks and can draw every role",()=>{
  const draft=arenaOptions({...custom,map:"hospital",mapScope:"large"}),before=JSON.stringify(draft);
  for(const [team,roles] of [["survivors",jobs],["hunters",ghosts]]){
    const ids=Object.keys(roles);
    ids.forEach((id,i)=>{
      const cfg=shuffleArena(draft,()=>(i+.5)/ids.length);
      assert.equal(cfg.map,draft.map);assert.equal(cfg.mapScope,"large");
      assert.equal(cfg.survivorCount,8);assert.equal(cfg.hunterCount,2);
      assert.equal(cfg[team][0].role,id);
      assert.equal(new Set(cfg[team].map(x=>x.role)).size,cfg[team].length);
      assert(cfg[team].every(x=>arenaPerks(team,x.role).includes(x.perk)));
    });
  }
  assert.equal(JSON.stringify(draft),before);
});

test("one-on-one auto and manual scopes are independent from ordinary solo rounds",()=>{
  for(const map of ["hospital","dorm"]){
    for(const [mapScope,expected] of [["auto","compact"],["standard","standard"],["large","large"]]){
      const a=new BotArena({map,mapScope,survivorCount:1,hunterCount:1}),g=a.game;
      assert.equal(a.tracks.length,2);
      assert.equal(g.partner,undefined);assert(g.rescuePilot&&g.selfRevive);
      assert.equal(scopeName(g.hospital??g.dorm),expected);
      assert.equal(a.escaped,"0/1");
      assert(isArena(g));
      assert(!isArena(newGame([0],{map,dormV2:true,mapScope})));
    }
  }
  const g=newGame([0,1],{map:"arena",dormV2:true,botSlots:[0],secondGhost:{slot:1,type:"doll"}});
  assert(!isArena(g));
});
