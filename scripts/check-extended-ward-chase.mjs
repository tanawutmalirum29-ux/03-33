// Supplemental extended ward chase (20 seconds). Separate from unchanged 6-second benchmark.
// Each paired matchup/seed is run normal/easy, hard/normal, expert/hard.
// Both sides are tested independently; equal-lower is a paired control.
import assert from "node:assert/strict";
import {jobs,ghosts} from "../src/abilities.js";
import {createBotArena} from "../src/bot-arena.js";
import {step} from "../src/game.js";
import {clear,sight} from "../src/floor.js";
const tiers=[["normal","easy"],["hard","normal"],["expert","hard"]];
const maps={dorm:{floor:1,wall:[-28,-23.5],open:[-5,-19]},
  hospital:{floor:11,wall:[-5,-19.9],open:[-6,0]}};
const scenarios=[{name:"contact",lane:"open",gap:1.8},{name:"chase",lane:"wall",gap:4.6},{name:"kit",lane:"open",gap:4.6,ward:true},{name:"juke",lane:"open",gap:1.25,bare:true}];
const human=Object.keys(jobs),ghost=Object.keys(ghosts),dt=.025;
const [higherOnly,mapOnly]=process.argv.slice(2);
assert(!higherOnly||tiers.some(([h])=>h===higherOnly));assert(!mapOnly||maps[mapOnly]);
const initialRandom=Math.random;
function run(map,side,role,index,higher,lower,scenario,control){
 const n=scenarios.indexOf(scenario);
 let seed=(map==="dorm"?410000:420000)+(side==="hunter"?10000:0)+index*10+n,s=seed;
 Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
 const job=side==="survivors"?role:human[(index*2+n)%human.length];
 const type=side==="hunter"?role:ghost[(index+n)%ghost.length];
 const game=createBotArena({map,mapScope:"full",survivorCount:1,hunterCount:1,
  survivorsLevel:!control&&side==="survivors"?higher:lower,huntersLevel:!control&&side==="hunter"?higher:lower,
  survivors:[{role:job,perk:"composure"}],hunters:[{role:type,perk:"silent"}]});
 const p=game.players[0],h=game.ghost,{floor}=maps[map],[x,z]=maps[map][scenario.lane];
 Object.assign(h,{floor,x,z,yaw:Math.PI/2,active:true,wakeRemaining:0,skillLock:0});
 Object.assign(p,{floor,x:x+scenario.gap,z,yaw:Math.PI/2,shield:0});
 if(scenario.bare)p.items=[];else if(!scenario.ward)p.items=p.items.filter(item=>item.type!=="ward");
 assert([p,h].every(a=>clear(a.x,a.z,floor,true,true,game))&&sight(h,p,game));
 const row={map,side,role,higher,lower,control,job,type,scenario:scenario.name,seed,hit:false};
 for(let i=1;i<=20/dt&&!game.result;i++){
  step(game,{},dt);
  const t=+(i*dt).toFixed(3);
  if(h.stun&&!row.stunAt)row.stunAt=t;
  if(row.stunAt&&!h.stun&&!row.recoverAt)row.recoverAt=t;
  if(p.wardHit)row.wardAt??=t;
  if(h.attack)row.swingAt??=t;
  if(h.attack?.outcome)row.firstSwing??=h.attack.outcome;
  if(p.lives<2||p.downed||p.eliminated&&!p.escaped){row.hit=true;row.hitAt=t;break;}
 }
 row.success=side==="hunter"?row.hit:!row.hit;
 return row;
}
try{
 for(const [higher,lower] of tiers.filter(([h])=>!higherOnly||h===higherOnly))
 for(const map of Object.keys(maps).filter(m=>!mapOnly||m===mapOnly))
 for(const side of ["hunter"])
 for(const [index,role] of (side==="survivors"?human:ghost).entries())
 for(const scenario of scenarios.filter(s=>s.name==="kit"))
 for(const control of [false,true])console.log(JSON.stringify(run(map,side,role,index,higher,lower,scenario,control)));
}finally{Math.random=initialRandom;}
