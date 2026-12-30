import {recommendedBotPerk} from "../src/bot-loadout.js";
import {resolvePerk} from "../src/ghost-perks.js";
// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Adjacent tiers: <higher> <lower> <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock].
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {jobs,ghosts} from "../src/abilities.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
import {advanceRound} from "../src/team-round.js";
const [higher,lower,map,n,expert,block="0"]=process.argv.slice(2),i=Number(n);
assert(["normal:easy","hard:normal","expert:hard"].includes(higher+":"+lower));
const groups=[
 ["runner","medic","blind","guard"],
 ["novice","electrician","journalist","psychologist"],
 ["engineer","magician","roman","kairos"],
 ["magician","blind","electrician","medic"],
 ["guard","psychologist","kairos","engineer"],
 ["journalist","roman","runner","novice"]
];
const hunters=["warden","doll","cursedDoll","blackout","shadow","osman"];
assert(["dorm","hospital"].includes(map)&&Number.isInteger(i)&&groups[i]);
assert(["survivors","hunter","control"].includes(expert)&&/^\d+$/.test(block));
assert(Object.keys(jobs).filter(job=>job!=="raven").every(job=>groups.flat().filter(id=>id===job).length===2));
assert.deepEqual(Object.keys(ghosts).filter(type=>type!=="velcross"&&type!=="malphas").sort(),hunters.slice().sort());
const seed=31001+i+Number(block)*20+(map==="hospital"?10:0),roles=groups[(i+Number(block))%6],type=hunters[i];
// Select the ordinary random default independently from the host RNG so
// both trials receive identical spawn points and random game stream.
const policy=process.env.ROLE_MAJOR_POLICY;assert(["old","proposed"].includes(policy));
const old=higher==="normal"?resolvePerk("random",type,true,()=>((Math.imul(seed^0x4d7c63,1664525)+1013904223)>>>0)/2**32):recommendedBotPerk("hunters",type);
const table=higher==="normal"?{warden:"fear",doll:"fear",cursedDoll:"fear",blackout:"fear",shadow:"hearing"}:{warden:"hearing",doll:"hearing",blackout:"fear",shadow:"hearing"};
const chosen=policy==="old"?old:table[type]??old;
const original=Math.random;
let s=seed;
Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try{
  const options={map,mapScope:"auto",survivorCount:roles.length,hunterCount:1,
    survivorsLevel:expert==="survivors"?higher:lower,huntersLevel:expert==="hunter"?higher:lower,
    survivors:roles.map(role=>({role,perk:"composure"})),hunters:[{role:type,perk:chosen}]};
  const game=createBotArena(options);
  const actors=[...Object.values(game.players),game.ghost];
  const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
  const limit=game.seconds+30;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1);
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,policy,old,chosen}));
}finally{Math.random=original;}
