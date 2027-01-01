// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Adjacent tiers: <higher> <lower> <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock].
import assert from "node:assert/strict";
import {distance,sight} from "../src/floor.js";
import {isCloaked} from "../src/ghost-powers.js";
import {wardCount,remainingLightStuns,lightCharge} from "../src/inventory.js";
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
  let next=0;const prev=new Map(),history=new Map(),downs=[];
  const point=p=>[+p.x.toFixed(2),+p.z.toFixed(2),p.floor];
  function sample(){
   const now=game.elapsedPlay;if(now+1e-8<next)return;next=now+.15;
   const g=game.ghost;
   for(const [slot,p] of Object.entries(game.players)){
    let ring=history.get(slot);if(!ring)history.set(slot,ring=[]);
    const prevDown=prev.get(slot);const down=!!p.downed;
    if(down&&!prevDown&&p.downCount>=3)downs.push({slot,role:p.job,t:now,downCount:p.downCount,start:point(p),prior:ring.slice()});
    prev.set(slot,down);
    if(p.lives!==1||down||p.eliminated||p.escaped){ring.length=0;continue;}
    const d=distance(p,g),los=Number.isFinite(d)&&samePhotoDimension(p,g)&&sight(p,g,game);
    const visible=los&&g.active&&!g.delay&&!g.stun&&!g.frozen&&!isCloaked(g)&&d<5.4;
    ring.push({t:now,position:point(p),hunter:point(g),distance:Number.isFinite(d)?+d.toFixed(2):null,los,visible,cloak:isCloaked(g),phase:g.attack?.phase??null,heartbeat:p.heartbeatProximity??0,shield:p.shield||0,ward:wardCount(p),stuns:remainingLightStuns(p),light:p.items.filter(v=>v.type==="light").map(v=>+lightCharge(v).toFixed(2)),motion:p.motion,quest:!!(p.questPose||p.work),exit:!!p.exitPose,skill:p.recharge||0,yaw:p.yaw,vault:!!p.vault});
    if(ring.length>50)ring.shift();
   }
  }
  const limit=game.seconds+30;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1,()=>{observer.tick();windows.tick();resources.tick();sample();});
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  assert.ok(game.result&&game.roundOutcome,"Incomplete match");
  const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
  console.log(JSON.stringify({higher,lower,block:Number(block),map,seed,i,expert,roles,type,start,seconds:+game.team.time.toFixed(3),
    result:game.result,reason:game.lossReason,winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,
    survivors,opponents,loadouts:{survivors:options.survivors,hunters:options.hunters},windowChases:windows.finish(),resources:resources.finish(),rescueStats:game.rescueStats,diagnostic:observer.finish(),thirdDownAudit:downs}));
}finally{Math.random=original;}
