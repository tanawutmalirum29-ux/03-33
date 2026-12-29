// Separate staged chase opportunities, never included in the unchanged role benchmarks.
// The hunter is in an ordinary recovery period and receives normal standing input.
// The survivor's own bot controller and host must decide and execute each action.
import {newGame,step} from "../src/game.js";
import {chaseAt} from "../src/chase-plan.js";
import {setBotLevels} from "../src/bot-level.js";
import {clear,sight} from "../src/floor.js";
import assert from "node:assert/strict";
const rows=[
 ["dorm","window",1,-16.27,1.45,-14.27,-2.55],
 ["hospital","window",10,-28.15,-30.52,-26.65,-35.02],
 ["dorm","pallet",1,-9.27,0,-5.67,-.5],
 ["hospital","pallet",10,5,-32.7,5.5,-29.1]
];
for(const [map,kind,floor,x,z,gx,gz] of rows)for(const level of ["easy","normal","hard","expert"]){
 const game=newGame([0,1,2],{map,dormV2:true,mapScope:"full",ghostSlot:2,ghostType:"osman",careers:{0:"electrician"},spawnRandom:()=>.5});
 const p=game.players[0],g=game.ghost;game.players[1].x=999;
 Object.assign(p,{x,z,floor,bot:true,shield:0,items:[]});
 Object.assign(g,{x:gx,z:gz,floor,active:true,delay:0,stun:0,wakeRemaining:0,skillLock:0,attack:{phase:"recovery",remaining:1.2}});
 setBotLevels(game,{survivorsLevel:level,huntersLevel:"hard"});
 const w=chaseAt(game,floor)[kind==="window"?"windows":"pallets"][0];
 assert(clear(p.x,p.z,floor,true,true,game)&&clear(g.x,g.z,floor,true,true,game)&&sight(p,g,game));
 let usedAt,completedAt,hit=false;
 for(let i=1;i<=100;i++){
  step(game,{2:{yaw:g.yaw-Math.PI,pitch:0,forward:0,right:0}},.025);
  const t=+(i*.025).toFixed(3);
  if(kind==="window"){
   if(p.vault?.wallId===w.id)usedAt??=t;
   if(usedAt!=null&&!p.vault&&clear(p.x,p.z,floor,true,true,game))completedAt??=t;
  }else{
   if(game.pallets?.[w.id])usedAt??=t;
   if((game.romanWalls||[]).some(v=>v.id===w.id))completedAt??=t;
  }
  if(p.lives<2||p.downed)hit=true;
  if(completedAt!=null)break;
 }
 console.log(JSON.stringify({map,kind,point:w.code,level,usedAt,completedAt,hit,success:completedAt!=null&&!hit}));
}
