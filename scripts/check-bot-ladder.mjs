// Separate supplementary four-level acceptance: do not count these rows as
// part of the established 36 / 1728 / 288 paired performance benchmark.
// Each profession sees the same fixed opponent and scenario at every level.
import assert from "node:assert/strict";
import {jobs,ghosts} from "../src/abilities.js";
import {createBotArena} from "../src/bot-arena.js";
import {step} from "../src/game.js";
import {clear,sight} from "../src/floor.js";
const levels=["easy","normal","hard","expert"];
const maps={dorm:{floor:1,wall:[-28,-23.5],open:[-5,-19]},
  hospital:{floor:11,wall:[-5,-19.9],open:[-6,0]}};
const scenarios=[{name:"juke",lane:"open",gap:1.25,bare:true},{name:"chase",lane:"wall",gap:4.6}];
const human=Object.keys(jobs),ghost=Object.keys(ghosts),dt=.025;
const initialRandom=Math.random;
function run(map,side,role,index,level,scenario){
 let seed=(map==="dorm"?310000:320000)+(side==="hunter"?10000:0)+index*10+(scenario.bare?1:2),s=seed;
 Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
 const job=side==="survivors"?role:human[(index*2+(scenario.bare?0:1))%human.length];
 const type=side==="hunter"?role:ghost[(index+(scenario.bare?0:1))%ghost.length];
 const game=createBotArena({map,mapScope:"full",survivorCount:1,hunterCount:1,
  survivorsLevel:side==="survivors"?level:"hard",huntersLevel:side==="hunter"?level:"hard",
  survivors:[{role:job,perk:"composure"}],hunters:[{role:type,perk:"silent"}]});
 const p=game.players[0],h=game.ghost, {floor}=maps[map],[x,z]=maps[map][scenario.lane];
 Object.assign(h,{floor,x,z,yaw:Math.PI/2,active:true,wakeRemaining:0,skillLock:0});
 Object.assign(p,{floor,x:x+scenario.gap,z,yaw:Math.PI/2,shield:0});
 if(scenario.bare)p.items=[];else p.items=p.items.filter(item=>item.type!=="ward");
 assert([p,h].every(a=>clear(a.x,a.z,floor,true,true,game))&&sight(h,p,game));
 const result={map,side,role,level,job,type,scenario:scenario.name,seed,hit:false};
 for(let i=1;i<=6/dt&&!game.result;i++){
  step(game,{},dt);
  const t=+(i*dt).toFixed(3);
  if(h.attack)result.swingAt??=t;
  if(h.attack?.outcome)result.firstSwing??=h.attack.outcome;
  if(p.lives<2||p.downed||p.eliminated&&!p.escaped){result.hit=true;result.hitAt=t;break;}
 }
 return result;
}
try{
 for(const map of Object.keys(maps))
 for(const side of ["survivors","hunter"])
 for(const [index,role] of (side==="survivors"?human:ghost).entries())
 for(const scenario of scenarios)
 for(const level of levels)
  console.log(JSON.stringify(run(map,side,role,index,level,scenario)));
}finally{Math.random=initialRandom;}
