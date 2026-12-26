// Deterministic matched AI rounds: baseline + each new perk, same map seeds.
// Usage: node scripts/check-tactical-ghost-perks.mjs warden|doll|blackout 2|4
import assert from "node:assert/strict";
import { newGame,step } from "../src/game.js";
import { LISTEN, listening } from "../src/listen-perk.js";
const type=process.argv[2]||"warden",count=Number(process.argv[3]||4);
assert(["warden","doll","blackout"].includes(type)&&[2,4].includes(count));
const jobs=["runner","medic","blind","guard"],slots=Array.from({length:count},(_,i)=>i);
for(const perk of ["lightborn","listen","machine","fear"])for(const difficulty of ["easy","normal","hard"])for(let seed=1;seed<=3;seed++){
 let rng=seed,restore=Math.random;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 try{
  const humanPerks=Object.fromEntries(slots.map((slot,i)=>[slot,["mechanic","composure","quiet","economy"][(i+seed-1)%4]]));
  const g=newGame(slots,{ghostType:type,ghostPerk:perk,difficulty,careers:Object.fromEntries(slots.map((s,i)=>[s,jobs[i]])),botSlots:slots,humanPerks,rescuePilot:true,investigation:true});
  let frames=0,markedFrames=0,repairMax=0,scanFrames=0;const fearIds=new Set();
  while(!g.result&&frames<30122){
    const wasListening=listening(g.ghost),x=g.ghost.x,z=g.ghost.z;
    step(g,{},.025);frames++;
    if(wasListening&&listening(g.ghost)){assert.equal(g.ghost.x,x);assert.equal(g.ghost.z,z);}
    if(listening(g.ghost))scanFrames++;
    if(g.ghost.listenMarks?.length)markedFrames++;
    for(const e of g.ghost.noises)if(e.kind==="fear")fearIds.add(e.id);
    for(const p of Object.values(g.players))if(p.repair)repairMax=Math.max(repairMax,p.repair.total);
    assert((g.ghost.listenUses||0)<=LISTEN.uses);
    assert(Object.values(g.players).every(p=>p.lives>=0&&p.lives<=2&&Number.isFinite(p.x)&&Number.isFinite(p.z)));
    assert(g.installed>=0&&g.installed<=2);
  }
  assert(g.result);
  console.log(JSON.stringify({type,count,perk,difficulty,seed,result:g.result,stage:g.stage,installed:g.installed,catches:g.ghost.catches,listenUses:g.ghost.listenUses||0,scanFrames,markedFrames,repairMax,fearCues:fearIds.size,elapsed:Math.round(frames*.025)}));
 }finally{Math.random=restore;}
}
