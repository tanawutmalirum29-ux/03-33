// Reproducible host-only pacing benchmark. No network or external services.
// node scripts/check-rescue.js [--ghost=warden|doll|blackout] [--bots=0|1|3] [--rescue] [--trace] [--active-host] [--hunt-trace] [--archive] (Node.js 22+).
// Host is idle and torch off by default; --active-host makes it an ordinary bot.
// Compare same seeds with and without opt-in.
import { postscriptAvailable } from "../src/archive.js";
import { newGame, step, RULES } from "../src/game.js";
import { createRoom, addBot, addGhostBot, syncMembers } from "../src/room.js";
import { rescueTrace } from "./rescue-trace.js";
import { huntTrace } from "./hunt-trace.js";

const investigation=true;
const activeHost=process.argv.includes("--active-host");
const archiveMode=process.argv.includes("--archive");
const ghostPerk=process.argv.find(v=>v.startsWith("--perk="))?.slice(7)||null;
const ghostType=process.argv.find(v=>v.startsWith("--ghost="))?.slice(8)||"warden";
function simulate(bots,difficulty,seed){
  const original=Math.random;let value=seed;
  Math.random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
  try{
    const room=createRoom(difficulty);
    addGhostBot(room); // benchmarks select an AI hunter explicitly
    for(let i=0;i<bots;i++)if(!addBot(room))throw Error("bot capacity");
    syncMembers(room,[]);
    // An active host uses the ordinary survivor bot inputs. The default
    // intentionally keeps the host motionless as a reproducible stress case.
    const game=newGame(room.slots,{...room,rescuePilot:process.argv.includes("--rescue"),archiveMode,botSlots:activeHost?[0,...room.botSlots]:room.botSlots,investigation,botMode:"free",ghostType,ghostPerk});
    const input={0:{yaw:0,pitch:0,light:false,forward:0,right:0,run:false}};
    const trace=process.argv.includes("--trace")?rescueTrace(game):null;
    const hunt=process.argv.includes("--hunt-trace")?huntTrace(game):null;
    const dt=.025;let ticks=0,firstFuse=null;
    while(!game.result&&ticks<Math.ceil(RULES.seconds/dt)+2){
      step(game,input,dt);ticks++;
      trace?.tick(ticks*dt);hunt?.tick(ticks*dt);
      if(firstFuse===null&&game.ghost.active)firstFuse=ticks*dt;
    }
    if(!game.result)throw Error("missing result");
    return {seed,perk:game.ghost.perk||null,catches:game.ghost.catches,won:game.result==="won",good:game.result==="won"&&game.notes.every(Boolean),
      seconds:ticks*dt,firstFuse,stage:game.stage,reason:game.lossReason,clues:game.investigation?.records.length||0,...(archiveMode?{archiveSeen:game.archiveSeen}:{}),...(process.argv.includes("--postscript")?{postscript:postscriptAvailable(game)}:{}),...(game.rescueStats?{rescue:game.rescueStats}:{}),...(trace?{trace:trace.finish()}:{}),...(hunt?{hunt:hunt.finish()}:{})};
  }finally{Math.random=original;}
}
const botCount=Number(process.argv.find(v=>v.startsWith("--bots="))?.slice(7)||3);
if(![0,1,3].includes(botCount)||botCount===0&&!activeHost||!["warden","doll","blackout"].includes(ghostType))throw Error("Choose --bots=1 or 3 (0 requires --active-host) and a valid --ghost");
const matrix=["easy","normal","hard"].map(d=>[botCount,d,3]);
const mean=(rows,key)=>rows.length?Number((rows.reduce((sum,row)=>sum+row[key],0)/rows.length).toFixed(2)):null;
for(const [bots,difficulty,count] of matrix){
  const rows=Array.from({length:count},(_,i)=>simulate(bots,difficulty,i+1)),wins=rows.filter(r=>r.won);
  console.log(JSON.stringify({investigation,...(activeHost?{activeHost}:{}),...(archiveMode?{archiveMode}:{}),ghostType,bots,difficulty,count,wins:wins.length,good:wins.filter(r=>r.good).length,
    averageWinSeconds:mean(wins,"seconds"),firstFuseSeconds:mean(rows.filter(r=>r.firstFuse!=null),"firstFuse"),rows}));
}
