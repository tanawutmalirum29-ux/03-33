// Reproduce the Hard Vesper P02 corner; 160 deterministic seeds, ordinary host movement.
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
const results=[];const original=Math.random;
for(let seed=1;seed<=160;seed++){
 let r=seed;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/2**32);
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"shadow",perk:"restless"}]});
 const g=game.ghost;Object.assign(g,{x:9.496407859779046,z:4.836215379654938,floor:1,yaw:.021928581691733395,active:true,delay:0,stun:0,frozen:0,wakeRemaining:0,hearts:3,skillLock:0,recharge:100,roam:{x:15.02,z:6,floor:1,v2:true},roamClock:0,trail:null});
 for(const p of Object.values(game.players))Object.assign(p,{bot:false,floor:3});
 const w={id:700102,code:"P02",floor:1,x:10,z:6,axis:"z",width:1.88,ax:10,az:5.06,bx:10,bz:6.94,landing:.73,pallet:true,hinge:"positive"};
 game.romanWalls=[w];game.pallets={[w.id]:{remaining:0,landed:true}};
 let started=false;const start={x:g.x,z:g.z};for(let i=0;i<220;i++){advanceRound(game,{},.025);if(g.breakWall)started=true;if(!game.romanWalls.length||Math.hypot(g.x-start.x,g.z-start.z)>2.5)break;}
 const pass=Math.hypot(g.x-start.x,g.z-start.z)>2.5||started&&!game.romanWalls.length;
 results.push({seed,pass,x:g.x,z:g.z,walls:game.romanWalls.length,started});if(!pass) console.error('fail',seed);
}
Math.random=original;console.log(JSON.stringify(results));
