// Repeatable play balance sample, using the same authoritative simulation and AI as the game.
// Usage: node scripts/check-perk-balance.mjs [warden|doll|blackout|all] [team-size]
import { newGame, step } from "../src/game.js";
import { eligiblePerks } from "../src/ghost-perks.js";
import assert from "node:assert/strict";
const selector=process.argv[2]||"all", teamSize=Number(process.argv[3]||4);
const types=["warden","doll","blackout"].filter(type=>selector==="all"||selector===type);
assert(types.length&&[1,2,3,4].includes(teamSize),"Invalid ghost type or team size");
const slots=Array.from({length:teamSize},(_,i)=>i);
const jobs=["runner","medic","blind","guard"];
const careers=Object.fromEntries(slots.map((s,i)=>[s,jobs[i]]));
function run(ghostType,perk,difficulty,seed){
 let x=seed;
 const real=Math.random;
 Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
 try{
  const g=newGame(slots,{ghostType,ghostPerk:perk,difficulty,careers,botSlots:slots,investigation:true,archiveMode:false,rescuePilot:true});
  let frames=0, goldActivations=0, wasGold=false, stunSeconds=0, frozenSeconds=0;
  for(;!g.result&&frames<30122;frames++){
   step(g,{},.025);
   assert(Number.isFinite(g.ghost.x)&&Number.isFinite(g.ghost.z),"Invalid ghost position");
   assert(Object.values(g.players).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.lives>=0&&p.lives<=2),"Invalid survivor");
   if(g.ghost.goldTime>0&&!wasGold)goldActivations++;
   wasGold=g.ghost.goldTime>0;
   if(g.ghost.stun>0)stunSeconds+=.025;
   if(g.ghost.frozen)frozenSeconds+=.025;
  }
  assert(g.result,"No terminal state at round limit");
  return {seed,result:g.result,catches:g.ghost.catches,good:g.result==="won"&&g.notes.every(Boolean),elapsed:Math.round(frames*.025),goldActivations,stunSeconds:+stunSeconds.toFixed(1),frozenSeconds:+frozenSeconds.toFixed(1)};
 }finally{Math.random=real;}
}
for(const type of types){
 for(const perk of [null,...eligiblePerks(type,teamSize>=2)]){
  for(const difficulty of ["easy","normal","hard"]){
   const rows=[1,2,3].map(seed=>run(type,perk,difficulty,seed));
   console.log(JSON.stringify({type,perk:perk||"baseline",difficulty,teamSize,rows}));
  }
 }
}
