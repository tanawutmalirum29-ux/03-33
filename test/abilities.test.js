import test from "node:test";
import assert from "node:assert/strict";
import { activate, dark, detected } from "../src/abilities.js";
import { ECHO, hearingChance, revealed, tap, wave } from "../src/echo.js";
import { lit, newGame, step } from "../src/game.js";
import { chooseAbilities, chooseRole, createRoom, syncMembers } from "../src/room.js";
import { stairAction, stairs } from "../src/stairs.js";
import { actionAt } from "../src/story.js";

const dt = 0.025;
const idle = { forward: 0, right: 0, yaw: 0, pitch: 0, light: false };
const act = (game, changes = {}, slot = 0) => step(game, { [slot]: { ...idle, ...changes } }, dt);
function wait(game, seconds) {
  for (let i = 0; i < Math.round(seconds / dt); i++) step(game, {}, dt);
}

test("players pick their own career and only the current ghost or bot owner picks its skill", () => {
  const room = createRoom();
  syncMembers(room,[1,2]);
  chooseAbilities(room,0,"guard","blackout");
  chooseAbilities(room,1,"blind","doll");
  assert.equal(room.ghostType,"blackout");
  assert.equal(room.careers[1],"blind");
  chooseRole(room,2,"ghost");
  chooseAbilities(room,2,"medic","doll");
  chooseAbilities(room,0,"fake","warden");
  const game = newGame(room.slots,room);
  assert.equal(game.players[0].job,"guard");
  assert.equal(game.players[1].job,"blind");
  assert.equal(game.ghost.type,"doll");
  syncMembers(room,[2]);
  syncMembers(room,[1,2]);
  assert.equal(room.careers[1],"runner");
});

test("the host rejects even a human doll's movement, turning, stairs, attacks and skill while watched in darkness", () => {
  for (const ghostSlot of [1,0,null]) {
    const game = newGame([0,1],{ghostSlot,ghostType:"doll"});
    const p = game.players[ghostSlot === 0 ? 1 : 0], g = game.ghost;
    if (ghostSlot == null) game.players[1].light = false;
    Object.assign(p,{ x: 0, z: 3.05, yaw: Math.PI, light: false });
    Object.assign(g,{ x: 0, z: 3.81, yaw: 1, pitch: 0.13, active: true });
    assert(lit(p,g));
    for (let i=0; i<80; i++) act(game,{ forward: 1, run: true, yaw: 2, pitch: 0.7, use: true, skill: true },ghostSlot);
    assert(g.frozen);
    assert.deepEqual([g.x,g.z,g.yaw,g.pitch,g.power,g.stairWait,g.trip,g.windup,g.catches], [0,3.81,1,0.13,0,0,null,0,0]);
    p.yaw = 0;
    act(game,{ forward: 1, skill: true },ghostSlot);
    assert(!g.frozen);
    assert.notEqual(g.z,3.81);
    if (ghostSlot != null) assert(g.power > 0);
    p.yaw = Math.PI;
    step(game,{},dt);
    assert(g.frozen && !g.power);
    p.hidden = 301;
    assert(!lit(p,g));
    Object.assign(p,{ hidden:0, floor:2 });
    assert(!lit(p,g));
    Object.assign(p,{ floor:3, x:4, z:-4, yaw:Math.PI/2 });
    Object.assign(g,{ x:0, z:-4 });
    assert(!lit(p,g));
  }
});

test("pulse expands from the cane, crosses walls and shares only four out of nine seconds on this floor", () => {
  const game = newGame([0,1,2],{careers:{0:"blind"}});
  const [p, ally, other] = Object.values(game.players);
  other.floor = 2;
  Object.assign(game.ghost,{x:-4,z:-9});
  act(game,{skill:true});
  assert.equal(p.power,ECHO.duration);
  assert(!revealed(game,p));
  const point = { ...p.echo };
  p.x += 1;
  wait(game,1.5);
  assert(revealed(game,p) && revealed(game,ally));
  assert(!revealed(game,other) && !wave(p,other));
  act(game,{skill:true});
  assert.deepEqual(p.echo,point);
  wait(game,2.6);
  assert(revealed(game,p) && !revealed(game,ally));
  wait(game,5);
  assert(!revealed(game,p));
  assert(p.recharge > 0);
});

