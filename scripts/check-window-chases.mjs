// Purpose-built initial placements from legal authored windows. The host
// then runs all four survivors and the hunter autonomously for 30 seconds.
// These are controlled scenario probes, not natural full-round win rates.
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {observeWindowChases} from "./window-chase-observer.mjs";
import {scoreSnapshot} from "../src/score-system.js";
import {clear,sight} from "../src/floor.js";
import {recommendedBotPerk} from "../src/bot-loadout.js";
const configs=[["dorm",1,-16.27,1.45,-14.27,-2.55],["hospital",10,-28.15,-30.52,-26.65,-35.02]];
let seed=4311;
for(const [map,floor,px,pz,gx,gz] of configs)for(const level of ["easy","normal","hard","expert"])for(const type of ["warden","shadow","osman"])for(const recovery of [true,false]){
 let s=seed++;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
 const roles=["electrician","medic","engineer","runner"];
 const game=createBotArena({map,mapScope:"full",survivorCount:4,hunterCount:1,survivorsLevel:level,huntersLevel:"hard",survivors:roles.map(role=>({role,perk:recommendedBotPerk("survivors",role)})),hunters:[{role:type,perk:"silent"}]});
 const p=game.players[0],h=game.ghost;
 Object.assign(p,{x:px,z:pz,floor,shield:0,items:[]});
 Object.assign(h,{x:gx,z:gz,floor,active:true,delay:0,skillLock:0,wakeRemaining:0,yaw:Math.atan2(px-gx,pz-gz),...(recovery?{attack:{phase:"recovery",remaining:1.2,outcome:"miss"}}:{})});
 if(![p,h].every(a=>clear(a.x,a.z,a.floor,true,true,game))||!sight(p,h,game))throw Error("invalid placement "+map);
 const observer=observeWindowChases(game);
 advanceRound(game,{},30,observer.tick);
 const facts=scoreSnapshot(game,p);
 console.log(JSON.stringify({map,level,type,recovery,seed:seed-1,seconds:game.team.time,windowChases:observer.finish(),delaySeconds:facts.delaySeconds||0,escapeChase:facts.escapeChase||0,hits:p.hits,downed:!!p.downed,teamQuestPercent:roles.slice(1).reduce((sum,_,i)=>sum+(scoreSnapshot(game,game.players[i+1]).questPercent||0),0)}));
}
