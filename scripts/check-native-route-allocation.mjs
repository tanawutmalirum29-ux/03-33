import { fileURLToPath,pathToFileURL } from "node:url";
import { resolve } from "node:path";
// Same four native bot seeds, no custom pilot or forced outcome.
const cwd=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL("..",import.meta.url));
const {newGame,step}=await import(pathToFileURL(resolve(cwd,"src/game.js")));
const {hospitalCaseComplete}=await import(pathToFileURL(resolve(cwd,"src/hospital.js")));
const {hospitalBotAssignmentSnapshot}=await import(pathToFileURL(resolve(cwd,"src/hospital-bot.js")));
for(const [seed,type,partner] of [[4,"warden","doll"],[6,"doll","blackout"],[13,"blackout","warden"],[29,"warden","blackout"]]){
 let random=seed;const original=Math.random;Math.random=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
 try{
  const slots=Array.from({length:8},(_,i)=>i),careers=Object.fromEntries(slots.map(i=>[i,["runner","medic","blind","guard"][i%4]]));
  const g=newGame(slots,{map:"hospital",questEnabled:true,difficulty:"normal",ghostType:type,secondGhost:{slot:null,type:partner,perk:"lightborn"},botSlots:slots,careers,rescuePilot:true,spawnRandom:Math.random});
  const dt=.05;let caseAt=null,standing=0,idle=0,unassigned=0,routeStanding=0,routeIdle=0,routeUnassigned=0,routeAssigned=0,routeWork=0,active=false,peakRoutes=0;
  for(let i=0;i<34000&&!g.result;i++){
   step(g,{},dt);
   active ||=g.ghost.active&&g.partner.active;
   if(caseAt==null&&hospitalCaseComplete(g.hospital))caseAt=g.elapsedPlay;
   const assigned=hospitalBotAssignmentSnapshot(g),alive=Object.entries(g.players).filter(([,p])=>!p.eliminated&&!p.downed);
   const none=alive.filter(([slot,p])=>!assigned.has(slot)&&!p.questPose);
   standing+=alive.length*dt;unassigned+=none.length*dt;idle+=none.filter(([,p])=>!p.transit&&(p.motion??0)<.1).length*dt;
   if(caseAt!=null){
    routeStanding+=alive.length*dt;routeUnassigned+=none.length*dt;routeIdle+=none.filter(([,p])=>!p.transit&&(p.motion??0)<.1).length*dt;
    routeAssigned+=alive.filter(([slot])=>assigned.has(slot)).length*dt;
    routeWork+=alive.filter(([,p])=>p.questPose).length*dt;
    peakRoutes=Math.max(peakRoutes,new Set([...assigned.values()].map(q=>q.route).filter(v=>v!=null)).size);
   }
  }
  console.log(JSON.stringify({seed,type,partner,result:g.result||"unfinished",elapsed:+g.elapsedPlay.toFixed(2),caseAt:caseAt==null?null:+caseAt.toFixed(2),caseComplete:hospitalCaseComplete(g.hospital),escape:g.hospital.escape||null,routeProgress:g.hospital.routeProgress,active,hits:[g.ghost.catches,g.partner.catches],standing:+standing.toFixed(2),idle:+idle.toFixed(2),unassigned:+unassigned.toFixed(2),routeStanding:+routeStanding.toFixed(2),routeIdle:+routeIdle.toFixed(2),routeUnassigned:+routeUnassigned.toFixed(2),routeAssigned:+routeAssigned.toFixed(2),routeWork:+routeWork.toFixed(2),peakRoutes}));
 }finally{Math.random=original;}
}
