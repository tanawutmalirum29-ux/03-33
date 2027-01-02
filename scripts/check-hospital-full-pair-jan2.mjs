// Passive actual Full 8v2 Hospital audit, no forced actions or writes to progress.
// Usage: node scripts/check-hospital-full-pair-jan2.mjs <tier> hospital eight <side> <block>
import assert from "node:assert/strict";
import {observeSurvivorIdle} from "./observe-survivor-idle.mjs";
import {asHunter} from "../src/hunters.js";
import {observeHunterBottlenecks} from "./observe-hunter-bottlenecks.mjs";
import {observeShadow} from "./observe-shadow-local.mjs";
import {observeOsmanCounter} from "./osman-counter-observer.mjs";
import {photoDimension} from "../src/osman-world.js";
import {distance} from "../src/floor.js";
import {createBotArena} from "../src/bot-arena.js";
import {arenaOptions,arenaLimits} from "../src/arena-config.js";
import {recommendedBotPerk} from "../src/bot-loadout.js";
import {recommendedMinorPerks} from "../src/minor-perks.js";
import {resolveScope,scopeName} from "../src/map-scope.js";
import {jobs,ghosts} from "../src/abilities.js";
import {advanceRound} from "../src/team-round.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
const [higher,map,key,expert,blockRaw="0"]=process.argv.slice(2),block=Number(blockRaw);
const lower=({normal:"easy",hard:"normal",expert:"hard"})[higher];
const fixtures={
 solo:{people:["runner"],hunters:["warden"]},
 pair:{people:["journalist","guard"],hunters:["doll"]},
 five:{people:["engineer","blind","novice","magician","medic"],hunters:["cursedDoll"]},
 six:{people:["electrician","psychologist","roman","kairos","journalist","runner"],hunters:["blackout","shadow"]},
 eight:{people:["runner","medic","blind","guard","novice","electrician","journalist","psychologist"],hunters:["warden","doll"]},
};
assert(lower&&["dorm","hospital"].includes(map)&&fixtures[key]&&["survivors","hunter","control"].includes(expert)&&Number.isInteger(block)&&block>=0);
const list=Object.keys(jobs).filter(job=>job!=="raven"),types=Object.keys(ghosts).filter(type=>type!=="velcross"&&type!=="malphas"),offset=block*3,shift=(a,registry,n)=>a.map(id=>registry[(registry.indexOf(id)+n)%registry.length]);
const {people,hunters}=fixtures[key];
const roles=shift(people,list,offset),foes=shift(hunters,types,block*2);
assert(roles.length<=arenaLimits.survivors&&foes.length<=arenaLimits.hunters&&new Set(roles).size===roles.length&&new Set(foes).size===foes.length);
const seed=91001+block*64+Object.keys(fixtures).indexOf(key)*2+Number(map==="hospital");
let r=seed;
const random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/2**32);
const ctx={map,scope:resolveScope("auto",roles.length),survivors:roles.length,hunters:foes.length};
const build=(side,role)=>{const context={...ctx,level:(side==="survivors"?expert==="survivors":expert==="hunter")?higher:lower};return {role,perk:recommendedBotPerk(side,role,context),minorPerks:recommendedMinorPerks(side,role,context)};};
const config=arenaOptions({map,mapScope:"auto",survivorCount:roles.length,hunterCount:foes.length,survivorsLevel:expert==="survivors"?higher:lower,huntersLevel:expert==="hunter"?higher:lower,
 survivors:roles.map(role=>build("survivors",role)),hunters:foes.map(role=>build("hunters",role))});
const original=Math.random;Math.random=random;
try{
 const game=createBotArena(config,random),actors=[...Object.values(game.players),game.ghost,...(game.partner?[game.partner]:[])];
 assert.equal(actors.length,roles.length+foes.length);
 const scope=scopeName(game.hospital??game.dorm);assert.equal(scope,resolveScope("auto",roles.length));
 const start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);
 const ghosts=[game.ghost,game.partner],observers=ghosts.map(g=>asHunter(game,g,()=>observeHunterBottlenecks(game)));
 const shadow=asHunter(game,ghosts[0],()=>observeShadow(game)),osman=observeOsmanCounter(game),pairRows=[];let next=0;
 const survivorIdle=process.env.QA_SURVIVOR_IDLE==="1"?observeSurvivorIdle(game):null;
 const audit=()=>{survivorIdle?.tick();for(let i=0;i<ghosts.length;i++)asHunter(game,ghosts[i],()=>observers[i].tick());asHunter(game,ghosts[0],()=>shadow.tick());osman.tick();
  const t=game.team.time;if(t+1e-6<next)return;next+=.5;pairRows.push({t:+t.toFixed(2),actors:ghosts.map(g=>({type:g.type,position:[+g.x.toFixed(2),+g.z.toFixed(2),g.floor],world:photoDimension(g),active:g.active,shadowActive:!!g.shadowActive,recharge:g.recharge,stun:g.stun,hearts:g.hearts,catches:g.catches,roam:g.roam?{x:g.roam.x,z:g.roam.z,floor:g.roam.floor}:null})),sameFloor:ghosts[0].floor===ghosts[1].floor&&photoDimension(ghosts[0])===photoDimension(ghosts[1]),distance:distance(ghosts[0],ghosts[1])});
 };
 const limit=game.seconds+30;
 for(let seconds=0;!game.result&&seconds<limit;seconds++){
  advanceRound(game,{},1,audit);
  if(seconds%120===0)console.error(higher,map,key,expert,block,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,Math.round(performance.now()/1000));
 }
 assert(game.result&&game.roundOutcome&&scopeName(game.hospital??game.dorm)===scope);
 const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
 assert.equal(survivors.length,roles.length);assert.equal(opponents.length,foes.length);
 console.log(JSON.stringify({higher,lower,map,key,expert,block,seed,scope,roles,types:foes,loadouts:{survivors:config.survivors,hunters:config.hunters},starts:start,seconds:+game.team.time.toFixed(3),winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,result:game.result,survivors,opponents,diagnostic:observers.map(o=>o.finish()),shadow:shadow.finish(),osman:osman.finish(),survivorIdle:survivorIdle?.finish(),pairRows}));
}finally{Math.random=original;}
