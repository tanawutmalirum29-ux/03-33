import {emitNoise} from "../src/hearing.js";
import { wardCount } from "../src/inventory.js";
import test from "node:test";
import assert from "node:assert/strict";
import { newGame, removePlayer, stateFor, step } from "../src/game.js";
import { allRooms, clear, desk, distance } from "../src/floor.js";
import { HIDE, SEARCH_SECONDS } from "../src/hunt.js";
import { closetThreat, hideable, opened, occupied } from "../src/storage.js";
import { actionAt } from "../src/story.js";

const tick = 0.025;
const idle = { yaw: 0, pitch: 0, forward: 0, right: 0, light: false };
const use = (game, slot = 0) => step(game, { [slot]: { ...idle, use: true } }, tick);
function stand(p, number) {
  const { wing, side, z } = desk(number);
  Object.assign(p, { x: wing + side * 4, z: z - 1.31 });
  assert.ok(clear(p.x, p.z));
}
function wait(game, seconds) {
  for (let i = 0; i < Math.round(seconds / tick); i++) step(game, {}, tick);
}

test("a drawer and a storage cupboard conceal loot until opened and keep their shared state", () => {
  const game = newGame([0, 1]);
  game.fuses[0].room = 301;game.keyRoom=309;game.noteRooms=[302,304,306];game.wardRoom=307;game.evidenceRooms=[202,211];
  for (const p of Object.values(game.players)) Object.assign(p, { x: -4.6, z: -2 });
  use(game);
  assert(opened(game, "drawers", 301));
  assert(!game.ghost.active);
  assert.equal(actionAt(game, game.players[1]).kind, "fuse");
  use(game, 1);
  assert(game.fuses[0].taken);
  use(game);
  assert(!opened(game, "drawers", 301));
  const p = game.players[0];
  stand(p, 302);
  assert.equal(actionAt(game, p).type, "cupboards");
  use(game);
  assert(opened(game, "cupboards", 302));
  assert(!game.notes[0]);
  assert.equal(actionAt(game, p).kind, "note");
  use(game);
  assert(game.notes[0]);
  assert(!p.hidden);
  use(game);
  assert(!opened(game, "cupboards", 302));
});

test("one occupant at a time, no flashlight or movement while hidden, departure releases the wardrobe", () => {
  const game = newGame([0, 1]);
  const p = game.players[0];
  for (const player of Object.values(game.players)) stand(player, 301);
  use(game);
  assert.equal(p.hidden, 301);
  assert(occupied(game, 301));
  use(game, 1);
  assert(!game.players[1].hidden);
  const { x, z } = p;
  step(game, { 0: { ...idle, forward: 1, light: true, ward: true } }, tick);
  assert.deepEqual([p.x, p.z, p.light, wardCount(p)], [x, z, false, 1]);
  removePlayer(game, 0);
  use(game, 1);
  assert.equal(game.players[1].hidden, 301);
});

test("leave and immediately reenter the same or a different wardrobe, on either floor", () => {
  for (const floor of [2,3]) {
    const game = newGame(), p = game.players[0];
    p.floor = floor;
    const rooms = allRooms.filter(r => Math.floor(r.number / 100) === floor && hideable(r.number));
    for (const room of rooms) {
      stand(p, room.number);
      assert.equal(actionAt(game,p).kind,"hide");
      use(game);
      assert.equal(p.hidden, room.number);
      use(game);
      assert(!p.hidden);
      assert.equal(actionAt(game,p).kind,"hide");
      use(game);
      assert.equal(p.hidden, room.number);
      assert.equal(p.hideTime,0);
      use(game);
      assert(!p.hidden);
      // A legacy snapshot with a former cooldown field must not block entry.
      p.cooldown = 12;
    }
    assert(!game.ghost.active);
    assert.equal(game.ghost.trail,null);
  }
  assert(!("cooldown" in newGame().players[0]));
});

test("forced ejection retains the scare and permits immediate return to an available closet", () => {
  const game = newGame(), p = game.players[0];
  stand(p,301);
  use(game);
  wait(game,p.quiet + HIDE.grace);
  assert(!p.hidden);
  assert.equal(p.ejections,1);
  assert.equal(closetThreat(p),0);
  assert.equal(actionAt(game,p).kind,"hide");
  use(game);
  assert.equal(p.hidden,301);
  assert.equal(p.hideTime,0);
});

