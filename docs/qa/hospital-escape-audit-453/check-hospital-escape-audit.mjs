import {observeHospitalEscape} from "./hospital-escape-audit.mjs";
import {noiseLevel,questWorkRange} from "../src/hearing.js";
import {samePhotoDimension} from "../src/world-dimension.js";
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
  const game=createBotArena(options);
  const actors=[...Object.values(game.players),game.ghost];
  const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
  const escapeAudit=observeHospitalEscape(game),observer=observeHunterBottlenecks(game),windows=observeWindowChases(game),resources=observeDefenseResources(game);
  const g=game.ghost,audio={samples:0,withTask:0,sameFloor:0,withinRange:0,physicallyAudible:0,withTrail:0,workCue:0,workCueFollowed:0,otherCue:{},firstWorkCue:null,workByFloor:{},closest:{}};let last=0,nextSample=0;
  function auditAudio(){
    const t=game.team.time;
    for(const cue of g.noises||[]){
      if(cue.id<=last)continue;
      if(cue.kind==="questWork"){audio.workCue++;audio.firstWorkCue??=t;if(g.trail?.kind==="questWork"&&g.trail.slot===cue.slot)audio.workCueFollowed++;}
      else audio.otherCue[cue.kind]=(audio.otherCue[cue.kind]||0)+1;
    }
    last=Math.max(last,g.noiseSeq||0);
    if(t+1e-6<nextSample)return;nextSample+=.25;
    if(!g.active||g.hearts===0||g.delay||g.stun||g.frozen||g.transit)return;
    audio.samples++;
    const workers=Object.entries(game.questWork?.sessions||{}).map(([slot,s])=>game.players[slot]).filter(p=>p&&!p.downed&&!p.escaped&&!p.eliminated&&!p.hidden&&!p.hospitalHide&&!p.transit&&samePhotoDimension(g,p));
    if(!workers.length)return;audio.withTask++;
    for(const p of workers)audio.workByFloor[p.floor]=(audio.workByFloor[p.floor]||0)+1;
    const same=workers.filter(p=>p.floor===g.floor);
    if(!same.length)return;audio.sameFloor++;
    const d=Math.min(...same.map(p=>Math.hypot(p.x-g.x,p.z-g.z)));const bin=d<5?"<5":d<10?"5-10":d<20?"10-20":d<40?"20-40":"40+";audio.closest[bin]=(audio.closest[bin]||0)+1;
    if(d<questWorkRange(g))audio.withinRange++;
    if(same.some(p=>noiseLevel(game,p,"questWork")>0))audio.physicallyAudible++;
    if(g.trail?.kind==="questWork")audio.withTrail++;
  }
  const limit=game.seconds+30;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,()=>{observer.tick();windows.tick();resources.tick();auditAudio();escapeAudit.tick();});
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,loadouts:{survivors:options.survivors,hunters:options.hunters},windowChases:windows.finish(),resources:resources.finish(),rescueStats:game.rescueStats,audioAudit:audio,escapeAudit:escapeAudit.finish(),diagnostic:observer.finish()}));
}finally{Math.random=original;}
