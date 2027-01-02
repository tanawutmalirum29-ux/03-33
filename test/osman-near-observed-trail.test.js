import test from "node:test";
import assert from "node:assert/strict";
import {osmanNearObservedTrail,osmanState,cameraControl,osmanBotGoal} from "../src/osman-world.js";
import {createBotArena} from "../src/bot-arena.js";
test("Expert Standard Osman follows observed nearby real trail before a later shutter",()=>{
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"osman"}]},()=>.5);
 const h=game.ghost,s=osmanState(game),cam=s.cameras[0];
 Object.assign(h,cameraControl(cam),{active:true,wakeRemaining:0,delay:0,skillLock:0});
 h.trail={x:h.x+4,z:h.z,floor:h.floor,slot:"0",ttl:5};
 assert(osmanNearObservedTrail(game,h));
 assert(osmanBotGoal(game,h,[])?.waitAtCamera,"first shutter approach remains unchanged");
 s.seq=1;s.clock=200;s.cooldownUntil=190;
 assert.equal(osmanBotGoal(game,h,[]),null);
 h.trail.kind="heartbeat";
 assert(osmanBotGoal(game,h,[])?.capture,"weak cue cannot indefinitely suppress capture");
 delete h.trail.kind;h.trail.ttl=.1;
 assert(osmanBotGoal(game,h,[])?.capture,"expired trail does not block capture");
});
