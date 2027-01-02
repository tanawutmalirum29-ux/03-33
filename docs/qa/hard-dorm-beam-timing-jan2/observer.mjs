// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Adjacent tiers: <higher> <lower> <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock].
import assert from "node:assert/strict";
import {beamCanStun,facesLight} from "../src/game.js";
import {botDefensiveBeam} from "../src/bot-defense-budget.js";
import {remainingLightStuns,activeLight,lightCharge} from "../src/inventory.js";
import {distance,sight} from "../src/floor.js";
import {samePhotoDimension} from "../src/world-dimension.js";
import {isCloaked} from "../src/ghost-powers.js";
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
  const game=createBotArena(options);
  const actors=[...Object.values(game.players),game.ghost];
  const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
  const observer=observeHunterBottlenecks(game),windows=observeWindowChases(game),resources=observeDefenseResources(game);
  const audit={};
  let last=-1;
  function beamAudit(){
    const t=game.team.time;if(t-last<.125-1e-6)return;last=t;
    const h=game.ghost;
    for(const [slot,p] of Object.entries(game.players)){
      const a=audit[slot]??={role:p.job,visible:0,eligible:0,policy:0,lit:0,eligibleUnlit:0,actualChargeMax:0,possibleRun:0,maxPossibleRun:0,possibleEpisodes:[],chargeEpisodes:[],chargeActive:null};
      const d=distance(p,h),yaw=Math.atan2(p.x-h.x,p.z-h.z);
      const seen=!p.downed&&!p.eliminated&&!p.escaped&&!p.hidden&&h.active&&!h.delay&&!isCloaked(h)&&p.floor===h.floor&&samePhotoDimension(p,h)&&d<=5&&sight(p,h,game);
      const legal=seen&&remainingLightStuns(p)>0&&!h.beamRest&&!h.beamResisting&&!h.frozen&&beamCanStun(game,{...p,light:true,yaw,pitch:0});
      const policy=seen&&botDefensiveBeam(game,p,h);
      if(seen)a.visible++;if(legal)a.eligible++;if(policy)a.policy++;if(p.light&&seen)a.lit++;if(legal&&!p.light)a.eligibleUnlit++;
      if(legal){if(a.possibleRun===0)a.possibleStart=t;a.possibleRun+=.125;a.maxPossibleRun=Math.max(a.maxPossibleRun,a.possibleRun);}
      else if(a.possibleRun){if(a.possibleRun>=.5)a.possibleEpisodes.push({start:a.possibleStart,duration:a.possibleRun});a.possibleRun=0;}
      const c=p.beamCharge||0;a.actualChargeMax=Math.max(a.actualChargeMax,c);
      if(c>0){a.chargeActive??={start:t,max:0};a.chargeActive.max=Math.max(a.chargeActive.max,c);}
      else if(a.chargeActive){a.chargeEpisodes.push({...a.chargeActive,end:t,endState:{seen,legal,policy,lit:!!p.light,dist:+d.toFixed(2),front:facesLight(h,p),recovery:h.attack?.phase??null,stun:h.stun,rest:h.beamRest,quota:remainingLightStuns(p),battery:lightCharge(activeLight(p)),down:!!p.downed}});a.chargeActive=null;}
    }
  }
  const limit=game.seconds+30;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,()=>{observer.tick();windows.tick();resources.tick();beamAudit();});
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,loadouts:{survivors:options.survivors,hunters:options.hunters},windowChases:windows.finish(),resources:resources.finish(),rescueStats:game.rescueStats,diagnostic:observer.finish(),beamAudit:audit}));
}finally{Math.random=original;}
