import test from "node:test";
import assert from "node:assert/strict";
import { practiceOptions, practicePerks, practiceOpponentPerks, createPracticeGame } from "../src/practice.js";
import { newGame, step, stateFor } from "../src/game.js";
import { clear, panel, north } from "../src/floor.js";
import { PERKS,eligiblePerks } from "../src/ghost-perks.js";
import { HUMAN_PERKS,eligibleHumanPerks } from "../src/survivor-perks.js";
import { addItem } from "../src/inventory.js";
import { beginDown } from "../src/rescue.js";
import { target } from "../src/dorm-quests.js";
import { solveDormView } from "../src/dorm-ai.js";

test("training validates role, professions, ghost, difficulty, bot count and eligible perk",()=>{
 assert.deepEqual(practiceOptions({side:"other",job:"bad",ghostType:"bad",difficulty:"no",count:99,perk:"golden"}),{side:"human",job:"runner",ghostType:"warden",difficulty:"normal",count:7,perk:null,humanPerk:"composure",map:"dorm",opponentPerk:"random"});
 assert.equal(practiceOptions({side:"ghost",count:0,perk:"doom"}).count,0);
 assert(!practicePerks({side:"ghost",count:1}).includes("doom"));
 assert(!practicePerks({side:"ghost",ghostType:"doll",count:4}).includes("restless"));
 assert.equal(practiceOptions({side:"ghost",ghostType:"doll",perk:"restless"}).perk,"lightborn");
 assert.equal(practiceOptions({side:"ghost",ghostType:"blackout",perk:"restless"}).perk,"restless");
});
test("all ghost types train with the real ghost as host, correct bots, and valid spawn",()=>{
 for(const type of ["warden","doll","blackout"]){
  const g=createPracticeGame({side:"ghost",ghostType:type,count:4,perk:"golden",difficulty:"hard"});
  assert.equal(g.ghost.slot,0);assert(g.ghost.active);assert.equal(g.ghost.delay,0);
  assert.equal(g.ghost.type,type);assert.equal(g.ghost.perk,"golden");assert.equal(g.ghost.difficulty,"hard");
  assert.equal(Object.keys(g.players).length,4);assert(Object.values(g.players).every(p=>p.bot&&p.lives===2));
  assert(clear(g.ghost.x,g.ghost.z,g.ghost.floor,false,false,g));assert(g.rescuePilot);
 }
});
test("human practice uses normal career, independent AI and same two lives; normal story remains untouched",()=>{
 const g=createPracticeGame({side:"human",job:"medic",ghostType:"blackout",count:2});
 assert.equal(g.ghost.slot,null);assert(g.ghost.active);assert.equal(g.players[0].job,"medic");assert(!g.players[0].bot);
 assert(g.players[1].bot&&g.players[2].bot);assert.equal(g.players[0].lives,2);
 assert.equal(new Set(Object.values(g.players).map(p=>p.job)).size,3);
 assert(g.rescuePilot);assert(!g.practice.perk);
 const normal=newGame([0]);
 assert(!normal.ghost.active);assert(!normal.practice);
});
test("restarting practice creates a fresh world rather than mutating existing game",()=>{
 const o={side:"ghost",ghostType:"warden",count:2,perk:"golden"};
 const g=createPracticeGame(o);step(g,{0:{yaw:Math.PI,forward:1,right:0,pitch:0,run:false}},.025);
 g.ghost.catches=9;g.players[1].lives=0;
 const h=createPracticeGame(g.practice);assert.equal(h.ghost.catches,0);assert.equal(h.players[1].lives,2);
 assert.equal(h.ghost.perk,"golden");
});
test("each eligible ghost perk can be selected in practice and uses authoritative rules",()=>{
 for(const ghostType of ["warden","doll","blackout"]){
  const options={side:"ghost",ghostType,count:4};
  for(const perk of practicePerks(options)){
   const g=createPracticeGame({...options,perk});
   assert.equal(g.ghost.perk,perk);
   assert(g.ghost.active);
   assert.equal(g.ghost.attack,null);
   assert.equal(g.ghost.recharge,0);
   assert.equal(g.ghost.perkRecharge||0,0);
  }
 }
});

