// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Run node scripts/check-role-matches.mjs <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock]
// Same deterministic headless game, with an explicit ordinary Trace loadout and passive observation.
import {recommendedBotPerk} from "../src/bot-loadout.js";
import {observeWindowChases} from "./window-chase-observer.mjs";
import {observeDefenseResources} from "./defense-resource-observer.mjs";
import {observeOsmanCounter} from "./osman-counter-observer.mjs";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {jobs,ghosts} from "../src/abilities.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
import {advanceRound} from "../src/team-round.js";
const [map,n,expert,block="0"]=process.argv.slice(2),i=Number(n);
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
    survivorsLevel:expert==="survivors"?"expert":"hard",huntersLevel:expert==="hunter"?"expert":"hard",
    survivors:roles.map(role=>({role,perk:process.env.ROLE_LOADOUT==="recommended"?recommendedBotPerk("survivors",role):"composure"})),hunters:[{role:type,perk:"trace"}]};
  const game=createBotArena(options);
  const actors=[...Object.values(game.players),game.ghost];
  const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
  const observer=process.env.ROLE_WINDOWS==="1"?observeWindowChases(game):null;
  const defense=process.env.ROLE_RESOURCES==="1"?observeDefenseResources(game):null;
  const photo=type==="osman"&&process.env.ROLE_OSMAN==="1"?observeOsmanCounter(game):null;
  const limit=game.seconds+30,trace=[];
  let lastChannel=0,lastArrival=game.ghost.traceArrivalSeq||0;
  function observeTrace(){
    const h=game.ghost,t=game.team.time;
    if(h.traceChannel&&h.traceChannel.seq!==lastChannel){
      lastChannel=h.traceChannel.seq;
      trace.push({seq:lastChannel,id:h.traceChannel.id,start:+t.toFixed(3),from:[h.x,h.z,h.floor],
        target:[h.traceChannel.x,h.traceChannel.z,h.traceChannel.floor],hits:h.catches||0});
    }
    const arrival=h.traceArrivalSeq||0;
    if(arrival!==lastArrival){
      lastArrival=arrival;const q=trace.at(-1);
      if(q){q.arrived=+t.toFixed(3);q.landing=[h.x,h.z,h.floor];q.hitsAtArrival=h.catches||0;q.hitsWithin10=0;}
    }
    for(const q of trace)if(q.arrived!=null&&t-q.arrived<=10)q.hitsWithin10=(h.catches||0)-q.hitsAtArrival;
  }
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,()=>{observeTrace();observer?.tick();defense?.tick();photo?.tick();});
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,trace,...(observer?{windowChases:observer.finish()}:{}),...(defense?{resources:defense.finish(),rescueStats:game.rescueStats}:{}),...(photo?{osman:photo.finish()}:{} )}));
}finally{Math.random=original;}
