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
const original=Math.random;
let s=seed;
Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try{
  const options={map,mapScope:"auto",survivorCount:roles.length,hunterCount:1,
    survivorsLevel:expert==="survivors"?higher:lower,huntersLevel:expert==="hunter"?higher:lower,
    survivors:roles.map(role=>({role,perk:"composure"})),hunters:[{role:type,perk:"listen"}]};
  const game=createBotArena(options);
  const actors=[...Object.values(game.players),game.ghost];
  const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
  const limit=game.seconds+30;
  const listen=[];let previous=0,wasListening=false,peak=0,hadLead=false;
  function observeListen(){
   const g=game.ghost;
   if(g.listenUses>previous){previous=g.listenUses;listen.push({use:previous,t:+game.team.time.toFixed(2),floor:g.floor,x:g.x,z:g.z,peak:0,lead:false});peak=0;hadLead=false;}
   if(g.listenTime>0){wasListening=true;peak=Math.max(peak,g.listenMarks?.length??0);hadLead||=!!g.listenLead;}
   if(wasListening&&!g.listenTime){wasListening=false;const q=listen.at(-1);if(q){q.peak=peak;q.lead=hadLead;q.end=+game.team.time.toFixed(2);}}
  }
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,observeListen);
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,listen}));
}finally{Math.random=original;}
