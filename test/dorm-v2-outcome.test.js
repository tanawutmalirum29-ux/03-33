import test from "node:test";
import assert from "node:assert/strict";
import { newGame, removePlayer, stateFor, step } from "../src/game.js";
import { finishDormEscape, target, EARLIEST_ESCAPE } from "../src/dorm-quests.js";
import { sequence } from "../src/cinema.js";
import { visualHuman, animate } from "../src/actor-motion.js";

const ready=()=> {
  const g=newGame([0,1,2],{dormV2:true,ghostSlot:2});
  g.dorm.done.push("report","frontKey","front");
  g.dorm.power=1;
  return g;
};
test("Dorm V2 early route unlock and deducted timer never grant escape",()=>{
  const g=ready(),p=g.players[0];
  Object.assign(p,target(g,"front").stand);
  g.seconds=20;g.team.time=EARLIEST_ESCAPE-.1;
  assert.equal(finishDormEscape(g,p,"front"),false);
  assert.equal(g.result,"");
  g.team.time=EARLIEST_ESCAPE;
  assert.equal(finishDormEscape(g,p,"front"),true);
  assert.ok(p.escaped&&p.eliminated);
  assert.equal(g.result,"");
  assert.deepEqual(g.dorm.escapedSlots,["0"]);
  assert.equal(stateFor(g,2).players[0].escaped,true);
  assert.equal(stateFor(g,1).dorm.supplies,undefined);
  assert.equal(stateFor(g,1).dorm.wardCaches,undefined);
  removePlayer(g,1);
  assert.equal(g.result,"won");
  assert.equal(g.dorm.exit,"front");
});
test("remaining participant may time out after a registered escape without overwriting team victory",()=>{
  const g=ready(),p=g.players[0];
  g.team.time=EARLIEST_ESCAPE;
  Object.assign(p,target(g,"front").stand);
  assert.ok(finishDormEscape(g,p,"front"));
  g.seconds=.001;step(g,{},.025);
  assert.equal(g.result,"won");
  assert.ok(sequence(g).some(q=>q.floor===1&&q.action==="escape"));
});
test("work animation cues are visual-only and map-specific",()=>{
  for(const action of ["dormCable","dormTurn","dormArrange","dormScan"]){
    const p={};animate(p,action);
    assert.equal(visualHuman(p).action,action);
    assert.ok(p.animation.duration>0);
    assert.deepEqual(Object.keys(p),["animation"]);
  }
});
