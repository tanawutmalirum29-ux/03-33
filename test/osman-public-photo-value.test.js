import test from "node:test";
import assert from "node:assert/strict";
import {osmanPhotoHasUsefulTarget} from "../src/osman-world.js";
test("photo value uses only real and snapshot public heart/standing status",()=>{
 const game={players:{0:{lives:1},1:{lives:1},2:{lives:2,downed:{}},3:{lives:2,escaped:true}}};
 const world={echoes:new Map([["0",{downed:false}],["1",{downed:false}],["2",{downed:false}]])};
 assert.equal(osmanPhotoHasUsefulTarget(game,null),false);
 assert.equal(osmanPhotoHasUsefulTarget(game,world),false);
 game.players[0].lives=2;
 assert.equal(osmanPhotoHasUsefulTarget(game,world),true,"public healing can make image useful again");
 world.echoes.get("0").downed=true;
 assert.equal(osmanPhotoHasUsefulTarget(game,world),false,"already downed echo need not be hit again");
});
import {createBotArena} from "../src/bot-arena.js";
import {osmanState,cameraControl,beginOsmanCapture,advanceOsmanWorld,osmanBotGoal,osmanCaptureReady,osmanReturnSkill} from "../src/osman-world.js";
test("Expert Standard Osman chooses real-world patrol when shutter has no useful victim; host and other tiers unchanged",()=>{
 for(const level of ["expert","hard"]){
  const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:level,hunters:[{role:"osman"}]},()=>.5);
  const h=game.ghost,s=osmanState(game),cam=s.cameras[0];
  Object.assign(h,cameraControl(cam),{active:true,wakeRemaining:0,delay:0,skillLock:0});
  for(const p of Object.values(game.players))p.lives=1;
  advanceOsmanWorld(game,10);
  assert(osmanCaptureReady(game,h,cam.id),"manual holder still has the same legal skill");
  if(level==="hard"){assert(osmanBotGoal(game,h,[])?.capture);continue;}
  assert.equal(osmanBotGoal(game,h,[]),null);
  assert(beginOsmanCapture(game,h,cam.id),"actual host accepts a manual capture");
  advanceOsmanWorld(game,1.5);
  assert(s.world);h.worldId=s.world.id;
  assert(osmanBotGoal(game,h,[])?.portal,"use existing Flip Back action");
  assert(osmanReturnSkill(game,h,{valid:()=>true}));assert.equal(h.worldId,0);
  assert.equal(osmanBotGoal(game,h,[]),null,"do not re-enter an empty-value photo");
 }
});
