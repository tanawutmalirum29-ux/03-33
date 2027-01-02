import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {dormClear,nextTurn} from "../src/dorm-path.js";
import {romanBreakRemaining} from "../src/roman-wall.js";

function fixture(pos,wall,goal){
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"blackout",perk:"silent"}]});
 const g=game.ghost;
 Object.assign(g,{...pos,floor:1,active:true,delay:0,stun:0,frozen:0,wakeRemaining:0,skillLock:0,recharge:100,roam:goal,roamClock:0,trail:null});
 game.romanWalls=[{...wall,id:1,floor:1,created:0}];game.romanClock=45;game.team.time=45;
 for(const p of Object.values(game.players))Object.assign(p,{bot:false,floor:3});
 return game;
}
test("Expert Nox walks around a short immune Roman wall during actual stalled patrol",()=>{
 const pos={x:-12.996510196743534,z:.7275556463747125};
 const g=fixture(pos,{ax:-12.648244700977775,az:-2.855951951173928,bx:-13.423735979547056,bz:1.1359828984033076},{x:11,z:-13.87,floor:1,v2:true}),hunter=g.ghost;
 assert(romanBreakRemaining(g,g.romanWalls[0])>10);
 let moved=false;
 for(let i=0;i<240;i++){
  const old={x:hunter.x,z:hunter.z};advanceRound(g,{},.025);
  assert(Math.hypot(hunter.x-old.x,hunter.z-old.z)<.3);assert(!hunter.breakWall&&!hunter.vault);
  assert(g.romanWalls.some(w=>w.id===1));assert(dormClear(g,hunter.x,hunter.z,hunter.floor));
  if(Math.hypot(hunter.x-pos.x,hunter.z-pos.z)>2.5){moved=true;break;}
 }
 assert(moved,"short obstruction has a real detour");assert(romanBreakRemaining(g,g.romanWalls[0])>0);
});
test("long Roman wall keeps the original Expert Nox route rather than forcing the short-wall detour",()=>{
 const pos={x:-7.762210611967742,z:-7.500000000000001};
 const g=fixture(pos,{ax:-8.0313029736126,az:-10.858791563272415,bx:-8.84313735445665,bz:10.859321587498307},{x:-15.02,z:0,floor:1,v2:true}),h=g.ghost;
 const original=nextTurn(g,h,h.roam);
 for(let i=0;i<100;i++){g.team.time=45+i*.025;assert.deepEqual(nextTurn(g,h,h.roam),original);}
});
