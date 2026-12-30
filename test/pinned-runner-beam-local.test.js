import assert from "node:assert/strict";
import test from "node:test";
import {createBotArena} from "../src/bot-arena.js";
import {pinnedRunnerBeamImpossible} from "../src/dorm-ai.js";
import {wardCount} from "../src/inventory.js";
function setup(level="expert",role="runner",count=1){
 const game=createBotArena({map:"dorm",mapScope:"compact",survivorCount:count,hunterCount:1,survivorsLevel:level,survivors:[{role}],hunters:[{role:"warden"}]});
 const p=game.players[0],h=game.ghost;Object.assign(p,{x:-16.5,z:8.11,floor:1,lives:1,beamCharge:.075});
 Object.assign(h,{x:-12.11,z:6.5,floor:1,attack:null,stun:0,frozen:false});
 // Empty the runner's ordinary wards to represent the observed case.
 p.items=p.items.filter(item=>item.type!=="ward");
 return {game,p,h};
}
test("pinned solo runner estimates impossible stationary focus, without changing charge",()=>{
 const {game,p,h}=setup();
 assert.equal(wardCount(p),0);
 assert.equal(pinnedRunnerBeamImpossible(game,p,h,false),true);
 assert.equal(pinnedRunnerBeamImpossible(game,p,h,true),false);
 assert.equal(p.beamCharge,.075);
 p.beamCharge=1.9;assert.equal(pinnedRunnerBeamImpossible(game,p,h,false),false);
 p.beamCharge=.075;h.attack={phase:"recovery"};assert.equal(pinnedRunnerBeamImpossible(game,p,h,false),false);
 h.attack=null;p.lives=2;assert.equal(pinnedRunnerBeamImpossible(game,p,h,false),false);
});
test("preserve ordinary policies in other tiers, roles and teams",()=>{
 for(const [level,role,count] of [["hard","runner",1],["expert","guard",1],["expert","runner",2]]){
  const {game,p,h}=setup(level,role,count);
  assert.equal(pinnedRunnerBeamImpossible(game,p,h,false),false);
 }
});
