import { clear, distance, sight } from "./floor.js";
import { BASE_SPEED, pursue } from "./hunt.js";
import { updateHiding } from "./storage.js";
import { fuseCount, interact, story } from "./story.js";

// Seconds and metres. A fully alerted bot is still slower than a walking survivor.
export const RULES = {
  seconds: 513, penalty: 18,
  walk: 2.9, sprint: 4.7,
  ghostSpeed: BASE_SPEED, ghostSprint: 3.65,
  flashlightReach: 14, wardReach: 6, wardTime: 5,
  wake: 4, respawn: 5, shield: 8, windup: 0.65,
};
function spawn(slot) {
  return { x: [0, -0.82, 0.82, -0.42, 0.42][slot], z: slot >= 3 ? 2.25 : 1.42 };
}

export function newGame(slots = [0], { ghostSlot = null, difficulty = "normal" } = {}) {
  const players = {};
  for (const slot of slots) {
    if (slot !== ghostSlot)
      players[slot] = {
        ...spawn(slot), yaw: 0, pitch: 0, light: true, hits: 0, shield: 0, wards: 1,
        hidden: 0, hideTime: 0, quiet: 0, cooldown: 0, ejections: 0,
      };
  }
  return {
    players, seconds: RULES.seconds, result: "", drawers: 0, cupboards: 0, ...story(),
    ghost: {
      slot: ghostSlot, difficulty, catches: 0, x: 0, z: -18.5, yaw: 0,
      frozen: false, active: false, delay: 0, stun: 0,
      victim: null, windup: 0, patrol: 0, trail: null, search: null,
    },
  };
}

export function removePlayer(game, slot) {
  if (game.ghost.slot === slot) {
    game.ghost.slot = null;
    return;
  }
  delete game.players[slot];
  if (!game.result && !Object.keys(game.players).length) game.result = "abandoned";
}

// A remote ghost needs the team size, but not the wardrobe or its timer.
export function stateFor(game, slot) {
  if (game.ghost.slot !== slot) return game;
  const players = {};
  for (const [id, player] of Object.entries(game.players))
    players[id] = player.hidden ? { hidden: true } : player;
  return { ...game, players };
}

function move(player, input, dt, sprint = RULES.sprint) {
  const { yaw, forward, right, run } = input;
  const amount = ((run ? sprint : RULES.walk) * dt) / Math.max(1, Math.hypot(forward, right));
  const x = player.x + (Math.cos(yaw) * right - Math.sin(yaw) * forward) * amount;
  const z = player.z - (Math.cos(yaw) * forward + Math.sin(yaw) * right) * amount;
  if (clear(x, player.z)) player.x = x;
  if (clear(player.x, z)) player.z = z;
}

export function lit(p, ghost) {
  if (p.hidden || !p.light) return false;
  const d = distance(p, ghost);
  if (d > RULES.flashlightReach) return false;
  const aim = ((p.x - ghost.x) * Math.sin(p.yaw) + (p.z - ghost.z) * Math.cos(p.yaw)) * Math.cos(p.pitch);
  return aim > d * 0.928 && sight(p, ghost);
}

export function canWard(p, g) {
  return !p.hidden && p.wards > 0 && g.active && !g.delay && !g.stun && distance(p, g) <= RULES.wardReach && sight(p, g);
}

function haunt(game, inputs, dt) {
  const g = game.ghost;
  const controlled = g.slot !== null;
  const input = controlled && inputs[g.slot];
  // The model faces +Z, the first-person camera looks along -Z.
  if (input) g.yaw = input.yaw + Math.PI;
  if (!g.active) {
    if (input) move(g, input, dt, RULES.ghostSprint);
    return;
  }
  g.delay = Math.max(0, g.delay - dt);
  g.stun = Math.max(0, g.stun - dt);
  const team = Object.entries(game.players).filter(([, p]) => !p.shield && !p.hidden)
    .sort(([, a], [, b]) => distance(a, g) - distance(b, g));
  g.frozen = !g.delay && Object.values(game.players).some((p) => lit(p, g));
  const stopped = g.frozen || g.delay || g.stun;
  const victim = !stopped && team.find(([, p]) => distance(p, g) < 1.1 && sight(g, p));
  if (!victim || victim[0] !== g.victim) {
    g.victim = victim ? victim[0] : null;
    g.windup = 0;
  }
  if (stopped) return;
  // Both human and bot ghosts must maintain contact. Light, a ward or
  // breaking line of sight interrupts the attack, even at the last moment.
  if (victim && (g.windup += dt) >= RULES.windup) {
    const [slot, target] = victim;
    target.hits++;
    g.catches++;
    Object.assign(target, spawn(slot), { shield: RULES.shield, running: false });
    game.seconds -= RULES.penalty;
    Object.assign(g, { x: 0, z: -18.5, delay: RULES.respawn, victim: null, windup: 0, trail: null, search: null, patrol: 0 });
    return;
  }
  if (controlled) {
    if (input) move(g, input, dt, RULES.ghostSprint);
  } else pursue(game, team, dt);
}

// Runs on the solo player or the friend's computer that created the room.
export function step(game, inputs, dt) {
  if (game.result) return;
  for (const [slot, player] of Object.entries(game.players)) {
    player.shield = Math.max(0, player.shield - dt);
    player.running = false;
    const input = inputs[slot];
    if (updateHiding(player, input, dt) || !input) continue;
    Object.assign(player, { yaw: input.yaw, pitch: input.pitch, light: input.light });
    const { x, z } = player;
    move(player, input, dt);
    player.running = !!input.run && (x !== player.x || z !== player.z);
    if (input.ward) {
      input.ward = false;
      if (canWard(player, game.ghost)) {
        player.wards--;
        game.ghost.stun = RULES.wardTime;
        game.ghost.trail = game.ghost.search = null;
      }
    }
    if (input.use) {
      input.use = false;
      interact(game, player);
      if (game.result) return;
      if (!game.ghost.active && fuseCount(game)) {
        game.ghost.active = true;
        game.ghost.delay = RULES.wake;
      }
    }
  }
  haunt(game, inputs, dt);
  game.seconds = Math.max(0, game.seconds - dt);
  if (game.seconds === 0) game.result = "lost";
}
