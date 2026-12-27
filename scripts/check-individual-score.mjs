// Matched full production-bot survey. Run on candidate and the unchanged
// baseline checkout with identical --start/--count/--dt. No injected
// positions, scripted wins, time skipping, hunt suppression or inventories.
import {newGame,step} from "../src/game.js";
import {writeFileSync} from "node:fs";
const arg=(key,def)=>process.argv.find(x=>x.startsWith("--"+key+"="))?.slice(key.length+3)??def;
const start=Number(arg("start",0)),count=Number(arg("count",100)),dt=Number(arg("dt",.1)),output=arg("output","");
if(!Number.isInteger(start)||start<0||!Number.isInteger(count)||count<=0||dt<=0||dt>.1)throw Error("invalid benchmark options");
const roles=["runner","medic","blind","guard","novice","electrician","journalist","psychologist","engineer","magician","roman"],types=["warden","doll","cursedDoll","blackout","shadow"],difficulties=["easy","normal","hard"];
function run(i){
 let seed=(0x03330000+i)>>>0,rand=seed;const prior=Math.random;
 Math.random=()=>((rand=(Math.imul(rand,1664525)+1013904223)>>>0)/2**32);
 try{
  const map=i%2?"hospital":"dorm",count=1+Math.floor(i/2)%8,slots=Array.from({length:count},(_,j)=>j),
   hunterCount=1+Math.floor(i/16)%2,ghostType=types[i%types.length],difficulty=difficulties[Math.floor(i/10)%3],
   careers=Object.fromEntries(slots.map((slot,j)=>[slot,roles[(i+j)%roles.length]]));
  const game=newGame(slots,{map,dormV2:map==="dorm",botSlots:slots,ghostType,difficulty,careers,rescuePilot:count>1,spawnRandom:Math.random,
    ...(hunterCount===2?{secondGhost:{slot:null,type:types[(i+1)%types.length],perk:"lightborn"}}:{})});
  const initial=game.seconds,maxTicks=Math.ceil(initial/dt)+20;let ticks=0;
  for(;!game.result&&ticks<maxTicks;ticks++)step(game,{},dt);
  if(!game.result||!game.roundOutcome)throw Error("round unfinished "+i);
  const r=game.roundOutcome;
  return {i,seed,map,count,hunterCount,ghostType,difficulty,elapsed:+(ticks*dt).toFixed(3),clockUsed:+(initial-game.seconds).toFixed(3),mechanicalResult:game.result,winner:r.winner,escaped:r.escaped,reason:game.lossReason??null,survivors:r.survivors,hunters:r.hunters};
 }finally{Math.random=prior}
}
const rows=[];
for(let i=start;i<start+count;i++){const row=run(i);rows.push(row);console.log(JSON.stringify(row));if(output)writeFileSync(output,JSON.stringify(rows,null,2)+"\n");}
