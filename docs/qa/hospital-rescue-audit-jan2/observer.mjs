// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Adjacent tiers: <higher> <lower> <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock].
import assert from "node:assert/strict";
import {distance,sight} from "../src/floor.js";
import {standing,canRescue,rescueSecondsLeft} from "../src/rescue.js";
import {samePhotoDimension} from "../src/world-dimension.js";
import {hunters as actualHunters} from "../src/hunters.js";
import {hunterVisible} from "../src/hearing.js";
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
  const events=[],active=new Map();let next=0;
  function sampleRescue(){
    const now=game.elapsedPlay; if(now+1e-8<next)return;next=now+.25;
    for(const [id,p] of Object.entries(game.players)){
      const episode=p.downed;
      const prev=active.get(id);
      if(!episode){if(prev){prev.end=now;prev.outcome=p.eliminated?"dead":p.escaped?"escaped":"standing";active.delete(id);}continue;}
      let row=prev;
      if(!row){row={id,role:p.job,downCount:p.downCount,begin:now,initialRemaining:episode.remaining,samples:[]};active.set(id,row);events.push(row);}
      const peers=Object.entries(game.players).filter(([key,q])=>key!==id&&standing(q)&&q.bot&&!q.hidden&&!q.transit&&!q.firstAidPose&&q.camera==null&&samePhotoDimension(q,p)).map(([key,q])=>{
        const h=actualHunters(game).filter(g=>g.active&&samePhotoDimension(g,q)&&hunterVisible(g,q,game)).sort((a,b)=>distance(q,a)-distance(q,b))[0];
        return {id:key,job:q.job,d:+distance(q,p).toFixed(2),planar:+Math.hypot(q.x-p.x,q.z-p.z).toFixed(2),floor:q.floor,see:sight(q,p,game),use:canRescue(game,q,p),remaining:rescueSecondsLeft(episode,q),busy:!!(q.work||q.questPose||q.exitPose||q.rescuing!=null),rescues:q.rescuing??null,hunter:h?+distance(q,h).toFixed(2):null};
      }).sort((a,b)=>a.d-b.d);
      row.samples.push({t:now,floor:p.floor,remaining:episode.remaining,self:!!episode.self,helper:episode.helper??null,peers});
    }
  }
  const limit=game.seconds+30;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,()=>{observer.tick();windows.tick();resources.tick();sampleRescue();});
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,loadouts:{survivors:options.survivors,hunters:options.hunters},windowChases:windows.finish(),resources:resources.finish(),rescueStats:game.rescueStats,diagnostic:observer.finish(),rescueAudit:events}));
}finally{Math.random=original;}
