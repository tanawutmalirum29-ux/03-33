// Repeatable early pressure survey. Keep complete-round outcomes separate.
import {newGame,step} from "../src/game.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
const [map="dorm",mode="auto",runs="30",seconds="60",min="1",max="8"]=process.argv.slice(2);
if(!["dorm","hospital"].includes(map)||!["auto","full","compact","standard","large"].includes(mode)||
   ![runs,seconds,min,max].every(n=>Number.isInteger(+n)&&+n>0)||+min>+max||+max>8)throw Error("Invalid sample");
const original=Math.random,dt=.08;
try{
 for(let n=+min;n<=+max;n++)for(const hunters of [1,2])for(let seed=1;seed<=+runs;seed++){
  let state=seed;
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  const slots=Array.from({length:n},(_,i)=>i);
  const g=newGame(slots,{map,mapScope:mode,dormV2:map==="dorm",botSlots:slots,rescuePilot:true,
   careers:Object.fromEntries(slots.map(i=>[i,["runner","medic","guard","blind"][i%4]])),
   ...(hunters===2?{secondGhost:{type:"doll"}}:{})});
  let hit=null,elapsed=0;
  const ticks=[];
  while(!g.result&&elapsed<+seconds-1e-6){
   const t=performance.now();step(g,{},dt);ticks.push(performance.now()-t);elapsed+=dt;
   if(g.ghost.catches||g.partner?.catches)hit??=elapsed;
  }
  ticks.sort((a,b)=>a-b);
  console.log(JSON.stringify({map,mode,n,hunters,seed,profile:(g.dorm??g.hospital).profileId??"full",
    hit,elapsed,work:g.dorm?completedWork(g):hospitalCaseProgress(g.hospital).done,
    winner:g.roundOutcome?.winner??null,p50:ticks[Math.floor(ticks.length*.5)],p95:ticks[Math.floor(ticks.length*.95)]},
    (_,v)=>typeof v==="number"?+v.toFixed(4):v));
 }
}finally{Math.random=original;}
