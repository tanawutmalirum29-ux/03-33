// Reproducible exhibition probes. Run from the project with Node. Emit one
// JSON record per trial so the same matchups can be compared across commits.
import assert from "node:assert/strict";
import {jobs,ghosts} from "../src/abilities.js";
import {createBotArena} from "../src/bot-arena.js";
import {newGame,step} from "../src/game.js";
import {clear,sight} from "../src/floor.js";
import {scoreSnapshot} from "../src/score-system.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";

// EXPERT_SIDE=survivors or hunter pits one expert team against hard.
// control keeps both teams on hard. The original both-expert probe stays available.
const side=process.env.EXPERT_SIDE||"both";
assert(["both","survivors","hunter","control"].includes(side));
const levels={survivorsLevel:["both","survivors"].includes(side)?"expert":"hard",
  huntersLevel:["both","hunter"].includes(side)?"expert":"hard"};
const dt=.025;
const maps={
 dorm:{floor:1,wall:[-28,-23.5],open:[-5,-19]},
 hospital:{floor:11,wall:[-5,-19.9],open:[-6,0]}
};
const scenarios=[
 {name:"contact",lane:"open",gap:1.8,ward:false},
 {name:"chase",lane:"wall",gap:4.6,ward:false},
 {name:"kit",lane:"open",gap:4.6,ward:true},
 {name:"juke",lane:"open",gap:1.25,bare:true}
];
const lineup=Object.keys(jobs),hunters=Object.keys(ghosts);
function reseed(seed){
 let s=seed;
 Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
}
function round(map,roles,types,seed){
 reseed(seed);
 return createBotArena({map,...levels,mapScope:"full",survivorCount:roles.length,hunterCount:types.length,
   survivors:roles.map(role=>({role,perk:"composure"})),
   hunters:types.map(role=>({role,perk:"silent"}))});
}

// Compare first contact without the shared opening lock. Individual setup
// requirements (such as a camera or a doll) still apply. Starting a new round for every
// pair preserves private per-round state (camera, decoy, rewind, score).
function duel(map,job,type,scenario,seed){
 const g=round(map,[job],[type],seed),p=g.players[0],h=g.ghost;
 const {floor}=maps[map],[x,z]=maps[map][scenario.lane];
 Object.assign(h,{floor,x,z,yaw:Math.PI/2,active:true,wakeRemaining:0,skillLock:0});
 Object.assign(p,{floor,x:x+scenario.gap,z,yaw:Math.PI/2,shield:0});
 if(scenario.bare)p.items=[];
 else if(!scenario.ward)p.items=p.items.filter(item=>item.type!=="ward");
 assert.ok([p,h].every(a=>clear(a.x,a.z,floor,true,true,g))&&sight(h,p,g),map+" "+type+" spawn");
 const row={map,scenario:scenario.name,job,type,seed,expert:side};
 for(let i=1;i<=6/dt&&!g.result;i++){
  step(g,{},dt);
  const t=+(i*dt).toFixed(3);
  if(p.recharge||p.photoUses||p.romanUses||p.guardUses||p.noviceUses||p.animation?.kind==="kairosArm")row.skillAt??=t;
  if(h.dash||h.power||h.shadowActive||h.cursedSwapRemaining||h.osmanPhoto)row.powerAt??=t;
  if(p.wardHit)row.wardAt??=t;
  if(h.stun||h.frozen)row.stunAt??=t;
  if(h.attack)row.swingAt??=t;
  if(h.attack?.outcome)row.firstSwing??=h.attack.outcome;
  if(h.attack?.phase==="windup"&&!h.attack.fromDash&&h.motionX*Math.sin(h.attack.yaw)+h.motionZ*Math.cos(h.attack.yaw)<-1)row.backstepAt??=t;
  if(h.attack?.phase==="windup"&&!h.attack.fromDash&&p.motion>1){
   const across=p.motionX*Math.cos(h.attack.yaw)-p.motionZ*Math.sin(h.attack.yaw);
   if(Math.abs(across)>p.motion*.55)row.cutAt??=t;
  }
  if(h.attack?.outcome==="miss")row.missAt??=t;
  if(p.lives<2||p.downed||p.eliminated&&!p.escaped){row.hitAt=t;break;}
 }
 row.stops=scoreSnapshot(g,p).stop||0;
 return row;
}

