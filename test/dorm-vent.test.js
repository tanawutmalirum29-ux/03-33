import test from "node:test";
import assert from "node:assert/strict";
import { newVent, nextDuct, turnDuct, ventFlow } from "../src/dorm-vent.js";
import { boardFor, press, puzzleView } from "../src/dorm-puzzles.js";
import { newGame, stateFor } from "../src/game.js";
import { dormUse, tickWork } from "../src/dorm-play.js";
import { target } from "../src/dorm-quests.js";

test("each duct layout can be restored with visible single-turn controls, then the fan must be unlocked",()=>{
  const game={};
  const cases=new Set();
  for(let layout=0;layout<8;layout++){
    const b=boardFor(game,"roofRelay");
    Object.assign(b,newVent(n=>n===8?layout:1));
    cases.add([b.inlet,b.outlet,...b.tiles].join());
    for(let n=0;n<27&&b.type==="vent";n++){
      const v=puzzleView(game,b,71);
      assert.equal(v.buttons.length,9);
      assert.equal(v.count,v.flow.length);
      assert.ok(!("goal" in v));
      const i=nextDuct(v);
      assert.ok(i>=0);
      const tile=v.buttons[i];
      assert.equal(press(game,b,i,{kind:"turn",direction:1}),false);
      assert.equal(b.step,n+1);
      if(b.type==="vent")assert.equal(b.tiles[i],turnDuct(tile,1));
    }
    assert.equal(b.type,"pins");
    assert.equal(b.phaseIndex,1);
    assert.ok(!b.finished);
  }
  assert.equal(cases.size,8);
});

test("smoke stops at a wall or disconnected joint and cannot skip tiles or exit the wrong row",()=>{
  const flow=(tiles,outlet=8)=>ventFlow({inlet:0,outlet,tiles:[...tiles]});
  assert.deepEqual(flow("─────────"),[0,1,2]);
  assert.deepEqual(flow("─│───────"),[0]);
  assert.deepEqual(flow("│────────"),[]);
  assert.deepEqual(flow("──┐┌─┘└──"),[0,1,2,5,4,3,6,7,8]);
  assert.equal(flow("──┐┌─┘└─┘").length,8);
  assert.equal(flow("──┐┌─┘└──",2).length,8);
});

test("the host retains the rotated duct after cancellation and rejects forged, stale and out-of-range turns",()=>{
  const g=newGame([0,1,2],{dormV2:true,ghostSlot:2});
  const id="roofRelay",p=g.players[0],q=g.players[1];
  g.dorm.done.push("photo");
  for(const player of [p,q])Object.assign(player,target(g,id).stand);
  const begin=player=>dormUse(g,player,{kind:"dormWork",idTask:id});
  begin(p);
  const {session,step,buttons}=p.work;
  const turn={session,step,button:0,gesture:{kind:"turn",direction:-1}};
  for(const bad of [{button:9},{gesture:{kind:"turn",direction:2}},{gesture:{kind:"turn",direction:1,done:true}},{step:99}]){
    tickWork(g,p,{work:{...turn,...bad}},.4,0);
    assert.deepEqual(p.work.buttons,buttons);
    assert.equal(p.work.step,0);
  }
  tickWork(g,p,{work:turn},.4,0);
  const saved=p.work.buttons;
  assert.equal(saved[0],turnDuct(buttons[0],-1));
  assert.deepEqual(saved.slice(1),buttons.slice(1));
  assert.deepEqual(stateFor(g,1).players[0].work,{id});
  assert.equal(stateFor(g,2).players[0].work,undefined);
  tickWork(g,p,{work:{session,button:-1}},.025,0);
  begin(q);
  assert.notEqual(q.work.session,session);
  tickWork(g,q,{work:{...turn,step:1}},.4,1);
  assert.deepEqual(q.work.buttons,saved);
  assert.equal(q.work.step,1);
  assert.ok(!g.dorm.done.includes(id));
});
