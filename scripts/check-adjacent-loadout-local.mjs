import {recommendedBotPerk} from "../src/bot-loadout.js";
import {recommendedMinorPerks} from "../src/minor-perks.js";
// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Adjacent tiers: <higher> <lower> <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock].
import assert from "node:assert/strict";
import {observeHunterBottlenecks} from "./observe-hunter-vision-local.mjs";
import {observeRoleAttack} from "./observe-role-attack-local.mjs";
import {observeShadow} from "./observe-shadow-local.mjs";
import {createBotArena} from "../src/bot-arena.js";
import {jobs,ghosts} from "../src/abilities.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
import {advanceRound} from "../src/team-round.js";
const [higher,lower,map,n,expert,block="0",hunterPerk="silent",minorMode="none"]=process.argv.slice(2),i=Number(n);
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
const original=Math.random;
let s=seed;
Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try{
  const context={map,scope:"standard",survivors:4,hunters:1,level:expert==="hunter"?higher:lower};
  const selected=hunterPerk==="recommended"?recommendedBotPerk("hunters",type,context):hunterPerk;
  const minors=minorMode==="recommended"?recommendedMinorPerks("hunters",type,context):[];
  const playerContext={...context,level:expert==="survivors"?higher:lower};
  const survivorBuilds=roles.map(role=>({role,perk:recommendedBotPerk("survivors",role,playerContext),minorPerks:recommendedMinorPerks("survivors",role,playerContext)}));
  const options={map,mapScope:"auto",survivorCount:roles.length,hunterCount:1,
    survivorsLevel:expert==="survivors"?higher:lower,huntersLevel:expert==="hunter"?higher:lower,
    survivors:survivorBuilds,hunters:[{role:type,perk:selected,minorPerks:minors}]};
  const game=createBotArena(options);
  const actors=[...Object.values(game.players),game.ghost];
  const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
  const observer=observeHunterBottlenecks(game),role=observeRoleAttack(game),shadow=observeShadow(game);
  const limit=game.seconds+30;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,()=>{observer.tick();role.tick();shadow.tick();});
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,survivorBuilds,hunterPerk:selected,minorPerks:minors,start,seconds:+game.team.time.toFixed(3),
    remainingSeconds:+game.seconds.toFixed(3),clockExpired:game.seconds<=0,result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,diagnostic:observer.finish(),roleAudit:role.finish(),shadowAudit:shadow.finish()}));
}finally{Math.random=original;}
