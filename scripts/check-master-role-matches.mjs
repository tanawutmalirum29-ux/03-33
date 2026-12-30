// Standalone real-game Master role benchmark. Does not alter legacy 18-role
// sample, old thresholds, player actions, physics or match outcomes.
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
import {recommendedMinorPerks} from "../src/minor-perks.js";
const [map,higher,side,blockRaw="0",size="standard"]=process.argv.slice(2);
const block=Number(blockRaw),lower=({normal:"easy",hard:"normal",expert:"hard"})[higher];
assert(lower&&["dorm","hospital"].includes(map)&&["hunter","survivors"].includes(side)&&Number.isInteger(block)&&block>=0&&["standard","full"].includes(size));
const roles=size==="full"?["raven","runner","medic","guard","blind","journalist","engineer","kairos"]:["raven","medic","guard","journalist"];
const foes=size==="full"?["velcross","osman"]:["velcross"];
const seed=75001+block*30+["normal","hard","expert"].indexOf(higher)*4+Number(map==="hospital")*2+Number(side==="hunter")+Number(size==="full")*120;
let s=seed;const original=Math.random;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try {
 const game=createBotArena({map,mapScope:"auto",survivorCount:roles.length,hunterCount:foes.length,
   survivorsLevel:side==="survivors"?higher:lower,huntersLevel:side==="hunter"?higher:lower,
   survivors:roles.map(role=>({role,minorPerks:role==="raven"?["closeCall","beyondInstinct"]:recommendedMinorPerks("survivors",role)})),
   hunters:foes.map(role=>({role,minorPerks:role==="velcross"?["predatorInstinct","killingRhythm"]:recommendedMinorPerks("hunters",role)}))});
 const start=[...Object.values(game.players),game.ghost,...(game.partner?[game.partner]:[])].map(p=>({x:p.x,z:p.z,floor:p.floor,role:p.job||p.type,perk:p.perk,minor:p.minorPerks}));
 assert.equal(start.length,roles.length+foes.length);
 const limit=game.seconds+30;
 for(let i=0;!game.result&&i<limit;i++){
   advanceRound(game,{},1);
   if(i%120===0)console.error(map,higher,side,size,i+1,Math.round(performance.now()/1000));
 }
 assert(game.result&&game.roundOutcome,"Incomplete real match");
 const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
 assert.equal(survivors.length+opponents.length,start.length);
 console.log(JSON.stringify({map,higher,lower,side,size,seed,block,start,winner,escaped,seconds:+game.team.time.toFixed(3),work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,survivors,opponents}));
}finally{Math.random=original;}