test("cane hearing falls off with distance and cover, reveals only the impact and respects floors", () => {
  const game = newGame([0],{careers:{0:"blind"}});
  const g = game.ghost,p = game.players[0];
  Object.assign(g,{x:0,z:-4,active:true});
  Object.assign(p,{x:0,z:-3});
  const near = hearingChance(g,p);
  assert(near > hearingChance(g,{...p,z:1}));
  assert(hearingChance(g,{...p,x:4,z:-4}) < hearingChance(g,{...p,z:0}));
  assert.equal(hearingChance(g,{...p,floor:2}),0);
  assert.equal(hearingChance(g,{...p,z:20}),0);
  tap(game,p,()=>0.99);
  assert(!g.trail && !g.heard);
  tap(game,p,()=>0.01);
  p.x = 1;
  assert.equal(g.trail.x,0);
  assert.equal(g.heard.x,0);
  g.slot = 1;
  g.trail = null;
  tap(game,p,()=>0.01);
  assert(g.heard && !g.trail);
  wait(game,4.1);
  assert(!g.heard);
});

test("personal powers have independent cooldowns, protection and scanning stay on their floor", () => {
  const game = newGame([0,1,2,3],{careers:{0:"medic",1:"runner",2:"guard"},ghostSlot:3,ghostType:"blackout"});
  const g = game.ghost,[p,runner,guard] = Object.values(game.players);
  Object.assign(g,{active:true,z:-3});
  guard.floor = 2;
  act(game,{skill:true});
  assert(p.shield && runner.shield && !guard.shield);
  act(game,{skill:true,run:true,forward:1},1);
  assert(!runner.running && runner.power && runner.z < 1.42-4.7*dt);
  activate(game,guard);
  assert(!detected(game,guard) && !guard.recharge);
  guard.floor = 3;
  activate(game,guard);
  assert(detected(game,p));
  activate(game,g);
  assert(dark(g,p));
  p.light = true;
  assert(!lit(p,g));
  wait(game,3.1);
  assert(!dark(g,p) && lit(p,g));
});

test("two stairwells work both directions for survivors and human ghosts without cross-floor contact", () => {
  for (const stair of stairs) for (const slot of [0,1]) {
    const game = newGame([0,1],{ghostSlot:1});
    const p = game.players[0],g = game.ghost,actor = slot ? g : p;
    Object.assign(actor,{x:stair.x,z:stair.landing});
    if (stair.id === "fire") {
      assert.equal(stairAction(game,actor).kind,"locked");
      game.stage = "bells";
    }
    act(game,{use:true},slot);
    assert.equal(actor.trip.id,stair.id);
    assert(!lit(p,g));
    wait(game,stair.seconds+0.1);
    assert.equal(actor.floor,2);
    assert.equal(stairAction(game,actor).kind,"locked");
    Object.assign(g,{active:true,x:p.x,z:p.z});
    wait(game,4.1);
    assert(!g.frozen && !g.catches);
    Object.assign(actor,{x:stair.x,z:stair.landing});
    act(game,{use:true},slot);
    wait(game,stair.seconds+0.1);
    assert.equal(actor.floor,3);
  }
});

test("a bot changes levels by a staircase, and containers on different levels do not share contents", () => {
  const game = newGame([0,1]), p=game.players[0], q=game.players[1], g=game.ghost;
  Object.assign(p,{x:-4.6,z:-2});
  Object.assign(q,{x:-4.6,z:-2,floor:2});
  act(game,{ use:true });
  assert.equal(actionAt(game,q).text,"เปิดลิ้นชัก");
  p.floor=2;
  Object.assign(g,{active:true,x:0,z:-6});
  wait(game,1);
  assert.equal(g.floor,3);
  let sawStair=false;
  for (let i=0; i<500 && g.floor===3; i++) {
    step(game,{},dt);
    if (g.trip) sawStair=true;
  }
  assert(sawStair && g.floor===2);
});
