import test from "node:test";
import assert from "node:assert/strict";
import { canStart, chooseRole, createRoom, syncMembers, addGhostBot, requestSeat, replySeatRequest, seatToken, seatIndex, waitingSlots } from "../src/room.js";
import { newGame, removePlayer, RULES, step } from "../src/game.js";

const forward = { forward: 1, right: 0, yaw: Math.PI, pitch: 0, light: false };
const tick = 0.02;

test("the host resolves competing role requests and only the ghost can give up the role", () => {
  const room = createRoom("hard");
  assert.equal(canStart(room), false);
  assert.equal(room.ghostSlot, null);
  syncMembers(room, [3, 1]);
  assert.deepEqual(room.slots, [0, 1, 3]);
  assert(!canStart(room));assert(addGhostBot(room));
  assert.equal(canStart(room), true);
  chooseRole(room, 2, "ghost");
  chooseRole(room, 0, "other");
  assert.equal(room.ghostSlot, null);
  chooseRole(room, 3, "ghost");
  chooseRole(room, 1, "ghost");
  chooseRole(room, 0, "human");
  assert.equal(room.ghostSlot, 3);
  chooseRole(room, 3, "human");
  assert.equal(room.ghostSlot, null);
  chooseRole(room, 0, "ghost");
  chooseRole(room, 1, "ghost");
  assert.equal(room.ghostSlot, 0);
  assert.equal(room.difficulty, "hard");
});

test("leaving frees the ghost role before a new player takes the same seat", () => {
  const room = createRoom();
  syncMembers(room, [1, 2]);
  chooseRole(room, 1, "ghost");
  syncMembers(room, [2]);
  syncMembers(room, [2, 1]);
  assert.equal(room.ghostSlot, null);
  const game = newGame(room.slots, room);
  assert.deepEqual(Object.keys(game.players), ["0", "1", "2"]);
  assert.equal(game.ghost.slot, null);
});

test("host and guest ghosts wait before hunting and never use a fuse, shine a light or unlock the exit", () => {
  for (const ghostSlot of [0, 1]) {
    const game = newGame([0, 1], { ghostSlot });
    const g = game.ghost;
    assert.equal(g.slot, ghostSlot);
    assert.equal(game.players[ghostSlot], undefined);
    const start = g.z;
    const inputs = { [ghostSlot]: { ...forward, light: true, use: true } };
    step(game, inputs, tick);
    assert.equal(g.z,start);
    assert.equal(g.light, undefined);
    const f = game.fuses[0];
    Object.assign(g, { x: -4.6, z: -2,floor:3 });
    step(game, inputs, tick);
    assert(!f.taken);
    assert(!g.active);
    Object.assign(g, { x: 0, z: 1.4 });
    game.fuses.forEach((f) => (f.taken = true));
    step(game, inputs, tick);
    assert.equal(game.result, "");
    assert.equal(g.catches, 0);
  }
});

test("player ghost releases after five seconds independently of pickup, then can catch players once their beam goes out", () => {
  const game = newGame([0, 3], { ghostSlot: 0 });
  const p = game.players[3], g = game.ghost, f = game.fuses[0];
  f.room=301;game.keyRoom=309;game.noteRooms=[302,304,306];game.wardRoom=307;game.evidenceRooms=[202,211];
  Object.assign(p,{x:-4.6,z:-2});
  Object.assign(g, { x: p.x, z: p.z - 0.4,floor:3 });
  const inputs = { 0: { ...forward, forward: 0 }, 3: { ...forward, forward: 0, light: true, yaw: 0, use: true } };
  step(game, inputs, tick);
  assert(!g.active && !f.taken);
  inputs[3].use = true;
  step(game, inputs, tick);
  assert(!g.active && !g.delay && f.taken);
  for (let i = 0; i < (RULES.wake+RULES.flashlightCharge+.05) / tick; i++) step(game, inputs, tick);
  assert(g.frozen);
  assert.equal(g.z, p.z - 0.4);
  assert.equal(p.hits, 0);
  assert(inputs[3].light);
  inputs[3].light=false;
  inputs[0].forward = 0;
  inputs[0].attack=true;
  step(game, inputs, tick);
  assert(g.windup > 0 && !g.catches);
  for (let i = 0; i < RULES.windup / tick; i++) step(game, inputs, tick);
  assert.equal(g.catches, 1);
  assert.equal(p.hits, 1);
  assert.equal(p.lives,1);
  assert(p.shield>0);
  assert.equal(p.x,-4.6);assert.equal(p.z,-2);assert(!p.downed);assert(p.injuryTime>0);
  assert(game.seconds < RULES.seconds);
  step(game, inputs, tick);
  assert.equal(g.z, -2.4);
});

