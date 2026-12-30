// Targeted real-host match matrix for Vesper outside Standard 4v1.
// No forced action, warp, cooldown or hidden input.
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {observeShadow} from "./observe-shadow-local.mjs";
import {observeHunterBottlenecks} from "./observe-hunter-vision-local.mjs";
import {asHunter} from "../src/hunters.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
import {resolveScope,scopeName} from "../src/map-scope.js";
const [higher,map,key,blockRaw="0",perk="silent"]=process.argv.slice(2),block=Number(blockRaw);
const tiers={normal:"easy",hard:"normal",expert:"hard"},lower=tiers[higher];
const cases={
 compact:{roles:["runner","magician"],hunters:["shadow"]},
 large:{roles:["blind","novice","medic","electrician","roman","kairos"],hunters:["shadow"]},
 pair:{roles:["blind","novice","medic","electrician","roman","kairos"],hunters:["blackout","shadow"]},
 full:{roles:["runner","magician","blind","novice","medic","electrician","roman","kairos"],hunters:["shadow","osman"]},
};
assert(lower&&["dorm","hospital"].includes(map)&&cases[key]&&Number.isInteger(block)&&block>=0);
const {roles,hunters:foes}=cases[key],seed=56101+Object.keys(cases).indexOf(key)*100+Number(map==="hospital")*20+block;
const original=Math.random;let s=seed;
Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try{
 const game=createBotArena({map,mapScope:"auto",survivorCount:roles.length,hunterCount:foes.length,survivorsLevel:lower,huntersLevel:higher,survivors:roles.map(role=>({role,perk:"composure"})),hunters:foes.map(role=>({role,perk:role==="shadow"?perk:"silent"}))});
 const actors=[...Object.values(game.players),game.ghost,...(game.partner?[game.partner]:[])],vesper=actors.find(a=>a.type==="shadow"),start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
 const scope=scopeName(game.hospital??game.dorm);assert.equal(scope,resolveScope("auto",roles.length));
 const observer=asHunter(game,vesper,()=>observeHunterBottlenecks(game)),shadow=asHunter(game,vesper,()=>observeShadow(game));
 const limit=game.seconds+30;
 for(let t=0;!game.result&&t<limit;t++){
  advanceRound(game,{},1,()=>asHunter(game,vesper,()=>{observer.tick();shadow.tick();}));
  if(t%120===0)console.error(higher,map,key,block,t+1,vesper.catches,Math.round(performance.now()/1000));
 }
 assert(game.result&&game.roundOutcome);
 const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;assert.equal(survivors.length+opponents.length,actors.length);
 console.log(JSON.stringify({higher,lower,map,key,block,seed,scope,roles,types:foes,perk,start,winner,escaped,seconds:+game.team.time.toFixed(3),remainingSeconds:+game.seconds.toFixed(3),clockExpired:game.seconds<=0,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,survivors,opponents,diagnostic:observer.finish(),shadowAudit:shadow.finish()}));
}finally{Math.random=original;}
