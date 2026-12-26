// Reproducible host-only pacing benchmark. No network or external services.
// node scripts/check-rescue.js [--ghost=warden|doll|blackout] [--bots=1|3] [--rescue] (Node.js 22+).
// Host is idle and torch off; compare same seeds with and without opt-in.
import { newGame, step, RULES } from "../src/game.js";
import { createRoom, addBot, syncMembers } from "../src/room.js";

const investigation=true;
const ghostType=process.argv.find(v=>v.startsWith("--ghost="))?.slice(8)||"warden";
function simulate(bots,difficulty,seed){
  const original=Math.random;let value=seed;
  Math.random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
  try{
    const room=createRoom(difficulty);
    for(let i=0;i<bots;i++)if(!addBot(room))throw Error("bot capacity");
    syncMembers(room,[]);
    // In solo mode the AI generates the ordinary player inputs for the
    // only survivor. In other cases the real host remains motionless.
    const game=newGame(room.slots,{...room,rescuePilot:process.argv.includes("--rescue"),botSlots:bots===0?[0]:room.botSlots,investigation,botMode:"free",ghostType});
    const input={0:{yaw:0,pitch:0,light:false,forward:0,right:0,run:false}};
    const dt=.025;let ticks=0,firstFuse=null;
    while(!game.result&&ticks<Math.ceil(RULES.seconds/dt)+2){
      step(game,input,dt);ticks++;
      if(firstFuse===null&&game.ghost.active)firstFuse=ticks*dt;
    }
    if(!game.result)throw Error("missing result");
    return {seed,catches:game.ghost.catches,won:game.result==="won",good:game.result==="won"&&game.notes.every(Boolean),
      seconds:ticks*dt,firstFuse,stage:game.stage,reason:game.lossReason,clues:game.investigation?.records.length||0,...(game.rescueStats?{rescue:game.rescueStats}:{})};
  }finally{Math.random=original;}
}
const botCount=Number(process.argv.find(v=>v.startsWith("--bots="))?.slice(7)||3);
if(![1,3].includes(botCount)||!["warden","doll","blackout"].includes(ghostType))throw Error("Choose --bots=1 or 3 and a valid --ghost");
const matrix=["easy","normal","hard"].map(d=>[botCount,d,3]);
const mean=(rows,key)=>rows.length?Number((rows.reduce((sum,row)=>sum+row[key],0)/rows.length).toFixed(2)):null;
for(const [bots,difficulty,count] of matrix){
  const rows=Array.from({length:count},(_,i)=>simulate(bots,difficulty,i+1)),wins=rows.filter(r=>r.won);
  console.log(JSON.stringify({investigation,ghostType,bots,difficulty,count,wins:wins.length,good:wins.filter(r=>r.good).length,
    averageWinSeconds:mean(wins,"seconds"),firstFuseSeconds:mean(rows.filter(r=>r.firstFuse!=null),"firstFuse"),rows}));
}
