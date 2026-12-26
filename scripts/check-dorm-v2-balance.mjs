// Headless host simulation using only production AI decisions and step().
// No teleport, hunt suppression, artificial inventory, or authored inputs.
// Reports simulated (not physical device / human) evidence.
import { newGame, step } from "../src/game.js";
import { performance } from "node:perf_hooks";
import { writeFileSync } from "node:fs";
const arg=(name,def)=>process.argv.includes(name)?process.argv[process.argv.indexOf(name)+1]||def:def;
const count=Number(arg("--count",300)), start=Number(arg("--start",0)), dt=Number(arg("--dt",.08));
const players=arg("--players","1,2,3,4").split(",").map(Number);
const ghosts=["warden","doll","blackout"], difficulties=["easy","normal","hard"];
if(!Number.isInteger(count)||count<=0||!Number.isInteger(start)||start<0||dt<=0||dt>.1)throw Error("invalid scenario arguments");
const source=Math.random;
const cases=[];
const first=performance.now();
function seeded(seed){let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32;};}
for(let i=start;i<start+count;i++){
  const humanCount=players[i%players.length], ghostType=ghosts[Math.floor(i/players.length)%3],difficulty=difficulties[Math.floor(i/(players.length*3))%3],seed=0xd04a1200+i;
  const slots=Array.from({length:humanCount},(_,j)=>j);
  const careers=Object.fromEntries(slots.map((id)=>[id,["runner","medic","guard","blind"][id%4]]));
  Math.random=seeded(seed);
  // All human-side players are legal bot controllers. Round scales based on
  // lobby human slots, not controller count. If the game differentiates bots
  // at setup, create with real seats and turn on AI inputs immediately before
  // ticking (the simulation still uses the full production rules).
  const g=newGame(slots,{dormV2:true,ghostType,difficulty, careers,rescuePilot:humanCount>1,spawnRandom:Math.random});
  for(const p of Object.values(g.players))p.bot=true;
  let ticks=0,finished=0,ghostTravel=0,playerTravel=0,previous=Object.values(g.players).map(p=>({...p})),ghostPrev={...g.ghost};
  const activeWork=new Map(), durations=[];
  let startedHunt=false, firstEscape=null, lastDone=0, lastProgress=0;
  const wall=performance.now();
  while(!g.result&&ticks<Math.ceil(1114/dt)){
    step(g,{},dt);ticks++;
    startedHunt||=g.ghost.active;
    if(g.ghost.floor===ghostPrev.floor)ghostTravel+=Math.hypot(g.ghost.x-ghostPrev.x,g.ghost.z-ghostPrev.z);
    ghostPrev={...g.ghost};
    Object.values(g.players).forEach((p,j)=>{
      if(previous[j]?.floor===p.floor)playerTravel+=Math.hypot(p.x-previous[j].x,p.z-previous[j].z);
      previous[j]={...p};
      if(p.work&&!activeWork.has(j))activeWork.set(j,{id:p.work.id,time:g.team.time});
      if(activeWork.has(j)&&p.work?.id!==activeWork.get(j).id){
        const job=activeWork.get(j);activeWork.delete(j);
        if(g.dorm.done.includes(job.id)||job.id==="breaker"&&g.dorm.done.length>lastDone)durations.push({task:job.id,seconds:g.team.time-job.time});
      }
      if(p.escaped&&firstEscape==null)firstEscape=g.team.time;
    });
    if(g.dorm.done.length>lastDone){lastDone=g.dorm.done.length;lastProgress=g.team.time;}
  }
  finished=g.team.time;
  const rec={i,seed,humans:humanCount,ghostType,difficulty,result:g.result||"simulation_cap",lossReason:g.lossReason||null,elapsed:Number(finished.toFixed(2)),
    firstEscape: firstEscape==null?null:Number(firstEscape.toFixed(2)),route:g.dorm.exit??null,escapeRoutes:Object.values(g.players).filter(p=>p.escaped).map(p=>p.escapeRoute),catches:g.ghost.catches,
    taskCount:g.dorm.done.length,tasks:g.dorm.done,remaining:g.seconds,startedHunt,ghostTravel:Math.round(ghostTravel),playerTravel:Math.round(playerTravel),lastProgress:Number(lastProgress.toFixed(2)),
    completedFinalAttempts:durations,wallMs:Math.round(performance.now()-wall)};
  cases.push(rec);
  console.log(JSON.stringify(rec));
}
Math.random=source;
if(process.argv.includes("--output"))writeFileSync(arg("--output","balance.json"),JSON.stringify({dt,simulation:"host step; production bot controllers, regular hunt",cases,wallSeconds:(performance.now()-first)/1000},null,2)+"\n");
