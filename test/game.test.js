import test from "node:test";
import assert from "node:assert/strict";
import { stairs, point, foot, TURN } from "../src/stairs.js";
import { hideable, storageFor } from "../src/storage.js";
import { lit, newGame, RULES, step } from "../src/game.js";
import { clear, distance, exit, panel, radio, desk, north, south, bells, wings, patrol, waypoint, rooms } from "../src/floor.js";
import { wardCount } from "../src/inventory.js";
import { actionAt, ending, mission, noteDesk, wardDesk } from "../src/story.js";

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
  Object.assign(g.players[0], { floor: 2, x: exit.x, z: exit.z - 1 });
  act(g, { use: true });
  assert.equal(actionAt(g, g.players[0]).kind, "locked");
  assert.equal(g.result, "");
});

// Cross every doorway with ordinary movement and actions. Cover all 8 fuse
// layouts, both keys and all 6 bell orders, including the optional ending.
test("both wings can be completed with every assignment and the normal bot running", () => {
  for (let mask = 0; mask < 16; mask++) for (const first of bells) for (const second of bells) {
    if (first === second) continue;
    const g = newGame(), p = g.players[0];
    g.order = [first, second, bells.find((n) => n !== first && n !== second)];
    g.keyRoom = mask & 8 ? 307 : 309;
    g.evidenceRooms = [mask & 2 ? 202 : 204, mask & 4 ? 209 : 211];
    const read = mask % 2 === 0;
    function walk(x, z) {
      const target = {x,z}, initialHits = p.hits;
      for (let i = 0; i < 1200 && distance(p,target) > 0.07; i++) {
        // If caught, navigate back from spawn via the hallways first.
        const next = p.hits === initialHits ? target : waypoint(p,target);
        assert.ok(next);
        act(g, { ward: g.ghost.windup > 0.25, run: true, forward: Math.min(1, distance(p,next)*60/RULES.sprint), light: true, yaw: Math.atan2(p.x - next.x, p.z - next.z) });
      }
      assert.ok(distance(p, target) < 0.1, "could not reach " + x + "," + z + " after " + p.hits + " catches at " + p.x + "," + p.z);
    }
    function use(kind, pitch = 0) {
      p.pitch = pitch;
      assert.equal(actionAt(g, p)?.kind, kind);
      act(g, { use: true, pitch });
    }
    function visit(room, kind) {
      const { wing, z, side } = room;
      walk(wing, z);
      const container = ["fuse", "note", "key", "collect"].includes(kind);
      const cupboard = container && !hideable(room.number);
      walk(wing + side * (cupboard ? 4 : 4.55), z);
      if (cupboard) walk(wing + side * 4, z - 1.65);
      const pitch = container && storageFor(room.number) === "lowerDrawers" ? -1.15 : 0;
      if (container) use("toggle", pitch);
      use(kind, pitch);
      if (cupboard) walk(wing + side * 4, z);
      walk(wing, z);
    }
    for (const [i, f] of g.fuses.entries()) {
      f.x = Math.abs(f.x) * (mask & (1 << i) ? 1 : -1);
      visit(desk(301 + i * 2 + Number(f.x > 0)), "fuse");
      assert(f.taken);
      if (read) visit(noteDesk(g, i), "note");
      assert(p.items.length <= 4);
      if (i === 1) {
        walk(0, north);
        walk(panel.x, north);
        use("panel");
        assert.equal(g.installed, 2);
        assert.equal(g.stage, "search");
        walk(0, north);
      }
    }
    assert.equal(mission(g).target, "panel");
    const carried = () => p.items.map(({ type }) => type);
    assert.equal(carried().filter((type) => type === "fuse").length, 1);
    walk(0, north);
    walk(panel.x, north);
    use("panel");
    assert(!carried().includes("fuse"));
    walk(wings[1], north);
    for (const n of g.order) {
      assert.equal(mission(g).target, n);
      visit(desk(n), "bell");
    }
    visit(desk(g.keyRoom), "key");
    assert.equal(carried().at(-1), "key");
    visit(desk(312), "case");
    assert(!carried().includes("key"));
    assert.equal(carried().at(-1), "tape");
    walk(wings[1], south);
    walk(radio.x, south);
    use("radio");
    assert(!carried().includes("tape"));
    const stair = stairs[mask & 1];
    walk(stair.x, south);
    walk(stair.x, stair.landing);
    for (const at of [foot(stair,3), point(stair,-0.91,TURN), point(stair,0.91,TURN), foot(stair,2)])
      walk(at.x,at.z);
    walk(stair.x, stair.landing);
    assert.equal(p.floor, 2);
    function go(room, kind) {
      if (Math.abs(room.wing - p.x) > 7) {
        walk(p.x, south);
        walk(room.wing, south);
      }
      visit(room, kind);
    }
    go(desk(g.evidenceRooms[0]), "collect");
    if (read) go(desk(201), "note");
    go(desk(g.evidenceRooms[1]), "collect");
    if (read) go(desk(208), "note");
    assert.equal(g.stage, "fax");
    assert.deepEqual(carried().slice(-2), ["log", "film"]);
    walk(wings[1], south);
    walk(radio.x, south);
    use("fax");
    assert(!carried().some((type) => ["log", "film"].includes(type)));
    walk(0, south);
    go(desk(205), "water");
    walk(0, north);
    walk(wings[1], north);
    go(desk(212), "water");
    walk(wings[1], north);
    walk(panel.x, north);
    use("pump");
    walk(wings[1], north);
    walk(exit.x, south);
    use("escape");
    assert.equal(g.result, "won");
    assert.equal(ending(g)[0], read ? "ปลายสายที่เงียบลง" : "สายที่ไม่ได้รับ");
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
  f.x = -6.14;
  for (const p of Object.values(g.players)) Object.assign(p, { x: f.x * 0.76, z: f.z });
  act(g, { use: true });
  assert(!f.taken);
  step(g, { 0: { ...idle, use: true }, 1: { ...idle, use: true } }, 0.02);
  assert.equal(g.fuses.filter((f) => f.taken).length, 1);
  assert(g.ghost.active);
  Object.assign(g.ghost, { x: f.x * 0.76, z: f.z });
  for (let i = 0; i < RULES.wake / 0.02; i++) step(g, {}, 0.02);
  assert.equal(g.players[0].hits, 0);
  for (let i = 0; i < 35; i++) step(g, {}, 0.02);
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

test("switching wings is possible from every room and the patrol never intersects furniture", () => {
  for (const room of rooms) for (const corner of patrol) {
    const p = { x: room.wing + room.side * 4.6, z: room.z };
    for (let i = 0; i < 200 && distance(p, corner) > 0.03; i++) {
      const next = waypoint(p, corner);
      assert.ok(next);
      const k = Math.min(1, 0.35 / distance(p, next));
      p.x += (next.x - p.x) * k;
      p.z += (next.z - p.z) * k;
      assert(clear(p.x, p.z));
    }
    assert.ok(distance(p, corner) < 0.03, "no path from " + room.number);
  }
});

test("missing items block later tasks, wrong bell resets only the circuit, and teammates can install different pieces", () => {
  const g = newGame([0, 1]);
  const visit = (slot, at) => {
    const p = g.players[slot];
    const cupboard = at.number && !hideable(at.number) && ![...bells, 205, 212].includes(at.number);
    Object.assign(p, { floor: at.floor || 3, x: at.side ? at.wing + at.side * (cupboard ? 4 : 4.6) : at.x,
      z: at.side ? at.z - (cupboard ? 1.65 : 0) : at.z > 0 ? south : north });
    act(g, { use: true, pitch: storageFor(at.number) === "lowerDrawers" ? -1.15 : 0 }, slot);
  };
  for (const target of [panel, desk(g.keyRoom), desk(312), radio, exit]) {
    visit(0, target);
    assert.equal(actionAt(g, g.players[0]).kind, "locked");
  }
  for (const [i, f] of g.fuses.entries()) {
    const room = desk(301 + 2 * i + Number(f.x > 0));
    visit(i % 2, room);
    visit(i % 2, room);
  }
  visit(0, panel);
  assert.equal(g.installed, 2);
  visit(1, panel);
  visit(0, desk(g.order[0]));
  visit(1, desk(g.order[2]));
  assert.equal(g.rung, 0);
  assert.equal(g.mistakes, 1);
  assert.equal(g.stage, "bells");
  for (const n of g.order) visit(1, desk(n));
  visit(1, desk(g.keyRoom));
  visit(1, desk(g.keyRoom));
  visit(0, desk(312));
  assert.equal(g.stage, "case");
  visit(1, desk(312));
  visit(1, radio);
  visit(0, exit);
  assert.equal(g.result, "");
  assert.equal(g.stage, "evidence");
  for (const [i, n] of g.evidenceRooms.entries()) {
    const room = { ...desk(n), floor: 2 };
    visit(i, room);
    visit(i, room);
  }
  visit(0, { ...radio, floor: 2 });
  assert.equal(g.stage, "fax");
  visit(1, { ...radio, floor: 2 });
  visit(0, { ...desk(205), floor: 2 });
  visit(1, { ...desk(212), floor: 2 });
  visit(0, { ...panel, floor: 2 });
  visit(0, exit);
  assert.equal(g.result, "won");
});

test("a ward only fires on a visible, nearby ghost and interrupts capture for both roles", () => {
  for (const ghostSlot of [null, 1]) {
    const g = newGame(ghostSlot ? [0, 1] : [0], { ghostSlot }), p = g.players[0];
    Object.assign(g.ghost, { active: true, x: 0, z: -4 });
    Object.assign(p, { x: 4, z: -4 });
    act(g, { ward: true });
    assert.equal(wardCount(p), 1);
    Object.assign(p, { x: 0, z: -3.5 });
    for (let i = 0; i < 25; i++) act(g, {});
    assert(g.ghost.windup > 0);
    act(g, { ward: true });
    assert.equal(wardCount(p), 0);
    assert.equal(g.ghost.windup, 0);
    assert(g.ghost.stun > 4.9);
    for (let i = 0; i < 100; i++) act(g, {});
    assert.equal(p.hits, 0);
    const room = wardDesk(g);
    const cupboard = !hideable(room.number);
    Object.assign(p, { x: room.wing + room.side * (cupboard ? 4 : 4.6), z: room.z - (cupboard ? 1.65 : 0) });
    act(g, { use: true });
    act(g, { use: true });
    assert.equal(wardCount(p), 1);
  }
});

test("a bot only tracks what it sees or hears and forgets the last position", () => {
  const g = newGame(), p = g.players[0];
  Object.assign(g.ghost, { active: true, x: 0, z: -4 });
  Object.assign(p, { x: 3, z: -3.4 });
  act(g, {});
  assert.equal(g.ghost.trail, null);
  act(g, { run: true, right: 1 });
  assert.equal(g.ghost.trail.x, p.x);
  const heard = p.x;
  Object.assign(p, { x: 4.5, z: -16 });
  act(g, {});
  assert.equal(g.ghost.trail.x, heard);
  for (let i = 0; i < 220; i++) act(g, {});
  assert.equal(g.ghost.trail, null);
});

test("turning the flashlight on cancels a close attack and the spawn shield prevents repeat catches", () => {
  const g = newGame(), p = g.players[0];
  Object.assign(g.ghost, { active: true, z: p.z - 1 });
  for (let i = 0; i < 24; i++) act(g, {});
  assert(g.ghost.windup > 0);
  act(g, { light: true });
  assert.equal(g.ghost.windup, 0);
  for (let i = 0; i < 42; i++) act(g, {});
  assert.equal(p.hits, 1);
  assert(p.shield > 0);
  Object.assign(g.ghost, { z: p.z, delay: 0 });
  for (let i = 0; i < 50; i++) act(g, {});
  assert.equal(p.hits, 1);
});
