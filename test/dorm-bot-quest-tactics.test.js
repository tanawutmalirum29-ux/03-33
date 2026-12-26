import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";

// Normal host inputs, seeded randomized objectives, a genuinely active
// hunter, and an unmodified 12:33 clock. No pre-positioning, free items,
// forced quest completion, or stalled ghost.
test("a solo runner can complete real dorm quests against an active normal Warden",()=>{
  const old=Math.random;
  let seed=4;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  try{
    const g=newGame([0],{investigation:true,rescuePilot:true,questEnabled:true,
      botSlots:[0],careers:{0:"runner"},difficulty:"normal",ghostType:"warden"});
    assert.equal(g.seconds,753);
    let active=0;
    for(let t=0;!g.result&&t<15070;t++){
      step(g,{},.05);
      if(g.ghost.active)active+=.05;
    }
    assert.equal(g.result,"won");
    assert.ok(active>=377);
    assert.ok(g.elapsedPlay>=377&&g.elapsedPlay<=753);
    assert.equal(g.installed,2);
    assert.equal(g.rung,3);
    assert.ok(g.found.every(Boolean)&&g.sent.every(Boolean)&&g.water.every(Boolean));
  }finally{Math.random=old;}
});