test("human practice can reproduce every eligible ghost perk, reset or randomize, never bypass eligibility",()=>{
 for(const ghostType of ["warden","doll","blackout"])for(const count of [0,1,3]){
  const options={side:"human",ghostType,count};
  const allowed=practiceOpponentPerks(options);assert.deepEqual(allowed,eligiblePerks(ghostType,count>=1));
  for(const opponentPerk of allowed){
   const g=createPracticeGame({...options,opponentPerk,humanPerk:"economy"});
   assert.equal(g.ghost.perk,opponentPerk);assert.equal(g.players[0].perk,"economy");
   assert.equal(g.practice.opponentPerk,opponentPerk);
   assert.equal(createPracticeGame(g.practice).ghost.perk,opponentPerk);
  }
  const random=createPracticeGame(options);assert(allowed.includes(random.ghost.perk));
  const bare=createPracticeGame({...options,opponentPerk:"none"});assert(!bare.ghost.perk);
 }
 assert.equal(practiceOptions({side:"human",count:0,opponentPerk:"doom"}).opponentPerk,"random");
 assert.equal(practiceOptions({side:"human",ghostType:"doll",opponentPerk:"restless"}).opponentPerk,"random");
 assert.equal(practiceOptions({side:"human",opponentPerk:["golden"]}).opponentPerk,"random");
});
test("ghost practice sets one chosen perk for all survivor bots, keeps own choice and supports no perk only in practice",()=>{
 for(const count of [1,2,3,4]){
  const o={side:"ghost",ghostType:"warden",count,perk:"golden"};
  for(const opponentPerk of practiceOpponentPerks(o)){
   const game=createPracticeGame({...o,opponentPerk});
   assert.equal(game.ghost.perk,"golden");
   assert(Object.values(game.players).every(p=>p.bot&&p.perk===opponentPerk));
   assert.equal(Object.keys(game.players).length,count);
   assert(Object.values(createPracticeGame(game.practice).players).every(p=>p.perk===opponentPerk));
  }
  assert(Object.values(createPracticeGame({...o,opponentPerk:"none"}).players).every(p=>p.perk==null));
  assert(Object.values(createPracticeGame(o).players).every(p=>Object.hasOwn(HUMAN_PERKS,p.perk)));
 }
 assert.equal(practiceOptions({side:"ghost",opponentPerk:"doom"}).opponentPerk,"random");
});
test("configured counterplay uses actual timed rescue and repair rules without changing ordinary rounds",()=>{
 const doom=createPracticeGame({side:"human",count:1,humanPerk:"endurance",opponentPerk:"doom"});
 beginDown(doom,doom.players[0],{});assert.equal(doom.players[0].perk,"composure");assert.equal(doom.players[0].downed.remaining,50);
 const repair=createPracticeGame({side:"human",humanPerk:"mechanic",opponentPerk:"machine",count:0});
 repair.ghost.active=false;repair.ghost.wakeRemaining=5000;
 const p=repair.players[0],station=target(repair,"tools");
 Object.assign(p,station.stand,{yaw:Math.atan2(station.dx,station.dz),pitch:0});
 const tick=extra=>step(repair,{0:{yaw:p.yaw,pitch:0,forward:0,right:0,light:false,...extra}},.025);
 tick({use:true});assert.equal(p.work?.id,"tools");
 const visible={};for(let i=0;i<4800&&p.work;i++){visible.work=stateFor(repair,0).players[0].work;const work=solveDormView(repair,visible,.025);tick(work?{work}:{});}
 assert(!p.work);assert(repair.dorm.done.includes("tools"));assert.equal(p.perk,"composure");assert.notEqual(repair.ghost.perk,"machine");
 for(const map of ["dorm","hospital"]){const fixture=createPracticeGame({map,side:"human",count:1});assert.equal(!!fixture.hospital,map==="hospital");assert.equal(!!fixture.dorm,map==="dorm");assert(fixture.ghost.active);}
 const normal=newGame([0,1,2],{ghostSlot:2,ghostPerk:"doom",humanPerks:{0:"endurance"},rescuePilot:true});
 assert(!normal.practice);assert(!("practice" in stateFor(normal,2)));assert(!("perk" in stateFor(normal,0).ghost));assert(!("perk" in stateFor(normal,2).players[0]));
});

test("actual practice constructor starts every hunter with active skill unlocked, unlike a normal round",async()=>{
 const {newGame}=await import("../src/game.js");
 const {hunterSkillLocked,INITIAL_SKILL_LOCK}=await import("../src/hunter-skill-lock.js");
 for(const map of ["dorm","hospital"])for(const ghostType of ["warden","doll","blackout","cursedDoll","shadow"]){
  const g=createPracticeGame({map,side:"ghost",ghostType,count:0});
  assert.equal(g.ghost.skillLock,0);assert(!hunterSkillLocked(g.ghost));
 }
 const normal=newGame([0,8],{dormV2:true,ghostSlot:8,ghostType:"shadow"});
 assert.equal(normal.ghost.skillLock,INITIAL_SKILL_LOCK);assert(hunterSkillLocked(normal.ghost));
});
test("unmodified Shadow Crawler practice spawn immediately activates and faces contiguous walkable shadow",async()=>{
 const {useShadow,shadowActive,beginShadowRush,tickShadowRush,SHADOW}=await import("../src/shadow-skill.js");
 const {inShadowZone,inspectShadowDash}=await import("../src/shadow-zone.js");
 for(const map of ["dorm","hospital"])for(const count of [0,3,8]){
  const g=createPracticeGame({map,side:"ghost",ghostType:"shadow",count}),p=g.ghost;
  assert(inShadowZone(g,p),JSON.stringify({map,count,p}));const lane=inspectShadowDash(g,p,p.yaw);assert(lane.success);assert(lane.path.every(q=>inShadowZone(g,q)),"practice facing must allow walking too");
  assert(useShadow(g,p));assert(shadowActive(p));assert(!p.shadowRush);
  assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);assert(p.shadowLastDash.success);assert.equal(p.recharge,0);
 }
});
