// Node host-authoritative validation of actual bot rounds with all survivor perks.
// Usage: node scripts/check-human-perks.mjs warden|doll|blackout 2|4
import assert from "node:assert/strict";
import { newGame, step } from "../src/game.js";
import { HUMAN_PERKS } from "../src/survivor-perks.js";
const type=process.argv[2]||"warden",count=Number(process.argv[3]||4);
assert(["warden","doll","blackout"].includes(type)&&[2,4].includes(count));
const keys=Object.keys(HUMAN_PERKS),slots=Array.from({length:count},(_,i)=>i);
const jobs=["runner","medic","blind","guard"];
for(const [d,difficulty] of ["easy","normal","hard"].entries())for(let seed=1;seed<=5;seed++){
 let x=seed,restore=Math.random;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
 try{
  const humanPerks=Object.fromEntries(slots.map((slot,i)=>[slot,keys[(d*5+seed-1+i*5)%keys.length]]));
  const g=newGame(slots,{ghostType:type,ghostPerk:"random",difficulty,careers:Object.fromEntries(slots.map((s,i)=>[s,jobs[i]])),botSlots:slots,humanPerks,rescuePilot:true,investigation:true});
  let steps=0,repairs=0,everRepair=false;
  while(!g.result&&steps<30122){
   step(g,{},.025);steps++;
   const any=Object.values(g.players).some(p=>p.repair);
   if(any&&!everRepair)repairs++;everRepair=any;
   assert(Object.values(g.players).every(p=>p.lives>=0&&p.lives<=2&&Number.isFinite(p.x)&&Number.isFinite(p.z)));
   assert(g.installed>=0&&g.installed<=2);
  }
  assert(g.result);
  console.log(JSON.stringify({type,count,difficulty,seed,humanPerks,result:g.result,stage:g.stage,installed:g.installed,repairs,catches:g.ghost.catches,elapsed:Math.round(steps*.025)}));
 }finally{Math.random=restore;}
}
