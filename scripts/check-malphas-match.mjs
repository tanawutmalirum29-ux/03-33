// Soft counter benchmark: same seed, survivor roster and ordinary perks
// for Malphas vs Velcross. All movement, skills and outcomes are host bots.
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
import {ravenAuditView} from "../src/raven.js";
import {recommendedMinorPerks} from "../src/minor-perks.js";
const [map,tier,role,blockRaw="0",size="standard",loadout="common"]=process.argv.slice(2),block=Number(blockRaw);
const lower=({normal:"easy",hard:"normal",expert:"hard"})[tier];
assert(["dorm","hospital"].includes(map)&&lower&&["malphas","velcross"].includes(role)&&Number.isInteger(block)&&["standard","full"].includes(size)&&["common","signature"].includes(loadout));
const roles=size==="full"?["raven","medic","guard","journalist","runner","engineer","kairos","blind"]:["raven","medic","guard","journalist"];
const foes=size==="full"?[role,"osman"]:[role],seed=82001+block*40+["normal","hard","expert"].indexOf(tier)*4+Number(map==="hospital")*2+Number(size==="full")*120;
const original=Math.random;let s=seed;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try{
 const game=createBotArena({map,mapScope:"auto",survivorCount:roles.length,hunterCount:foes.length,survivorsLevel:lower,huntersLevel:tier,survivors:roles.map(role=>({role,minorPerks:recommendedMinorPerks("survivors",role)})),hunters:foes.map(role=>({role,perk:"hearing",minorPerks:loadout==="signature"?recommendedMinorPerks("hunters",role):["alertEar","resilient"]}))});
 const raven=Object.values(game.players).find(p=>p.job==="raven"),hunter=game.ghost;
 const start=[...Object.values(game.players),hunter,...(game.partner?[game.partner]:[])].map(p=>({x:p.x,z:p.z,floor:p.floor,role:p.job||p.type,perk:p.perk,minor:p.minorPerks}));
 const actions={raven:{casts:0,perfect:0,miss:0,interrupted:0},hunter:{chargeStart:0,chargeRelease:0,chargeHit:0,chargeMiss:0,chargeInterrupted:0,bind:0,bindAffected:0,rift:{}}};
 let current=null,perfect=false,chargeSeq=0,bindSeq=0,attackSeq=0,attackOutcomeSeq=0,noticeSeq=0;const slowed=new Set();
 const observe=()=>{
  const r=ravenAuditView(game,raven);if(r.activeAt!==null&&r.activeAt!==current){current=r.activeAt;perfect=false;actions.raven.casts++;}
  if(current!==null&&(r.success||r.effectUntil!==null)&&!perfect){perfect=true;actions.raven.perfect++;}
  if(current!==null&&r.activeAt===null){if(!perfect)actions.raven[r.stagger>0?"miss":"interrupted"]++;current=null;perfect=false;}
  if(hunter.malphasChargeSeq>chargeSeq){actions.hunter.chargeStart+=hunter.malphasChargeSeq-chargeSeq;chargeSeq=hunter.malphasChargeSeq;}
  if(hunter.malphasBindSeq>bindSeq){actions.hunter.bind+=hunter.malphasBindSeq-bindSeq;bindSeq=hunter.malphasBindSeq;}
  if(hunter.attack?.charged&&hunter.attackSeq>attackSeq){attackSeq=hunter.attackSeq;actions.hunter.chargeRelease++;}
  if(hunter.attack?.charged&&hunter.attack.phase==="recovery"&&hunter.attackSeq!==attackOutcomeSeq){attackOutcomeSeq=hunter.attackSeq;const k=hunter.attack.outcome==="hit"?"chargeHit":hunter.attack.outcome==="miss"?"chargeMiss":"chargeInterrupted";actions.hunter[k]++;}
  for(const p of Object.values(game.players)){if(p.malphasSlow>0){if(!slowed.has(p)){actions.hunter.bindAffected++;slowed.add(p);}}else slowed.delete(p);}
  const n=hunter.velcrossNotice;if(n&&n.seq!==noticeSeq){noticeSeq=n.seq;actions.hunter.rift[n.kind]=(actions.hunter.rift[n.kind]||0)+1;}
 };
 for(let i=0;!game.result&&i<game.seconds+6000;i++){advanceRound(game,{},1,observe);if(i%120===0)console.error(role,map,tier,size,i+1,Math.round(performance.now()/1000));if(i>2000)break;}
 assert(game.result&&game.roundOutcome,"incomplete real match");
 const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;
 console.log(JSON.stringify({role,map,tier,lower,block,size,loadout,seed,start,winner,escaped,seconds:+game.team.time.toFixed(3),work:game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,survivors,opponents,actions}));
}finally{Math.random=original;}
