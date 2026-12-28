// Run paired production bot rounds. Pass a checkout of the previous revision
// with --base=... . Redirect stdout to JSONL. --shard=0/8 runs one eighth.
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {scopeIds} from "../src/map-scope.js";
import {ghosts,jobs} from "../src/abilities.js";
import {V2_HUMANS} from "../src/room.js";

const options=Object.fromEntries(process.argv.slice(2).map(arg=>arg.slice(2).split("=")));
if(!options.base)throw Error("Pass --base=path/to/previous/checkout");
const [index,total]=(options.shard??"0/1").split("/").map(Number);
const seeds=Number(options.seeds??1);
if(![index,total,seeds].every(Number.isInteger)||index<0||index>=total||seeds<1)throw Error("Invalid shard or seeds");
const versions=await Promise.all([options.base,"."].map(async path=>{
 const load=name=>import(pathToFileURL(resolve(path,"src",name+".js")));
 const {newGame,step}=await load("game"),{scoreSnapshot}=await load("score-system");
 return {newGame,step,scoreSnapshot};
}));
const types=Object.keys(ghosts),roles=Object.keys(jobs);
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
function play({newGame,step,scoreSnapshot},{map,mapScope,ghostType,count,dual,seed}){
 const original=Math.random;
 let state=seed;
 Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
 try{
  const slots=Array.from({length:count},(_,i)=>i);
  const careers=Object.fromEntries(slots.map(i=>[i,roles[(seed+i)%roles.length]]));
  const humanPerks=Object.fromEntries(slots.map(i=>[i,"random"]));
  const secondGhost=dual?{slot:null,type:types[(types.indexOf(ghostType)+1)%types.length],perk:"random"}:null;
  const g=newGame(slots,{dormV2:true,map,mapScope,botSlots:slots,careers,humanPerks,ghostType,ghostPerk:"random",
   secondGhost,rescuePilot:count>1,spawnRandom:Math.random});
  const people=Object.values(g.players),hunters=[g.ghost,g.partner].filter(Boolean);
  const journeys=[],chases=[],previous=new Map(),pursuit=new Map();
  const dt=.025,limit=Math.ceil((g.seconds+1)/dt);
  for(let i=0;!g.result&&i<limit;i++){
   step(g,{},dt);
   for(const p of people){
    const a=p.questPose,task=p.work?.id??(a&&[a.floor,a.x,a.z].join(","));
    const last=previous.get(p);
    if(p.downed||p.eliminated){previous.delete(p);continue;}
    if(task!=null){
     if(last&&task!==last.task)journeys.push(last.moving);
     previous.set(p,{task,moving:0});
    }else if(last&&(p.motion>.1||p.transit||p.vault))last.moving+=dt;
   }
   // Count only confirmed chase time, grouping gaps under two seconds.
   if(i%10===9||g.result)for(const h of hunters){
    const t=scoreSnapshot(g,h).chaseSeconds||0;
    const c=pursuit.get(h)??{total:0,last:0,span:0};
    if(t>c.total){
     if(c.span&&i-c.last>=2/dt){chases.push(c.span);c.span=0;}
     c.span+=t-c.total;c.total=t;c.last=i;
    }
    pursuit.set(h,c);
   }
  }
  if(!g.roundOutcome)throw Error("Incomplete round "+JSON.stringify({map,mapScope,ghostType,count,dual,seed}));
  for(const {span} of pursuit.values())if(span)chases.push(span);
  const stats=a=>({role:a.job||a.type,perk:a.perk,skills:scoreSnapshot(g,a).skill||0});
  return {winner:g.roundOutcome.winner,downs:g.rescueStats?.downs??0,chases:chases.length,meanChase:mean(chases),
    journeys:journeys.length,meanTravel:mean(journeys),survivors:people.map(stats),hunters:hunters.map(stats)};
 }finally{Math.random=original;}
}
let caseId=0;
for(let repeat=0;repeat<seeds;repeat++)for(let count=1;count<=V2_HUMANS;count++)
 for(const ghostType of types)for(const mapScope of scopeIds)for(const map of ["dorm","hospital"])for(const dual of [false,true]){
  const seed=333+caseId++;
  if((caseId-1)%total!==index)continue;
  const scenario={map,mapScope,count,dual,ghostType,seed};
  const [before,after]=versions.map(v=>play(v,scenario));
  console.log(JSON.stringify({...scenario,before,after}));
 }
