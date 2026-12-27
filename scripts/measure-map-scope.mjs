// Seeded local host sample. No teleports, injected gear or changes to AI.
import {resolveScope,scopeName} from "../src/map-scope.js";
import {newGame,step} from "../src/game.js";
import {hospitalCaseProgress,hospitalCaseComplete} from "../src/hospital.js";
import {completedWork,escapeReady} from "../src/dorm-quests.js";
import {height} from "../src/stairs.js";
import {hospitalLocation} from "../src/hospital-plan.js";

const [map="hospital",profile="full",count="1",hunters="1",sample="30",start="1"]=process.argv.slice(2);
if(!["hospital","dorm"].includes(map)||!["auto","full","compact","standard","large"].includes(profile)||
  !/^[1-8]$/.test(count)||!["1","2"].includes(hunters)||![sample,start].every(n=>Number.isSafeInteger(+n)&&+n>0))
  throw Error("Expected [hospital|dorm] [auto|full|compact|standard|large] [survivors 1–8] [hunters 1–2] [rounds] [first seed]");
const dt=.08;
const quantile=(times,q)=>times[Math.floor((times.length-1)*q)];
function simulate(seed){
  let state=seed;
  const original=Math.random;
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  try{
    const slots=Array.from({length:+count},(_,i)=>i);
    const g=newGame(slots,{map,mapScope:profile,dormV2:map==="dorm",botSlots:slots,rescuePilot:true,
      careers:Object.fromEntries(slots.map(i=>[i,["runner","medic","guard","blind"][i%4]])),
      ...(hunters==="2"?{secondGhost:{type:"doll"}}:{})});
    if(scopeName(g.dorm??g.hospital)!==resolveScope(profile,+count))throw Error("Profile unavailable");
    const seconds=g.seconds,ticks=[],people=Object.values(g.players);
    const stats={map,profile,seed,survivors:+count,hunters:+hunters,metres:0,walking:0,work:0,opening:0,firstHit:null,caseAt:null,gateAt:null};
    for(let i=0;!g.result&&i<Math.ceil(seconds/dt)+1;i++){
      const prev=people.map(p=>[p.x,p.z,height(p)]);
      const t=performance.now();
      step(g,{},dt);
      ticks.push(performance.now()-t);
      for(const [j,p] of people.entries()){
        const [x,z,y]=prev[j],m=Math.hypot(x-p.x,z-p.z,y-height(p));
        if(m>.001){stats.metres+=m;stats.walking+=dt;}
        if(p.exitPose)stats.opening+=dt;
        else if(p.questPose||p.work)stats.work+=dt;
      }
      if(stats.firstHit==null&&(g.ghost.catches||g.partner?.catches)){
        stats.firstHit=ticks.length*dt;
        const hit=people.find(p=>p.hits>0);
        if(g.hospital&&hit)stats.firstHitPoint={x:hit.x,z:hit.z,floor:hit.floor,area:hospitalLocation(hit)};
      }
      if(g.hospital?hospitalCaseComplete(g.hospital):escapeReady(g))stats.caseAt??=ticks.length*dt;
      if(Object.values(g.exitOpenings).some(q=>q.open))stats.gateAt??=ticks.length*dt;
    }
    ticks.sort((a,b)=>a-b);
    // A successful individual escape can end a round in a team draw.
    if(!g.roundOutcome)throw Error("Unfinished round at seed "+seed);
    return {...stats,winner:g.roundOutcome.winner,elapsed:ticks.length*dt,escaped:g.roundOutcome.escaped,
      progress:g.hospital?hospitalCaseProgress(g.hospital).done:completedWork(g),rescues:g.rescueStats?.saved??0,
      p50ms:quantile(ticks,.5),p95ms:quantile(ticks,.95)};
  }finally{Math.random=original;}
}
for(let i=0;i<+sample;i++)console.log(JSON.stringify(simulate(+start+i),(_,v)=>typeof v==="number"?+v.toFixed(4):v));