test("a ghost in reach can block entry, but a wall hides the wardrobe and keeps the clue in the hall", () => {
  const game = newGame(), p = game.players[0], g = game.ghost;
  stand(p, 301);
  Object.assign(g, { active: true, floor:3, x: -4, z: -2 });
  assert.equal(actionAt(game, p).kind, "locked");
  use(game);
  assert.equal(p.hidden, 0);

  Object.assign(g, { x: 0, z: -5.5, trail: null });
  const unseen = structuredClone(game);
  use(unseen);
  assert.equal(unseen.players[0].hidden, 301);
  assert.equal(unseen.ghost.search, null);

  g.trail = { x: 0, z: -2, slot: "0", ttl: 2 };
  use(game);
  assert.equal(p.hidden, 301);
  assert.deepEqual(g.search.clue, { x: 0, z: -2 });
  assert(!g.trail);
});

test("the closet spirit scares and ejects only its occupant, with no change to the main patrol", () => {
  // Clone before the patrol warmup so both actors compute their own route
  // cache over the identical history. Cloning halfway through a route
  // gives only one actor a WeakMap waypoint cache and can change its
  // legal path independently of the wardrobe spirit. Include reproduced
  // formerly flaky seeds, without weakening the full ghost equality.
  for(const seed of [1, 166, 178, 940]){
    const game = newGame();
    const p = game.players[0];
    stand(p, 301);
    game.ghost.active = true;
    game.ghost.roamSeed=(Math.imul(seed,2654435761)>>>0);
    use(game);
    assert.equal(game.ghost.search, null);
    const control = structuredClone(game);
    wait(game, p.quiet - 0.5);
    wait(control, p.quiet - 0.5);
    assert.deepEqual(game.ghost, control.ghost,"identical patrol warmup");
    assert.equal(closetThreat(p), 0);
    p.shield=HIDE.grace+2;
    control.players[0].shield=p.shield;
    control.players[0].hideTime = 0;
    wait(game, 1);
    assert(closetThreat(p) > 0);
    wait(game, HIDE.grace - 0.5);
    wait(control, HIDE.grace + 0.5);
    assert.deepEqual(game.ghost, control.ghost);
    assert.equal(p.ejections, 1);
    assert.equal(p.hits, 0);
    assert(!p.hidden);
    assert(!("cooldown" in p));
    assert.equal(closetThreat(p), 0);
  }
});

test("a searching bot checks the last clue, looks around, walks away and leaves an exit window in all twelve wardrobes", () => {
  for (const room of allRooms.filter((r) => hideable(r.number))) {
    const budgets = [];
    for (const difficulty of ["easy", "normal", "hard"]) {
      const game = newGame([0], { difficulty }), p = game.players[0], g = game.ghost;
      // Fixture starts inside room 210, which is reachable only after the
      // CCTV shutter unlocks. Keep all twelve search/escape assertions; the
      // hearing regression separately verifies the closed shutter boundary.
      if(room.number===210)game.installed=2;
      p.floor = g.floor = Math.floor(room.number / 100);
      stand(p, room.number);
      const clue = { x: p.x, z: p.z };
      Object.assign(g, { x: room.wing, z: room.z, active: true });
      assert(emitNoise(game,p,"run",{slot:"0"})); // actually heard before entering closet
      use(game);
      assert.equal(p.hidden, room.number);
      assert.deepEqual(g.search?.clue, clue);
      assert.equal(g.search.phase, "approach");
      budgets.push(p.quiet);
      let searching = 0, left = false;
      while (p.hideTime < p.quiet - HIDE.escape + 0.25) {
        step(game, {}, tick);
        assert(clear(g.x, g.z));
        if (g.search?.phase === "search") {
          assert(distance(g, clue) < 0.1);
          searching += tick;
        }
        if (g.search?.phase === "leave") left = true;
      }
      assert.ok(left && searching >= SEARCH_SECONDS - 0.05);
      assert.equal(g.search, null);
      assert(distance(p, g) > 4 && !p.hits);
      use(game);
      assert(!p.hidden && p.ejections === 0);
    }
    assert(budgets[0] > budgets[1] && budgets[1] > budgets[2]);
  }
});

test("a player ghost controls its own search and cannot catch an occupant or receive a closet signal", () => {
  const game = newGame([0, 1], { ghostSlot: 1 }), p = game.players[0], g = game.ghost;
  stand(p, 305);
  Object.assign(g, { active: true, floor:3, x: 0, z: -16 });
  use(game);
  assert(p.hidden);
  Object.assign(g, { x: p.x, z: p.z });
  wait(game, p.quiet + 2);
  assert(closetThreat(p) > 0);
  assert.deepEqual(stateFor(game, 1).players[0], { hidden: true });
  assert.equal(stateFor(game, 0).players[0].hidden, 305);
  assert(!g.trail && !g.search && !g.catches && !g.windup);
  use(game);
  assert(!p.hidden && !p.ejections);
  assert.equal(stateFor(game, 1).players[0].x, p.x);
});