test("a player ghost cannot walk through a wall and never moves under AI control", () => {
  const game = newGame([0, 2], { ghostSlot: 2 });
  const g = game.ghost;
  Object.assign(g, { active: true, x: 1.56, z: -4 });
  game.players[0].light = false;
  step(game, {}, tick);
  assert.equal(g.x, 1.56);
  assert.equal(g.z, -4);
  step(game, { 2: { ...forward, yaw: -Math.PI / 2 } }, tick);
  assert.equal(g.x, 1.56);
});

test("all four bot difficulties retain the configured pursuit speed", () => {
  function speed(difficulty) {
    const game = newGame([0], { difficulty });
    game.ghost.active = game.fuses[0].taken = true;
    const {x,z}=game.ghost;
    step(game, {}, tick);
    return Math.hypot(game.ghost.x-x,game.ghost.z-z)/tick;
  }
  for(const level of ["easy","normal","hard","expert"]){
    const actual=speed(level);
    assert(Math.abs(actual-RULES.ghostSpeed)<1e-9,level+" uses ordinary hunter walking speed");
    assert(actual>RULES.walk);
  }
});

test("a disconnected ghost is replaced by a bot, and losing the last human ends the round", () => {
  const game = newGame([0, 1], { ghostSlot: 1, difficulty: "hard" });
  game.ghost.active = game.fuses[0].taken = true;
  const start = game.ghost.z, startX=game.ghost.x;
  step(game, {}, tick);
  assert.equal(game.ghost.z, start);
  removePlayer(game, 1);
  step(game, {}, tick);
  assert.equal(game.ghost.slot, null);
  assert.equal(game.ghost.difficulty, "hard");
  assert(Math.abs(Math.hypot(game.ghost.x-startX,game.ghost.z-start)-RULES.ghostSpeed*tick)<1e-9);

  const alone = newGame([0, 1], { ghostSlot: 0 });
  removePlayer(alone, 1);
  step(alone, {}, tick);
  assert.equal(alone.result, "abandoned");
});

test("the fifth player chooses the ghost seat and cannot give it up to a full room without consent", () => {
  const room = createRoom();
  syncMembers(room, [1, 2, 3]);
  assert.equal(room.ghostSlot, null);
  assert(!canStart(room));assert(addGhostBot(room));assert(canStart(room));
  syncMembers(room, [1, 2, 3, 4]);
  assert.deepEqual(waitingSlots(room),[4]);
  assert(!canStart(room));
  assert(chooseRole(room,4,"ghost"));
  assert.equal(room.ghostSlot,4);
  assert(canStart(room));
  assert(!chooseRole(room,4,"human"));
  assert(!chooseRole(room,0,"ghost"));
  let offer=requestSeat(room,4,seatIndex(room,0),0,4);
  assert(offer.ok);assert(!canStart(room));assert.equal(room.ghostSlot,4);
  assert(replySeatRequest(room,0,offer.request.id,"accept").ok);
  assert.equal(room.ghostSlot,0);assert(canStart(room));
  assert(!chooseRole(room,3,"ghost"));assert(!chooseRole(room,0,"human"));
  syncMembers(room,[2,3,4]); // 1 leaves; host is still connected
  assert(chooseRole(room,0,"human"));
  assert.equal(room.ghostSlot,null);assert(!canStart(room));
  syncMembers(room,[2,3,4,1]);
  assert.deepEqual(waitingSlots(room),[1]);
  assert(chooseRole(room,1,"ghost"));assert(canStart(room));
});

test("a full room has four distinct playable humans for every possible ghost slot", () => {
  for (const ghostSlot of [0, 1, 2, 3, 4]) {
    const room = createRoom();
    syncMembers(room, [1, 2, 3]);
    if (ghostSlot !== 4) chooseRole(room, ghostSlot, "ghost");
    syncMembers(room, [1, 2, 3, 4]);
    if(ghostSlot===4)assert(chooseRole(room,4,"ghost"));
    assert(canStart(room));
    const game = newGame(room.slots, room);
    assert.equal(game.ghost.slot, ghostSlot);
    const humans = Object.values(game.players);
    assert.equal(humans.length, 4);
    assert.equal(new Set(humans.map((p) => [p.x, p.z].join(","))).size, 4);
    const start = humans.map((p) => p.z);
    step(game, Object.fromEntries(room.slots.map((slot) => [slot, { ...forward }])), tick);
    assert(humans.every((p, i) => Number.isFinite(p.x) && p.z > start[i]));
    assert(game.ghost.z > -18.5);
  }
});
