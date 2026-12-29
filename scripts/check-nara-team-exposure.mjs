import {newGame,step} from "../src/game.js";
import {sight,clear} from "../src/floor.js";
import {setBotLevels} from "../src/bot-level.js";
import {attackYaw} from "../src/ghost-combat.js";
import assert from "node:assert/strict";
for(const map of ["dorm","hospital"])for(const level of ["hard","expert"]){
 const game=newGame([0,1,8],{map,dormV2:true,mapScope:"full",ghostSlot:8,ghostType:"doll",careers:{0:"journalist",1:"runner"},spawnRandom:()=>.5});
 const p=game.players[0],ally=game.players[1],g=game.ghost;
 const at=map==="dorm"?{floor:1,x:-5,z:-19}:{floor:11,x:-6,z:0};
 Object.assign(g,at,{active:true,delay:0,wakeRemaining:0,skillLock:0});
 Object.assign(p,at,{x:at.x+6,bot:true,shield:0,items:[]});
 Object.assign(ally,at,{x:at.x-1.45,shield:99,items:[]});
 g.yaw=attackYaw(g,ally);
 assert([p,g,ally].every(a=>clear(a.x,a.z,a.floor,true,true,game))&&sight(p,g,game),map);
 setBotLevels(game,{survivorsLevel:level,huntersLevel:"hard"});
 let photoAt,maxProgress=0,firstHit;
 for(let i=1;i<=240;i++){
   step(game,{8:{yaw:g.yaw-Math.PI,pitch:0,forward:0,right:0,attack:true},1:{yaw:0,pitch:0,forward:0,right:0}},.025);
   maxProgress=Math.max(maxProgress,p.photoProgress||0);
   if(p.lives<2)firstHit??=i*.025;
   if(p.photoUses){photoAt=i*.025;break}
 }
 console.log(JSON.stringify({map,level,maxProgress,photoAt,firstHit,success:!!p.photoUses}));
}
