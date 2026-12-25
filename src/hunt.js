import { boost, dark } from "./abilities.js";
import { TURN, depth, foot, lane, onStair, point, sideOf, stairs, updateFloor } from "./stairs.js";
import { desk, distance, patrol, sight, walkingDistance, waypoint } from "./floor.js";

export const BASE_SPEED = 1.52;
export const SEARCH_SECONDS = 3;
export const HIDE = { minQuiet: 15, maxQuiet: 28, escape: 5, grace: 6, cooldown: 12 };
const profiles = {
  easy:   { speed: 0.76, vision: 8,  hearing: 5, memory: 1.8 },
  normal: { speed: 1,    vision: 12, hearing: 8, memory: 3.2 },
  hard:   { speed: 1.28, vision: 16, hearing: 10, memory: 4.5 },
};

export function botSpeed(game) {
  const base = BASE_SPEED + (game.stage === "search" ? 0 : 0.14) + (game.stage === "exit" ? 0.14 : 0);
  return base * profiles[game.ghost.difficulty].speed;
}

function senses(g, p) {
  const profile = profiles[g.difficulty];
  const d = distance(g, p);
  const visible = sight(g, p);
  return (visible && d <= profile.vision * (p.light && !dark(g, p) ? 1 : 0.53)) ||
    (p.running && d < profile.hearing * (visible ? 1 : 0.55));
}

// Work out how long the bot needs to approach the last clue, search, then
// walk out and continue five metres down the hall. A blind entry is silent.
export function hideWindow(game, p, number, door) {
  const g = game.ghost;
  const { wing: x, z } = desk(number);
  const towardSouth = z < -9;
  const away = { x, z: z + (towardSouth ? 5 : -5) };
  let length = walkingDistance({ x, z }, door) + walkingDistance(door, away);
  const bot = g.slot === null;
  if (bot && g.active && !g.delay && !g.stun && !p.shield) {
    const track = senses(g, p) ? p : g.trail && game.players[g.trail.slot] === p ? g.trail : null;
    if (track) {
      const travel = walkingDistance(g, track) + walkingDistance(track, away);
      if (Number.isFinite(travel)) {
        length = travel;
        g.search = {
          clue: { x: track.x, z: track.z }, away, phase: "approach",
          wait: SEARCH_SECONDS, patrol: x ? (towardSouth ? 1 : 2) : (towardSouth ? 0 : 3),
        };
        g.trail = null;
      }
    }
  }
  // Human ghosts decide for themselves when to leave. The hidden player's
  // time must not depend on an unrelated bot difficulty setting in that case.
  const speed = bot ? botSpeed(game) : BASE_SPEED;
  const budget = Math.ceil(length / speed + SEARCH_SECONDS + HIDE.escape);
  return Math.min(HIDE.maxQuiet, Math.max(HIDE.minQuiet, budget));
}

function investigate(g, dt) {
  const s = g.search;
  if (s.phase === "approach") {
    if (distance(g, s.clue) > 0.08) return s.clue;
    s.phase = "search";
    s.yaw = g.yaw;
  }
  if (s.phase === "search") {
    s.wait -= dt;
    g.yaw = s.yaw + 1.25 * Math.sin((SEARCH_SECONDS - s.wait) * 2.1);
    if (s.wait > 0) return null;
    s.phase = "leave";
  }
  if (distance(g, s.away) > 0.08) return s.away;
  g.patrol = s.patrol;
  g.search = null;
  return patrol[g.patrol];
}

function nearestStair(game) {
  const g = game.ghost;
  let best = Infinity, chosen;
  for (const s of stairs) {
    if (s.id === "fire" && game.stage === "search") continue;
    const d = walkingDistance(g,foot(s,g.floor));
    if (d < best) {
      best = d;
      chosen = s;
    }
  }
  return chosen;
}

// Approach from the corridor, traverse the flight, cross the landing,
// then return along the opposite side. A visible target on the steps can
// interrupt this route. No teleport or automatic motion for human players.
function stairTarget(g, s) {
  const here = onStair(g);
  const other = onStair(g.trail) === s;
  if (!here) {
    const entry = foot(s,g.floor);
    if (depth(s,g) < -0.94 || Math.abs(g.x-entry.x) > 0.15) return waypoint(g,entry);
    return point(s,sideOf(g.floor),TURN);
  }
  const wanted = other ? g.trail.floor : g.destination;
  const side = sideOf(g.floor);
  if (g.floor === wanted && Math.abs(lane(s,g)-side) < 0.17)
    return other ? g.trail : foot(s,g.floor);
  if (depth(s,g) < TURN-0.08) return point(s,side,TURN);
  return point(s,sideOf(wanted),TURN);
}

export function pursue(game, team, dt) {
  const g = game.ghost;
  const sensed = team.find(([, p]) => senses(g, p));
  if (sensed) {
    const [slot, p] = sensed;
    // Remember a position, never a reference to a hidden player.
    g.trail = { x: p.x, z: p.z, floor: p.floor, slot, ttl: profiles[g.difficulty].memory };
    g.search = null;
  } else if (g.trail && ((g.trail.ttl -= dt) <= 0 || distance(g, g.trail) < 0.08)) {
    g.trail = null;
  }
  if (distance(g, patrol[g.patrol]) < 0.08) g.patrol = (g.patrol + 1) % patrol.length;
  const here = onStair(g), clue = onStair(g.trail);
  if (clue) {
    g.routeTo = clue;
    g.destination = g.trail.floor;
  } else if (here) {
    g.routeTo = here;
    if (g.trail) g.destination = g.trail.floor || g.floor;
    g.destination ??= g.floor;
  } else if (g.routeTo && (g.floor === g.destination || g.search || g.trail)) {
    g.routeTo = g.destination = null;
  }
  if (!g.search && !g.trail && !g.routeTo) {
    const people = Object.values(game.players).filter((p) => !p.hidden);
    const elsewhere = people.some((p) => p.floor !== g.floor);
    const alone = !people.some((p) => p.floor === g.floor);
    if (elsewhere && (alone || distance(g, patrol[0]) < 0.25 || distance(g, patrol[2]) < 0.25)) {
      g.routeTo = nearestStair(game);
      g.destination = 5 - g.floor;
    }
  }
  const target = g.search ? investigate(g,dt) : g.trail || patrol[g.patrol];
  if (!target) return;
  const next = g.routeTo ? stairTarget(g,g.routeTo) : waypoint(g,target);
  if (!next) {
    g.trail = g.search = g.routeTo = g.destination = null;
    return;
  }
  const k = Math.min(1, (botSpeed(game) * boost(g) * dt) / (distance(g, next) || 1));
  g.yaw = Math.atan2(next.x - g.x, next.z - g.z);
  g.x += (next.x - g.x) * k;
  g.z += (next.z - g.z) * k;
  updateFloor(g);
}
