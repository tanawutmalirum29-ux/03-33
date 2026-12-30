import {observeHunterBottlenecks} from "./observe-hunter-bottlenecks.mjs";
// New 21-role expansion only, separate from the legacy 18-role benchmark.
// Complete actual autonomous matches; fixed public loadout/seed, no scripted
// attacks, movement, hidden information or forced wins.
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {recommendedMinorPerks} from "../src/minor-perks.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
import {ravenAuditView} from "../src/raven.js";
const [map,side,foe,groupRaw="0",blockRaw="0"]=process.argv.slice(2),group=Number(groupRaw),block=Number(blockRaw);
const foes=["warden","doll","cursedDoll","blackout","shadow","osman","malphas","velcross"];
const teams=[["runner","medic","guard","journalist"],["blind","electrician","psychologist","engineer"],["novice","magician","roman","kairos"]];
assert(["dorm","hospital"].includes(map)&&["hunter","survivors"].includes(side)&&foes.includes(foe)&&teams[group]&&Number.isInteger(block));
const roles=[...teams[group]];if(side==="survivors")roles[0]="raven";
const seed=92001+block*100+group*20+foes.indexOf(foe)*2+Number(map==="hospital");
const old=Math.random;let s=seed;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try{
 const game=createBotArena({map,mapScope:"auto",survivorCount:4,hunterCount:1,survivorsLevel:side==="survivors"?"expert":"hard",huntersLevel:side==="hunter"?"expert":"hard",
 survivors:roles.map(role=>({role,minorPerks:recommendedMinorPerks("survivors",role)})),hunters:[{role:foe,minorPerks:recommendedMinorPerks("hunters",foe,{map,scope:"standard",survivors:4,hunters:1,level:side==="hunter"?"expert":"hard"})}]});
 const diagnostic=observeHunterBottlenecks(game);
 const h=game.ghost,raven=Object.values(game.players).find(p=>p.job==="raven");
 const start=[...Object.values(game.players),h].map(p=>({role:p.job||p.type,x:p.x,z:p.z,floor:p.floor,perk:p.perk,minor:p.minorPerks||[]}));
 const actions={raven:{casts:0,perfect:0,miss:0,interrupted:0},hunter:{chargeStart:0,chargeRelease:0,chargeHit:0,chargeMiss:0,chargeInterrupted:0,bind:0,bindAffected:0,rift:{}}};
 let current=null,perfect=false,cs=0,bs=0,as=0,os=0,ns=0;const slowed=new Set();
 const observe=()=>{
  diagnostic.tick();
  if(raven){const r=ravenAuditView(game,raven);if(r.activeAt!==null&&current!==r.activeAt){current=r.activeAt;perfect=false;actions.raven.casts++;}
  if(current!==null&&(r.success||r.effectUntil!==null)&&!perfect){perfect=true;actions.raven.perfect++;}
  if(current!==null&&r.activeAt===null){if(!perfect)actions.raven[r.stagger>0?"miss":"interrupted"]++;current=null;perfect=false;}}
  if(h.malphasChargeSeq>cs){actions.hunter.chargeStart+=h.malphasChargeSeq-cs;cs=h.malphasChargeSeq;}
  if(h.malphasBindSeq>bs){actions.hunter.bind+=h.malphasBindSeq-bs;bs=h.malphasBindSeq;}
  if(h.attack?.charged&&h.attackSeq>as){as=h.attackSeq;actions.hunter.chargeRelease++;}
  if(h.attack?.charged&&h.attack.phase==="recovery"&&h.attackSeq!==os){os=h.attackSeq;const k=h.attack.outcome==="hit"?"chargeHit":h.attack.outcome==="miss"?"chargeMiss":"chargeInterrupted";actions.hunter[k]++;}
  for(const p of Object.values(game.players)){if(p.malphasSlow>0){if(!slowed.has(p)){actions.hunter.bindAffected++;slowed.add(p);}}else slowed.delete(p);}
  const n=h.velcrossNotice;if(n&&n.seq!==ns){ns=n.seq;actions.hunter.rift[n.kind]=(actions.hunter.rift[n.kind]||0)+1;}
 };
 const limit=game.seconds+30;
 for(let i=0;!game.result&&i<limit;i++){advanceRound(game,{},1,observe);if(i%120===0)console.error(map,side,foe,group,i+1,Math.round(performance.now()/1000));}
 assert(game.result&&game.roundOutcome,"Incomplete match");
 const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
 console.log(JSON.stringify({map,side,foe,group,block,seed,roles,start,winner,escaped,seconds:+game.team.time.toFixed(3),work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,survivors,opponents,actions,diagnostic:diagnostic.finish()}));
}finally{Math.random=old;}
