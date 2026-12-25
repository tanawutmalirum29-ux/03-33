import test from "node:test";
import assert from "node:assert/strict";
import { activate, dark, detected } from "../src/abilities.js";
import { ECHO, hearingChance, revealed, tap, wave } from "../src/echo.js";
import { lit, newGame, step } from "../src/game.js";
import { chooseAbilities, chooseRole, createRoom, syncMembers } from "../src/room.js";
import { foot, height, onStair, point, stairs, START, RUN, TURN } from "../src/stairs.js";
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
    assert.deepEqual([g.x,g.z,g.yaw,g.pitch,g.power,g.windup,g.catches], [0,3.81,1,0.13,0,0,0]);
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

test("pulse expands from the cane, crosses walls and shares only four out of nine seconds across both floors", () => {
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
  assert(revealed(game,other) && wave(p,other));
  game.ghost.floor = 2;
  assert(revealed(game,p) && revealed(game,ally) && revealed(game,other));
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

test("both roles can stop, reverse and walk continuously up and down both flights without a floor jump", () => {
  for (const s of stairs) for (const slot of [0,1]) {
    const game = newGame([0,1],{ghostSlot:1});
    const p = slot ? game.ghost : game.players[0];
    function walk(target) {
      for (let n=0; n<160 && Math.hypot(p.x-target.x,p.z-target.z) > 0.06; n++) {
        const h = height(p);
        act(game,{forward:1, yaw:Math.atan2(p.x-target.x,p.z-target.z)},slot);
        assert(Math.abs(height(p)-h)<0.06, "height must be continuous");
      }
      assert(Math.hypot(p.x-target.x,p.z-target.z)<0.06);
    }
    Object.assign(p,foot(s,3));
    if (s.id === "fire") {
      for (let i=0;i<24;i++) act(game,{forward:1,yaw:0},slot);
      assert(!onStair(p));
      game.stage = "bells";
    }
    walk(point(s,-0.91,1.9));
    assert(onStair(p) && height(p) < -0.8);
    const paused = height(p);
    wait(game,0.5);
    assert.equal(height(p),paused);
    walk(point(s,-0.91,0.65));
    for (let i=0;i<28;i++) act(game,{right:s.dir},slot);
    assert.equal(p.floor,3);
    walk(point(s,-0.91,TURN));
    walk(point(s,0.91,TURN));
    walk(foot(s,2));
    assert.equal(p.floor,2);
    assert.equal(height(p),-3.8);
    walk(point(s,0.91,TURN));
    walk(point(s,-0.91,TURN));
    walk(foot(s,3));
    assert.equal(p.floor,3);
    assert.equal(height(p),0);
  }
});

test("a bot changes levels by a staircase, and containers on different levels do not share contents", () => {
  const game = newGame([0,1]), p=game.players[0], q=game.players[1], g=game.ghost;
  Object.assign(p,{x:-4.6,z:-2});
  Object.assign(q,{x:-4.6,z:-2,floor:2});
  act(game,{ use:true });
  assert.equal(actionAt(game,q).text,"เปิดลิ้นชักบน");
  p.floor=2;
  Object.assign(g,{active:true,x:0,z:-6});
  wait(game,1);
  assert.equal(g.floor,3);
  let sawStair=false;
  for (let i=0; i<2600 && (g.floor===3 || onStair(g)); i++) {
    step(game,{},dt);
    if (onStair(g)) sawStair=true;
  }
  assert(sawStair && g.floor===2 && !onStair(g));
});

test("gaze uses the stair elevation and central wall and stops movement halfway down the steps", () => {
  for (const s of stairs) {
    const game = newGame([0,1], { ghostSlot:1, ghostType:"doll" });
    const p = game.players[0], g = game.ghost;
    Object.assign(p,point(s,-0.91,0.5),{ yaw:s.dir===1? Math.PI : 0, pitch:-0.52, light:false });
    Object.assign(g,point(s,-0.91,2.9),{ active:true });
    assert(lit(p,g));
    const before = height(g);
    act(game,{skill:true,forward:1,run:true},1);
    assert(g.frozen && !g.power && height(g) === before);
    p.pitch = 0.52;
    assert(!lit(p,g));
    Object.assign(g,point(s,0.91,0.5),{floor:2});
    p.pitch = -1.1;
    p.yaw = -s.dir*Math.PI/2;
    assert(!lit(p,g));
  }
});

test("every tread accepts normal look, strafe, stop and backpedal controls without a stair action", () => {
  for (const s of stairs) for (const floor of [2, 3]) for (const slot of [0, 1]) {
    const game = newGame([0, 1], { ghostSlot: 1 });
    game.stage = "bells";
    const p = slot ? game.ghost : game.players[0];
    for (let i = 0; i < 10; i++) {
      const start = point(s, floor === 3 ? -0.91 : 0.91, START + (i + 0.5) * RUN / 10);
      Object.assign(p, start, { floor });
      const y = height(p);
      if (!slot) assert(!actionAt(game, p));
      const yaw = s.dir > 0 ? Math.PI : 0;
      act(game, { yaw, forward: 1 }, slot);
      assert.equal(Math.sign(height(p) - y), floor === 3 ? -1 : 1);
      act(game, { yaw, forward: -1 }, slot);
      assert(Math.abs(p.z - start.z) < 1e-6);
      act(game, { yaw, right: 1 }, slot);
      assert.notEqual(p.x, start.x);
      const at = [p.x, p.z, height(p), p.floor];
      for (let n = 0; n < 40; n++) act(game, { yaw: n / 10, pitch: 0.37, use: true }, slot);
      assert.deepEqual([p.x, p.z, height(p), p.floor], at);
      assert.equal(p.yaw, 3.9 + (slot ? Math.PI : 0));
      assert.equal(p.pitch, 0.37);
      assert.equal(p.floor, floor);
    }
  }
});
