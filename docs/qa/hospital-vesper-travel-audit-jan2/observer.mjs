// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Adjacent tiers: <higher> <lower> <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock].
import assert from "node:assert/strict";
import {observeHunterBottlenecks} from "./observe-hunter-bottlenecks.mjs";
import {recommendedBotPerk} from "../src/bot-loadout.js";
import {recommendedMinorPerks} from "../src/minor-perks.js";
import {observeWindowChases} from "./window-chase-observer.mjs";
import {observeDefenseResources} from "./defense-resource-observer.mjs";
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
  const survivorLevel=expert==="survivors"?higher:lower,hunterLevel=expert==="hunter"?higher:lower;
  const context={map,scope:"standard",survivors:4,hunters:1};
  const load=(side,role,level)=>({role,perk:recommendedBotPerk(side,role,{...context,level}),minorPerks:recommendedMinorPerks(side,role,{...context,level})});
  const options={map,mapScope:"auto",survivorCount:roles.length,hunterCount:1,survivorsLevel:survivorLevel,huntersLevel:hunterLevel,
    survivors:roles.map(role=>load("survivors",role,survivorLevel)),hunters:[load("hunters",type,hunterLevel)]};
  const game=createBotArena(options);game.__shadowTravelAudit={};
  const actors=[...Object.values(game.players),game.ghost];
  const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
  const observer=observeHunterBottlenecks(game),windows=observeWindowChases(game),resources=observeDefenseResources(game);
  const g=game.ghost,audit={activations:0,dashes:0,successfulDashes:0,failedDashes:0,entryDashes:0,attackReform:0,ends:{},episodes:[],activeSeconds:0,readyPatrolSeconds:0};
  let lastActive=false,lastRush=0,lastSeq=0,lastDash=null,episode=null,lastTime=game.team.time;
  function skillAudit(){
    const now=game.team.time,dt=Math.max(0,now-lastTime);lastTime=now;
    if(g.shadowActive){audit.activeSeconds+=dt;if(!lastActive){audit.activations++;episode={at:now,from:{x:g.x,z:g.z,floor:g.floor},hadTrail:!!g.trail,catchStart:g.catches,dashes:0,distance:0};}}
    if(!g.shadowActive&&!g.recharge&&g.active&&!g.stun&&!g.delay&&!g.attack&&!g.transit&&!g.trail&&g.roam)audit.readyPatrolSeconds+=dt;
    if(g.shadowDashSeq&&g.shadowDashSeq!==lastRush){lastRush=g.shadowDashSeq;audit.dashes++;if(g.shadowRush?.entry)audit.entryDashes++;if(episode)episode.dashes++;}
    if(g.shadowLastDash&&g.shadowLastDash!==lastDash){lastDash=g.shadowLastDash;if(lastDash.success)audit.successfulDashes++;else audit.failedDashes++;if(episode)episode.distance+=Number(lastDash.distance)||0;}
    if(!g.shadowActive&&lastActive){const reason=g.shadowReason||'unknown';audit.ends[reason]=(audit.ends[reason]||0)+1;if(reason==='attack')audit.attackReform++;if(episode){episode.end=now;episode.reason=reason;episode.to={x:g.x,z:g.z,floor:g.floor};episode.catchEnd=g.catches;audit.episodes.push(episode);episode=null;}}
    lastActive=!!g.shadowActive;
  }
  const limit=game.seconds+30;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,()=>{observer.tick();windows.tick();resources.tick();skillAudit();});
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,loadouts:{survivors:options.survivors,hunters:options.hunters},windowChases:windows.finish(),resources:resources.finish(),rescueStats:game.rescueStats,shadowAudit:audit,travelDecisionAudit:game.__shadowTravelAudit,diagnostic:observer.finish()}));
}finally{Math.random=original;}
