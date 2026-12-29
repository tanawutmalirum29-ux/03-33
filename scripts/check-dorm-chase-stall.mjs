// QA replay of the exact positions observed in the long Osman match.
// Controlled initial placement only; all later movement and combat use host.
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {resetOsmanCooldown,osmanState} from "../src/osman-world.js";
import {sight,clear} from "../src/floor.js";
import {scoreSnapshot} from "../src/score-system.js";
function run(type,level){
 let seed=31006;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 const g=createBotArena({map:"dorm",mapScope:"auto",survivorCount:4,hunterCount:1,huntersLevel:"expert",survivorsLevel:level,survivors:[{role:"journalist"},{role:"roman"},{role:"runner"},{role:"novice"}],hunters:[{role:type,perk:"hearing"}]});
 const h=g.ghost,p=g.players[1];
 Object.assign(h,{x:12.6525996,z:-9.4961474,floor:1,yaw:1.54555,active:true,wakeRemaining:0,skillLock:300,delay:0});
 Object.assign(p,{x:17.5000940,z:-11.5002669,floor:1,yaw:0,lives:2,shield:0,items:[]});
 for(const [id,q] of Object.entries(g.players))if(id!=="1")q.eliminated=true;
 if(osmanState(g))osmanState(g).cooldownUntil=300;
 if(!clear(h.x,h.z,h.floor,true,true,g)||!clear(p.x,p.z,p.floor,true,true,g)||!sight(h,p,g))throw Error("bad observed positions");
 const initial=[h.x,h.z,p.x,p.z],rows=[];
 for(let i=0;i<800&&!g.result;i++){
   advanceRound(g,{},.025);
   if(i%20===19)rows.push({t:+g.team.time.toFixed(2),h:[+h.x.toFixed(3),+h.z.toFixed(3)],p:[+p.x.toFixed(3),+p.z.toFixed(3)],gap:+Math.hypot(h.x-p.x,h.z-p.z).toFixed(3),hm:+(h.motion||0).toFixed(2),pm:+(p.motion||0).toFixed(2),lives:p.lives,attack:h.attack?.phase,down:!!p.downed});
 }
 return {type,level,initial,rows,heartsHit:scoreSnapshot(g,h).heartsHit||0};
}
for(const type of ["osman","doll","warden"])for(const level of ["hard","expert"])console.log(JSON.stringify(run(type,level)));
