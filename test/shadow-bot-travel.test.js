import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {shadowCells,inspectShadowDash,inShadowZone} from "../src/shadow-zone.js";
import {shadowBotTravelEnter,shadowBotIntent,shadowBotTravelAllowed,shadowBotNeedsTravelRoute,shadowActive,beginShadowRush,tickShadowRush,shadowGapTick,endShadow,SHADOW} from "../src/shadow-skill.js";
import {pulseQuestWorkSound} from "../src/hearing.js";
import {INITIAL_SKILL_LOCK} from "../src/hunter-skill-lock.js";

function fixture(map,level="expert"){
 const game=createBotArena({map,mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:level,hunters:[{role:"shadow",perk:"silent"}]});
 const g=game.ghost;
 Object.assign(g,{active:true,wakeRemaining:0,skillLock:INITIAL_SKILL_LOCK,delay:0,stun:0,recharge:0});
 // A genuine navigable strip. The fixture supplies only a public route
 // waypoint, not a survivor position, and the host moves every rush.
 for(const p of shadowCells(game,g,{radius:12}).slice(0,5000)){
  if(!inShadowZone(game,p))continue;
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   let q=p;
   for(let n=0;n<4;n++){const r=inspectShadowDash(game,q,yaw);if(!r.success||r.distance<1.9||r.end.floor!==p.floor)break;q=r.end;}
   if(Math.hypot(q.x-p.x,q.z-p.z)>7.5){Object.assign(g,p,{yaw});return {game,g,goal:q};}
  }
 }
 throw Error("no legal corridor");
}
for(const map of ["dorm","hospital"])test(map+": Vesper uses real shadow rushes to reach a public waypoint with no observed survivor",()=>{
 const {game,g,goal}=fixture(map);
 const start={x:g.x,z:g.z},initial=Math.hypot(goal.x-g.x,goal.z-g.z);
 assert(shadowBotTravelEnter(game,g,goal,4.5));
 let count=0,elapsed=0;
 while(shadowActive(g)&&count<6){
  const intent=shadowBotIntent(game,g,null,4.5);
  if(intent.cancel){endShadow(g);elapsed+=SHADOW.reform;break;}
  assert(intent.dash);
  g.yaw=intent.yaw;assert(beginShadowRush(game,g));
  tickShadowRush(game,g,SHADOW.travel);
  assert(g.shadowLastDash.success);assert.equal(g.floor,goal.floor);
  assert(inShadowZone(game,g));
  elapsed+=SHADOW.travel+SHADOW.gap;
  shadowGapTick(g,SHADOW.gap);count++;
 }
 assert(count>=3);
 assert(initial-Math.hypot(goal.x-g.x,goal.z-g.z)>4.5*elapsed);
 assert(Math.hypot(g.x-start.x,g.z-start.z)>5.5);
 assert.equal(g.recharge,SHADOW.cooldown);
});
test("Normal tier never consumes its ability for planned idle travel",()=>{
 const {game,g,goal}=fixture("dorm","normal");
 assert.equal(shadowBotTravelEnter(game,g,goal,4.5),false);
 assert.equal(g.recharge,0);
});

test("Echo-equipped Vesper finishes its rush before redirecting to a genuinely heard work cue",()=>{
 const {game,g,goal}=fixture("dorm");g.perk="shadowEcho";
 const origin={x:g.x,z:g.z,floor:g.floor,v2:true};
 assert(shadowBotTravelEnter(game,g,goal,4.5));
 const first=shadowBotIntent(game,g,null,4.5);assert(first.dash);
 g.yaw=first.yaw;assert(beginShadowRush(game,g));
 const p=game.players[0];Object.assign(p,origin,{downed:false,hidden:false,eliminated:false,escaped:false});
 assert(pulseQuestWorkSound(game,p,"0"));assert.equal(g.trail.kind,"questWork");
 assert.equal(shadowBotNeedsTravelRoute(g),false);
 tickShadowRush(game,g,SHADOW.travel);assert(g.shadowLastDash.success);
 assert.equal(shadowBotNeedsTravelRoute(g),false);
 shadowGapTick(g,SHADOW.gap);assert(shadowBotNeedsTravelRoute(g));
 // The route to the new audible cue is only 2m, so ordinary walking is
 // faster than a new shadow dash+reform. Exit rather than continuing ahead.
 const redirected=shadowBotIntent(game,g,null,4.5,origin);assert(redirected.cancel);
});

test("Hard and Expert Vesper can consider legal patrol routes across authored scopes, even as secondary; controls and Normal stay unchanged",()=>{
 for(const map of ["dorm","hospital"])for(const [count,scope] of [[2,"compact"],[4,"standard"],[6,"large"],[8,"full"]]){
  const game=createBotArena({map,mapScope:scope,survivorCount:count,hunterCount:2,huntersLevel:"hard",hunters:[{role:"blackout",perk:"silent"},{role:"shadow",perk:"silent"}]});
  const h=game.partner;assert.equal(h.type,"shadow");assert(shadowBotTravelAllowed(game,h),map+scope);assert(!shadowBotTravelAllowed(game,game.ghost));
  h.slot=9;assert(!shadowBotTravelAllowed(game,h));h.slot=null;h.difficulty="normal";
  // Actual arena overrides difficulty, so use a Normal arena to test gate.
  const normal=createBotArena({map,mapScope:scope,survivorCount:count,hunterCount:1,huntersLevel:"normal",hunters:[{role:"shadow",perk:"silent"}]});
  assert(!shadowBotTravelAllowed(normal,normal.ghost),map+scope);
 }
});
