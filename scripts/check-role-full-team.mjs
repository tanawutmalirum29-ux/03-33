// Supplemental full-size 8v2 match completion; separate from the established
// Standard 4v1 benchmark. Use a fresh output folder per exact source tree.
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {jobs,ghosts} from "../src/abilities.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
import {advanceRound} from "../src/team-round.js";
const [map,index,expert]=process.argv.slice(2),i=Number(index);
const humans=Object.keys(jobs).filter(job=>job!=="raven"),types=Object.keys(ghosts).filter(type=>type!=="velcross"&&type!=="malphas");
assert(["dorm","hospital"].includes(map)&&[0,1,2].includes(i)&&["survivors","hunter","control"].includes(expert));
const seed=1413+i,roles=Array.from({length:8},(_,k)=>humans[(k+i*4)%humans.length]),pair=types.slice(i*2,i*2+2);
const original=Math.random;let s=seed;
Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try{
 const game=createBotArena({map,mapScope:"full",survivorCount:8,hunterCount:2,
  survivorsLevel:expert==="survivors"?"expert":"hard",huntersLevel:expert==="hunter"?"expert":"hard",
  survivors:roles.map(role=>({role,perk:"composure"})),hunters:pair.map(role=>({role,perk:"silent"}))});
 const actors=[...Object.values(game.players),game.ghost,game.partner];
 assert.equal(actors.length,10);
 const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]),limit=game.seconds+30;
 for(let seconds=0;!game.result&&seconds<limit;seconds++){
  advanceRound(game,{},1);
  if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,Math.round(performance.now()/1000));
 }
 assert.ok(game.result&&game.roundOutcome,"Incomplete match");
 const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
 assert.equal(survivors.length+opponents.length,10);
 console.log(JSON.stringify({map,seed,i,expert,roles,types:pair,start,seconds:+game.team.time.toFixed(3),result:game.result,reason:game.lossReason,winner,escaped,
  work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,survivors,opponents}));
}finally{Math.random=original}
