// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Adjacent tiers: <higher> <lower> <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock].
import assert from "node:assert/strict";
import {observeOsmanCounter} from "./osman-counter-observer.mjs";
import {osmanState,photoDimension,cameraPortal} from "../src/osman-world.js";
import {distance,sight} from "../src/floor.js";
import {ghostCanSee} from "../src/hearing.js";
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
  const game=createBotArena(options);game.__osmanGoalAudit={next:0,rows:[]};
  const actors=[...Object.values(game.players),game.ghost];
  const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
  const observer=observeHunterBottlenecks(game),windows=observeWindowChases(game),resources=observeDefenseResources(game);
  const photo=observeOsmanCounter(game),samples=[],g=game.ghost;let next=0;
  function photoAudit(){
    photo.tick();
    const t=game.team.time;if(t+1e-6<next)return;next+=.25;
    const st=osmanState(game),w=st?.world;
    if(!g.active||g.delay||g.stun||g.frozen||g.attack||g.transit||!w||photoDimension(g))return;
    const vis=Object.values(game.players).filter(p=>!p.eliminated&&!p.escaped&&!p.hidden&&!p.downed&&ghostCanSee(g,p,game));
    const priority=vis.filter(p=>distance(g,p)<=5.4&&sight(g,p,game)&&(p.lives===1||p.rescuing!=null||p.exitPose||p.animation?.kind==="escape"));
    const cameras=st.cameras.map(c=>({id:c.id,p:cameraPortal(c)})).map(c=>({...c,rank:Math.hypot(g.x-c.p.x,g.z-c.p.z)+Math.abs(g.floor-c.p.floor)*30}));
    const portal=cameras.sort((a,b)=>a.rank-b.rank)[0];
    samples.push({t,world:w.id,remaining:w.expires-st.clock,position:[g.x,g.z,g.floor],portal:portal?.id,portalDistance:portal?.rank??null,priority:priority.map(p=>({job:p.job,d:distance(g,p),lives:p.lives,exit:!!p.exitPose,rescue:p.rescuing!=null})),visible:vis.length});
  }
  const limit=game.seconds+30;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,()=>{observer.tick();windows.tick();resources.tick();photoAudit();});
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,loadouts:{survivors:options.survivors,hunters:options.hunters},windowChases:windows.finish(),resources:resources.finish(),rescueStats:game.rescueStats,diagnostic:observer.finish(),osmanAudit:photo.finish(),portalAudit:samples,actualGoals:game.__osmanGoalAudit.rows}));
}finally{Math.random=original;}
