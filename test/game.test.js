import test from "node:test";
import assert from "node:assert/strict";
import { clear, distance, exit, interaction, lit, newGame, RULES, step } from "../src/game.js";

const idle = { forward: 0, right: 0, run: false, light: false, yaw: 0, pitch: 0 };
function act(game, changes, slot = 0) {
  step(game, { [slot]: { ...idle, ...changes } }, 1 / 60);
}

test("a fresh round is locked, has one fuse in each pair of rooms and no active ghost", () => {
  const g = newGame();
  assert.deepEqual(
    g.fuses.map((f) => f.z),
    [-2, -9, -16],
  );
  assert.equal(g.ghost.active, false);
  Object.assign(g.players[0], { z: 1.55 });
  act(g, { use: true });
  assert.equal(interaction(g, g.players[0]), "locked");
  assert.equal(g.result, "");
});

test("walk through the actual doors and win for every possible fuse layout", () => {
  for (let mask = 0; mask < 8; mask++) {
    const g = newGame(),
      p = g.players[0];
    function walk(x, z) {
      for (let i = 0; i < 400 && distance(p, { x, z }) > 0.07; i++) {
        act(g, { run: true, forward: 1, light: true, yaw: Math.atan2(p.x - x, p.z - z) });
      }
      assert.ok(distance(p, { x, z }) < 0.1, "could not reach " + x + "," + z);
    }
    for (const [i, f] of g.fuses.entries()) {
      f.x = Math.abs(f.x) * (mask & (1 << i) ? 1 : -1);
      walk(0, f.z);
      walk(Math.sign(f.x) * 4.55, f.z);
      act(g, { use: true });
      assert(f.taken);
      walk(0, f.z);
    }
    walk(0, exit.z - 0.8);
    act(g, { use: true });
    assert.equal(g.result, "won");
  }
});

test("walls and furniture block movement but doorways are open", () => {
  assert(!clear(1.9, -4));
  assert(!clear(-6.14, -9));
  assert(clear(1.9, -2));
  assert(clear(-1.9, -9));
});
test("a teammate can stop the ghost, even when another player is closer", () => {
  const g = newGame([0, 2]);
  Object.assign(g.ghost, { active: true, z: -4 });
  Object.assign(g.players[0], { z: -3, light: false });
  Object.assign(g.players[2], { x: 0, light: true });
  step(g, {}, 0.02);
  assert(g.ghost.frozen);
  assert.equal(g.ghost.z, -4);
  g.players[2].light = false;
  step(g, {}, 0.02);
  assert(!g.ghost.frozen);
  assert(g.ghost.z > -4);
  assert(!lit({ x: 0, z: -4, yaw: -Math.PI / 2, pitch: 0, light: true }, { x: 4, z: -4 }));
});
test("one pickup per fuse, progress survives getting caught", () => {
  const g = newGame([0, 1]),
    f = g.fuses[0];
  for (const p of Object.values(g.players)) Object.assign(p, { x: f.x * 0.76, z: f.z });
  step(g, { 0: { ...idle, use: true }, 1: { ...idle, use: true } }, 0.02);
  assert.equal(g.fuses.filter((f) => f.taken).length, 1);
  assert(g.ghost.active);
  Object.assign(g.ghost, { x: f.x * 0.76, z: f.z });
  step(g, {}, 0.02);
  assert.equal(g.players[0].hits, 1);
  assert.equal(g.players[0].x, 0);
  assert(g.seconds < RULES.seconds - RULES.penalty);
  assert(f.taken);
});
test("time runs out and the game remains over until a restart", () => {
  const g = newGame();
  g.seconds = 0.01;
  act(g, {});
  assert.equal(g.result, "lost");
  assert.equal(g.seconds, 0);
  const p = structuredClone(g.players[0]);
  act(g, { forward: 1 });
  assert.deepEqual(g.players[0], p);
});
