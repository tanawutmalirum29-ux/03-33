import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {done,objectives,dormPowerMask} from "../src/dorm-quests.js";
import {romanWallBlocked} from "../src/roman-wall-geometry.js";
import {romanBreakRemaining} from "../src/roman-wall.js";
test("a survivor finishes the only tape objective by ordinary movement even while Roman wall is immune",()=>{
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,survivors:[{role:"engineer"},{role:"magician"},{role:"roman"},{role:"kairos"}],hunters:[{role:"blackout"}],huntersLevel:"expert",survivorsLevel:"hard"},()=>.42);
 for(const p of Object.values(game.players))Object.assign(p,{bot:false,x:0,z:14,floor:1,shield:0});
 const p=game.players[2];Object.assign(p,{x:9.5,z:10.128317019464284,floor:3,bot:true});
 const w={id:1,ax:-5.800946775098415,az:8.275900283826296,bx:9.877691591339635,bz:10.52889808056566,floor:3,created:0};
 game.romanWalls=[w];game.romanClock=0;game.dorm.done=["tools","spare","extra","roll","footage","photo","bell1","bell2","bell3","safe","unlock","roofRelay"];
 game.dorm.power=dormPowerMask(game.dorm);
 Object.assign(game.ghost,{active:false,wakeRemaining:999,x:0,z:-20,floor:1});
 assert.deepEqual(objectives(game),["tape"]);
 let prev={x:p.x,z:p.z};let usedVault=false;
 for(let t=0;t<55&&!done(game,"tape");t++){
  advanceRound(game,{},1,()=>{
   if(p.vault)usedVault=true;
   else assert.equal(romanWallBlocked(game,p.x,p.z,p.floor),false,"no body passes through wall");
   assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<.20,"no teleport");
   prev={x:p.x,z:p.z};
   assert.equal(game.romanWalls.length,1,"immune wall stays");
  });
 }
 assert.ok(done(game,"tape"),"actual quest completed, not just moving toward it");
 assert.equal(game.romanWalls.length,1);
 assert.ok(romanBreakRemaining(game,w)>0);
 assert.equal(usedVault,false,"the demonstrated same-side case uses the legal detour");
});
