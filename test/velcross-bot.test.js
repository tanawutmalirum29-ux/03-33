import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {ghostCanSee} from "../src/hearing.js";
import {riftSegmentLegal,VELCROSS} from "../src/velcross-rift.js";
import {botVelcrossPrep,botVelcrossDashIntent} from "../src/velcross-bot.js";
function fixture(difficulty="expert"){
 const game=newGame([1,2],{map:"dorm",dormV2:true,ghostSlot:null,ghostType:"velcross",difficulty,spawnRandom:()=>.5});
 const g=game.ghost;Object.assign(g,{difficulty,active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,pitch:0,yaw:0,x:-22.5,z:-15.5,floor:3});
 const p=game.players[1];Object.assign(p,{x:g.x,z:g.z+5.2,floor:g.floor,shield:0,lives:2});
 Object.assign(game.players[2],{x:-15,z:-10,floor:4,shield:0,lives:2});
 const tick=()=>step(game,{1:{yaw:0,pitch:0,forward:0,right:0},2:{yaw:0,pitch:0,forward:0,right:0}},.025);
 return {game,g,p,tick};
}
test("all four bot levels use three genuine legal taps and ordinary one-swing hit, with tier reaction differences",()=>{
 const launches=[];
 for(const difficulty of ["easy","normal","hard","expert"]){
   const {game,g,p,tick}=fixture(difficulty);let aAt=null,bAt=null,dashAt=null,hitAt=null;
   for(let i=0;i<90;i++){
     const old={x:g.x,z:g.z};const wasDashing=!!g.velcrossDash;
     tick();
     const travel=Math.hypot(g.x-old.x,g.z-old.z);
     assert(travel<=VELCROSS.speed*.025+1e-6,"bot cannot teleport or bypass speed limit");
     if(g.velcrossNotice?.kind==="a"&&aAt===null){aAt=i;assert(g.velcrossRift.a);assert(Math.hypot(g.x-g.velcrossRift.a.x,g.z-g.velcrossRift.a.z)<=1);}
     if(g.velcrossNotice?.kind==="b"&&bAt===null){bAt=i;assert(riftSegmentLegal(game,g.velcrossRift.a,g.velcrossRift.b));}
     if(g.velcrossNotice?.kind==="dash"&&dashAt===null){dashAt=i;assert(!wasDashing);assert.equal(g.attackSeq,0);assert(g.velcrossDash);}
     if(g.velcrossNotice?.kind==="hit"){hitAt=i;assert.equal(g.attackSeq,1);assert.equal(g.attack?.duration,2.8);assert.equal(g.recharge,24);assert.equal(p.lives,1);break;}
   }
   assert(aAt!==null&&bAt>aAt&&dashAt>bAt&&hitAt>dashAt,difficulty);
   launches.push(dashAt);
 }
 assert(launches[0]>launches[1]&&launches[1]>launches[2]&&launches[2]>launches[3],launches.join(","));
});
test("bot cannot start a rift toward an unseen/foreign-floor target or use illegal corridor",()=>{
 const {game,g,p}=fixture();let team=[["1",p]];
 assert(ghostCanSee(g,p,game));
 p.hidden=true;assert(!botVelcrossPrep(game,g,team));assert(!g.velcrossRift);
 p.hidden=false;p.floor=4;assert(!botVelcrossPrep(game,g,team));assert(!g.velcrossRift);
 p.floor=3;
 game.romanWalls=[{id:12,floor:3,ax:-24,az:g.z+2,bx:-21,bz:g.z+2,pallet:true}];
 assert(!botVelcrossPrep(game,g,team));assert(!g.velcrossRift);
});
test("sight loss aborts setup and disables dash attack without tracking hidden coordinates",()=>{
 const {game,g,p}=fixture(),team=[["1",p]];
 assert(botVelcrossPrep(game,g,team));assert(g.velcrossRift.a);
 game.team.time+=.03;p.hidden=true;p.x+=100;
 assert(!botVelcrossPrep(game,g,team));assert(!g.velcrossRift.b);
 const f=fixture();
 f.tick();f.tick();f.tick();assert(f.g.velcrossDash);
 f.p.hidden=true;f.p.x+=100;
 assert.equal(botVelcrossDashIntent(f.game,f.g,[["1",f.p]]),null);
 assert.equal(f.g.attackSeq,0);
 const human=fixture();human.g.slot=4;
 assert(!botVelcrossPrep(human.game,human.g,[["1",human.p]]));
});
