// Active-hunter balance survey (no injected position, inventory or win).
// Roof: native survivor bots. Ground: chosen-route scripted ordinary inputs
// through the shared hospital objective pilot, like a coordinated team
// following the visible journal markers. Not a real-player win rate.
// Usage: node scripts/check-hospital-active-balance.mjs
// Options: --seeds=4,6 --difficulty=normal --ghost=warden --partner=doll
//          --teams=1,2,4,8 --hunters=1,2 --routes=0,1,2,3 (3=roof)
import { newGame,step } from "../src/game.js";
import { escapePlans,escapeTasks,currentTasks,hospitalCaseComplete } from "../src/hospital.js";
import { hospitalObjectiveInput } from "../src/hospital-bot.js";
const arg=(key,fallback)=>process.argv.find(a=>a.startsWith("--"+key+"="))?.slice(key.length+3)??fallback;
const seeds=arg("seeds","4,6").split(",").map(Number);
const difficulty=arg("difficulty","normal"),ghostType=arg("ghost","warden"),partnerType=arg("partner","doll");
const teams=arg("teams","1,2,4,8").split(",").map(Number),hunterCounts=arg("hunters","1,2").split(",").map(Number),
  routes=arg("routes","0,1,2,3").split(",").map(Number);
if(!teams.length||!teams.every(n=>Number.isInteger(n)&&n>=1&&n<=8)||!hunterCounts.length||!hunterCounts.every(n=>[1,2].includes(n))||
  !routes.length||!routes.every(n=>[0,1,2,3].includes(n)))throw Error("Invalid benchmark matrix");
if(!seeds.length||seeds.some(n=>!Number.isSafeInteger(n)||n<0)||!["easy","normal","hard"].includes(difficulty)||
  ![ghostType,partnerType].every(t=>["warden","doll","blackout"].includes(t)))throw Error("Invalid benchmark options");
const dt=.05,jobs=["runner","medic","blind","guard"];
function run(route,count,ghosts,seed){
  let random=seed;const original=Math.random;
  Math.random=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
  try{
    const slots=Array.from({length:count},(_,i)=>i);
    const careers=Object.fromEntries(slots.map(i=>[i,jobs[i%jobs.length]]));
    const roof=route===3;
    const game=newGame(slots,{map:"hospital",difficulty,careers,ghostType,botSlots:roof?slots:[],rescuePilot:true,
      ...(ghosts===2?{secondGhost:{slot:null,type:partnerType,perk:"lightborn"}}:{})});
    let frame=0,active=false,firstHit=null,litSeconds=0,caseSeconds=null,routeOpenedSeconds=null;
    const limit=Math.ceil(game.seconds/dt)+10;
    for(;!game.result&&frame<limit;frame++){
      const inputs={};
      if(!roof){
        const goals=escapeTasks(game.hospital);
        for(const [slot,p] of Object.entries(game.players))
          if(!p.eliminated&&!p.downed&&!p.transit){
            const tasks=currentTasks(game,p);
            const goal=tasks.length?(p.items.some(i=>i.type==="fuse")?tasks[0]:tasks[Number(slot)%tasks.length]):goals[route];
            inputs[slot]=hospitalObjectiveInput(game,Number(slot),p,goal,dt);
          }
      }
      step(game,inputs,dt);
      active ||= game.ghost.active;
      if(caseSeconds===null&&hospitalCaseComplete(game.hospital))caseSeconds=+((frame+1)*dt).toFixed(2);
      if(routeOpenedSeconds===null&&game.hospital.routeReadyAt?.[route]!=null)routeOpenedSeconds=+((frame+1)*dt).toFixed(2);
      if(firstHit===null&&(game.ghost.catches||game.partner?.catches))firstHit=frame*dt;
      litSeconds+=Object.values(game.players).filter(p=>p.light).length*dt;
    }
    return {strategy:roof?"native-story-ai":"chosen-ground-route",route:roof?"roof":escapePlans[route].name,
      count,ghosts,seed,difficulty,ghostType,partnerType:ghosts===2?partnerType:null,result:game.result||"unfinished",
      reason:game.lossReason||null,elapsed:+(frame*dt).toFixed(2),firstHit,
      activeHunter:active,catches:[game.ghost,game.partner].filter(Boolean).map(g=>g.catches),
      chapter:game.hospital.chapter,progress:roof?game.hospital.log.length:game.hospital.routeProgress[route]||0,
      caseSeconds,routeOpenedSeconds,escapePhaseSeconds:caseSeconds===null?null:+(frame*dt-caseSeconds).toFixed(2),caseComplete:hospitalCaseComplete(game.hospital),escapes:game.hospital.escape||null,rescue:game.rescueStats||null,litSeconds:+litSeconds.toFixed(2)};
  }finally{Math.random=original;}
}
const rows=[];
for(const route of routes)for(const count of teams)for(const ghosts of hunterCounts)for(const seed of seeds){
  const row=run(route,count,ghosts,seed);rows.push(row);console.log(JSON.stringify(row));
}
const summary=Object.fromEntries([...new Set(rows.map(row=>row.route))].map(route=>{
  const all=rows.filter(row=>row.route===route);
  return [route,{won:all.filter(row=>row.result==="won").length,total:all.length,active:all.filter(row=>row.activeHunter).length,meanSeconds:all.reduce((sum,row)=>sum+row.elapsed,0)/all.length,hits:all.reduce((sum,row)=>sum+row.catches.reduce((a,b)=>a+b,0),0),
    byTeam:Object.fromEntries(teams.map(count=>{
      const team=all.filter(row=>row.count===count);
      return [count,{won:team.filter(row=>row.result==="won").length,total:team.length,meanSeconds:team.reduce((sum,row)=>sum+row.elapsed,0)/team.length,hits:team.reduce((sum,row)=>sum+row.catches.reduce((a,b)=>a+b,0),0)}];
    }))}];
}));
console.error(JSON.stringify(summary));
