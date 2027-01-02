// Additional real game coverage for compact and large map scopes.
// No forced actions, no teleports, no direct writes to game progress.
// Usage: node scripts/check-varied-role-teams.mjs <tier> <map> <fixture> <side> <block>
import assert from "node:assert/strict";
import {observeSurvivorIdle} from "./observe-survivor-idle.mjs";
import {hospitalBotAssignmentSnapshot,hospitalSupportSnapshot} from "../src/hospital-bot.js";
import {scoreSnapshot} from "../src/score-system.js";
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
 const idle=observeSurvivorIdle(game),raw=[];let next=0;
 const track=()=>{
  idle.tick();
  if(game.team.time+1e-7<next)return;next+=1;
  const p=game.players[1],a=hospitalBotAssignmentSnapshot(game).get("1"),b=hospitalSupportSnapshot(game).get("1");
  const point=q=>q?{x:q.x,z:q.z,floor:q.floor,kind:q.kind,id:q.id,name:q.name,route:q.route}:null;
  raw.push({t:game.team.time,chapter:game.hospital.chapter,x:p.x,z:p.z,floor:p.floor,yaw:p.yaw,motion:p.motion,standing:!p.downed&&!p.eliminated&&!p.escaped,transit:p.transit??null,hidden:p.hidden??null,work:p.work??null,questPose:p.questPose??null,exitPose:p.exitPose??null,repair:p.repair??null,guardDash:p.guardDash??null,vault:p.vault??null,firstAidPose:p.firstAidPose??null,primary:point(a),support:point(b),score:scoreSnapshot(game,p),items:p.items.map(q=>({id:q.id,type:q.type})),recharge:p.recharge,kairos:p.kairos??null});
 };
 const limit=game.seconds+30;
 for(let seconds=0;!game.result&&seconds<limit;seconds++){
  advanceRound(game,{},1,track);
  if(seconds%120===0)console.error(higher,map,key,expert,block,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,Math.round(performance.now()/1000));
 }
 assert(game.result&&game.roundOutcome&&scopeName(game.hospital??game.dorm)===scope);
 const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
 assert.equal(survivors.length,roles.length);assert.equal(opponents.length,foes.length);
 console.log(JSON.stringify({higher,lower,map,key,expert,block,seed,scope,roles,types:foes,loadouts:{survivors:config.survivors,hunters:config.hunters},starts:start,seconds:+game.team.time.toFixed(3),winner,escaped,work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,result:game.result,survivors,opponents,idle:idle.finish(),raw}));
}finally{Math.random=original;}
