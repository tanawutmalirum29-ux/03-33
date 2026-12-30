import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {clear,sight} from "../src/floor.js";
import {scoreSnapshot} from "../src/score-system.js";
test("Velcross can approach the observed dorm wall-edge positions by legal walking",()=>{
 const original=Math.random;let seed=75006;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 try{
  const g=createBotArena({map:"dorm",mapScope:"auto",survivorCount:4,hunterCount:1,survivorsLevel:"hard",huntersLevel:"normal",survivors:[{role:"raven"},{role:"medic"},{role:"guard"},{role:"journalist"}],hunters:[{role:"velcross",perk:"hearing"}]});
  const h=g.ghost,p=g.players[0];Object.assign(h,{x:-13.13,z:-10.5,floor:1,yaw:-Math.PI/2,active:true,wakeRemaining:0,delay:0,skillLock:300,recharge:300});
  Object.assign(p,{x:-17.01,z:-11.01,floor:1,bot:false,shield:0,lives:2,items:[]});
  for(const [id,q] of Object.entries(g.players))if(id!=="0")q.eliminated=true;
  assert(clear(h.x,h.z,h.floor,true,true,g)&&clear(p.x,p.z,p.floor,true,true,g)&&sight(h,p,g));
  let moved=false;
  for(let n=0;n<800&&!g.result;n++){advanceRound(g,{},.025);moved ||= Math.hypot(h.x+13.13,h.z+10.5)>1;assert(clear(h.x,h.z,h.floor,true,true,g));}
  assert(moved,"hunter must leave the fixed wall-edge position");
  assert(scoreSnapshot(g,h).heartsHit>0,"reached visible survivor by ordinary legal movement");
 }finally{Math.random=original;}
});