function team(map,index,seconds){
 const roles=Array.from({length:8},(_,i)=>lineup[(i+index*4)%lineup.length]);
 const types=[hunters[index*2],hunters[index*2+1]];
 const g=round(map,roles,types,1413+index);
 const actors=[...Object.values(g.players),g.ghost,g.partner];
 const actions=actors.map(()=>({}));
 for(let i=1;i<=seconds/dt&&!g.result;i++){
  step(g,{},dt);
  actors.forEach((p,k)=>{
   const events=actions[k];
   if((p.job&&p.recharge)||p.photoUses||p.power||p.dash||p.shadowActive||p.romanUses||p.noviceUses||p.guardUses||p.firstAidPose&&p.firstAidPose.role!=="patient"||
      p.cursedSwapRemaining||p.osmanPhoto||["kairosArm","taskLink"].includes(p.animation?.kind))events.firstSkillAt??=+(i*dt).toFixed(3);
   if(p.repair||p.work||p.questPose)events.workAt??=+(i*dt).toFixed(3);
   if(p.rescuing!=null)events.helpAt??=+(i*dt).toFixed(3);
  });
 }
 return {map,roles,types,seconds:+g.team.time.toFixed(3),result:g.result||"in-progress",
  work:g.dorm?completedWork(g):hospitalCaseProgress(g.hospital).done,
  escaped:(g.hospital??g.dorm).escapedSlots.length,
  scores:actors.map((p,k)=>({role:p.job??p.type,...actions[k],...scoreSnapshot(g,p)}))};
}

// Script only the moving target. Vesper uses normal autonomous decisions.
function pursuit(map,move,at,gap){
 reseed(567);
 const g=newGame([0],{map,dormV2:true,ghostType:"shadow",difficulty:levels.huntersLevel,careers:{0:"runner"},spawnRandom:()=>.35});
 const {floor,wall:[x,z]}=maps[map],p=g.players[0],h=g.ghost,side=map==="dorm"?1:-1;
 Object.assign(h,{x,z,floor,yaw:Math.PI/2,skillLock:0,active:true,wakeRemaining:0});
 Object.assign(p,{x:x+gap,z,floor,yaw:-Math.PI/2,shield:0,light:false});
 const result={map,move,at,gap};
 for(let i=1;i<=136;i++){
  const t=+(i*dt).toFixed(3),switched=t>at;
  let forward=move==="still"?0:1,right=0;
  if(switched){
   if(move==="stop")forward=0;
   if(move==="reverse")forward=-1;
   if(move==="turn"){forward=0;right=side;}
   if(move==="weave"){forward=.7;right=side*Math.sign(Math.sin((t-at)*8));}
  }
  step(g,{0:{yaw:-Math.PI/2,pitch:0,forward,right,skill:move==="sprint"&&t===at,light:false}},dt);
  if(h.shadowReform)result.reformAt??=t;
  if(h.attack?.outcome==="miss"){result.missAt=t;break;}
  if(p.lives<2){result.hitAt=t;break;}
 }
 return {...result,dashes:h.shadowDashSeq||0};
}

const [mode="duel",mapName,index]=process.argv.slice(2);
const random=Math.random;
try{
 assert.ok(["duel","team","vesper"].includes(mode));
 if(mode==="duel"&&index!=null)assert(scenarios.some(x=>x.name===index),"Unknown scenario");
 if(mapName)assert.ok(Object.hasOwn(maps,mapName));
 for(const map of mapName?[mapName]:Object.keys(maps)){
  if(mode==="vesper"){
   for(const move of ["still","run"])for(const gap of [2.5,3,3.5,4,4.5,5])console.log(JSON.stringify(pursuit(map,move,0,gap)));
   for(const move of ["stop","reverse","turn","weave","sprint"])for(let n=1;n<=8;n++)console.log(JSON.stringify(pursuit(map,move,n/5,5)));
  }else if(mode==="team"){
   if(index!=null)assert.ok(["0","1","2"].includes(index));
   for(const i of index!=null?[Number(index)]:[0,1,2])console.log(JSON.stringify(team(map,i,90)));
  }else{
   for(const [n,scenario] of scenarios.entries()){
    if(index!=null&&scenario.name!==index)continue;
    for(const job of lineup)for(const type of hunters)console.log(JSON.stringify(duel(map,job,type,scenario,1413+n)));
   }
  }
 }
}finally{Math.random=random;}
