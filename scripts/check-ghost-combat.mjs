// Deterministic all-bot comparison: node scripts/check-ghost-combat.mjs warden 0 0
import {newGame,step} from "../src/game.js";
const [type,botsArg,archiveArg]=process.argv.slice(2);
const bots=Number(botsArg),archiveMode=archiveArg==="1",rescuePilot=process.argv.includes("--rescue");
if(!["warden","doll","blackout"].includes(type)||![0,1,3].includes(bots)||!["0","1"].includes(archiveArg))throw Error("Usage: warden|doll|blackout 0|1|3 0|1");
for(const difficulty of ["easy","normal","hard"]){
 let win=0,catches=0,good=0,seconds=0;
 for(let seed=1;seed<=3;seed++){
  let x=seed;const old=Math.random;
  Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
  try{
   const slots=Array.from({length:bots+1},(_,i)=>i);
   const g=newGame(slots,{ghostType:type,difficulty,botSlots:slots,investigation:true,archiveMode,rescuePilot});
   let n=0;for(;!g.result&&n<30122;n++)step(g,{},.025);
   if(g.result==="won"){win++;seconds+=n*.025;if(g.notes.every(Boolean))good++;}
   catches+=g.ghost.catches;
  }finally{Math.random=old;}
 }
 console.log(JSON.stringify({type,bots,archiveMode,difficulty,win,catches,good,seconds}));
}
