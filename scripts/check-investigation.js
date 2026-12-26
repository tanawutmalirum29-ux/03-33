// Reproducible host-only pacing benchmark. No network or external services.
// node scripts/check-investigation.js [--classic] (Node.js 22+).
import { newGame, step, RULES } from "../src/game.js";
import { createRoom, addBot, addGhostBot, syncMembers } from "../src/room.js";

const investigation=!process.argv.includes("--classic");
const ghostType=process.argv.find(v=>v.startsWith("--ghost="))?.slice(8)||"warden";
function simulate(bots,difficulty,seed){
  const original=Math.random;let value=seed;
  Math.random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
  try{
    const room=createRoom(difficulty);
    addGhostBot(room); // benchmarks select an AI hunter explicitly
    for(let i=0;i<bots;i++)if(!addBot(room))throw Error("bot capacity");
    syncMembers(room,[]);
    // In solo mode the AI generates the ordinary player inputs for the
    // only survivor. In other cases the real host remains motionless.
    const game=newGame(room.slots,{...room,botSlots:bots===0?[0]:room.botSlots,investigation,botMode:"free",ghostType});
    const input={0:{yaw:0,pitch:0,light:bots===1||bots===3,forward:0,right:0,run:false}};
    const dt=.025;let ticks=0,firstFuse=null;
    while(!game.result&&ticks<Math.ceil(RULES.seconds/dt)+2){
      step(game,input,dt);ticks++;
      if(firstFuse===null&&game.ghost.active)firstFuse=ticks*dt;
    }
    if(!game.result)throw Error("missing result");
    return {seed,catches:game.ghost.catches,won:game.result==="won",good:game.result==="won"&&game.notes.every(Boolean),
      seconds:ticks*dt,firstFuse,stage:game.stage,reason:game.lossReason,clues:game.investigation?.records.length||0};
  }finally{Math.random=original;}
}
const matrix=[
  [1,"normal",10],[3,"easy",10],[3,"normal",10],[3,"hard",10],
  ...[0,2].flatMap(b=>["easy","normal","hard"].map(d=>[b,d,5])),
];
const mean=(rows,key)=>rows.length?Number((rows.reduce((sum,row)=>sum+row[key],0)/rows.length).toFixed(2)):null;
for(const [bots,difficulty,count] of matrix){
  const rows=Array.from({length:count},(_,i)=>simulate(bots,difficulty,i+1)),wins=rows.filter(r=>r.won);
  console.log(JSON.stringify({investigation,ghostType,bots,difficulty,count,wins:wins.length,good:wins.filter(r=>r.good).length,
    averageWinSeconds:mean(wins,"seconds"),firstFuseSeconds:mean(rows.filter(r=>r.firstFuse!=null),"firstFuse"),rows}));
}
