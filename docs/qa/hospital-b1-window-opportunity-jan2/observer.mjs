// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Adjacent tiers: <higher> <lower> <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock].
import assert from "node:assert/strict";
import {chaseAt} from "../src/chase-plan.js";
import {wallProjection} from "../src/roman-wall-geometry.js";
import {sight} from "../src/floor.js";
import {isCloaked} from "../src/ghost-powers.js";
import {samePhotoDimension} from "../src/world-dimension.js";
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
  const obstacles={samples:0,visibleThreat:0,near2_4:0,near5:0,near8:0,near5Visible:0,near5Busy:0,near5Recovery:0,near5Shield:0,near5Stun:0,palletNear5:0,vaultStarts:0,examples:[],windowIds:{}};
  const activeVault=new WeakMap();
  let last=-1;
  const audit=()=>{
    const now=game.team.time;if(now-last<.125-1e-6)return;last=now;obstacles.samples++;
    const g=game.ghost;
    for(const [slot,p] of Object.entries(game.players)){
      if(p.vault&&p.vault!==activeVault.get(p)){activeVault.set(p,p.vault);obstacles.vaultStarts++;}
      if(!p.vault)activeVault.delete(p);
      if(p.downed||p.eliminated||p.escaped||p.hidden||p.transit||g.floor!==p.floor||!g.active||g.delay||isCloaked(g)||!samePhotoDimension(p,g))continue;
      const dist=Math.hypot(g.x-p.x,g.z-p.z);
      if(dist>7.5||!sight(p,g,game))continue;
      obstacles.visibleThreat++;
      const pts=chaseAt(game,p.floor);
      const list=pts.windows.map(w=>({w,d:wallProjection(w,p.x,p.z)?.distance??Infinity})).sort((a,b)=>a.d-b.d);
      const best=list[0];
      if(pts.pallets.some(w=>(wallProjection(w,p.x,p.z)?.distance??999)<5))obstacles.palletNear5++;
      if(!best)continue;
      if(best.d<8)obstacles.near8++;
      if(best.d<2.4)obstacles.near2_4++;
      if(best.d>=5)continue;
      obstacles.near5++;const seen=sight(p,{...best.w},game),busy=!!(p.work||p.questPose||p.exitPose||p.repair||p.rescuing!=null||p.firstAidPose),rec=g.attack?.phase==="recovery";
      if(seen)obstacles.near5Visible++;if(busy)obstacles.near5Busy++;if(rec)obstacles.near5Recovery++;if(p.shield>=.6)obstacles.near5Shield++;if(g.stun>=.6)obstacles.near5Stun++;
      obstacles.windowIds[best.w.code]=(obstacles.windowIds[best.w.code]||0)+1;
      if(obstacles.examples.length<300)obstacles.examples.push({time:+now.toFixed(3),slot,role:p.job,x:p.x,z:p.z,floor:p.floor,window:best.w.code,windowDistance:+best.d.toFixed(3),hunterDistance:+dist.toFixed(3),seen,busy,rec,shield:p.shield,stun:g.stun,gx:g.x,gz:g.z});
    }
  };
  const limit=game.seconds+30;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,()=>{observer.tick();windows.tick();resources.tick();audit();});
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,loadouts:{survivors:options.survivors,hunters:options.hunters},windowChases:windows.finish(),resources:resources.finish(),rescueStats:game.rescueStats,diagnostic:observer.finish(),obstacles}));
}finally{Math.random=original;}
