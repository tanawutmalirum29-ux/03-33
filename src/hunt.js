import { DOOR_RULES, doorBlocks, doorApproach, forceRoomDoor } from "./room-door.js";
import { huntPressure } from "./investigation.js";
import { ghostCanSee } from "./hearing.js";
import { boost } from "./abilities.js";
import { TURN, depth, foot, lane, onStair, point, sideOf, stairs, updateFloor } from "./stairs.js";
import { desk, distance, patrol, rooms, walkingDistance, waypoint } from "./floor.js";

export const BASE_SPEED = 1.52;
export const SEARCH_SECONDS = 3;
export const HIDE = { minQuiet: 15, maxQuiet: 28, escape: 5, grace: 6 };
const profiles = {
  easy:   { speed: 0.76, memory: 1.8 },
  normal: { speed: 1,    memory: 3.2 },
  hard:   { speed: 1.28, memory: 4.5 },
};

export function botSpeed(game) {
  const base = BASE_SPEED + (game.stage === "search" ? 0 : 0.14) + (game.stage === "exit" ? 0.14 : 0);
  const solo=game.investigation?.teamSize===1;
  // A lone survivor has no ally to cover the light-resistance window.
  const relief=solo?({easy:.85,normal:.93,hard:1}[game.ghost.difficulty]||1):1;
  return base * profiles[game.ghost.difficulty].speed * (1+huntPressure(game))*relief;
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
    const track = ghostCanSee(g,p,game) ? p : g.trail && game.players[g.trail.slot] === p ? g.trail : null;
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
  // Finish walking away before picking a random route, preserving the
  // wardrobe escape window that was budgeted when the player entered.
  g.roam={...patrol[g.patrol],floor:g.floor};
  g.roamClock=-HIDE.escape;
  return g.roam;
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
  const sensed = team.find(([, p]) => ghostCanSee(g,p,game));
  if (sensed) {
    const [slot, p] = sensed;
    // Remember a position, never a reference to a hidden player.
    g.trail = { x: p.x, z: p.z, floor: p.floor, slot, ttl: profiles[g.difficulty].memory, score:1 };
    g.search = null;g.roam=null;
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
    g.routeTo = g.destination = g.roam = null;
  }
  if (!g.search && !g.trail && !g.routeTo) {
    g.roamClock=(g.roamClock||0)+dt;
    // Visit floors independently of where survivors actually are. A seeded
    // random sequence keeps simulated worlds reproducible through snapshots.
    if(g.roamClock>8){
      g.routeTo=nearestStair(game);g.destination=5-g.floor;g.roamClock=0;g.roam=null;
    }else if(!g.roam||distance(g,g.roam)<.12){
      const options=[...patrol,...rooms.map(r=>({x:r.wing,z:r.z}))]
        .filter(p=>distance(g,p)>3);
      g.roamSeed=(Math.imul(g.roamSeed||1,1664525)+1013904223)>>>0;
      g.roam={...options[g.roamSeed%options.length],floor:g.floor};
    }
  }
  const target = g.search ? investigate(g,dt) : g.trail || g.roam || patrol[g.patrol];
  if (!target) return;
  let next = g.routeTo ? stairTarget(g,g.routeTo) : waypoint(g,target);
  if (!next) {
    g.trail = g.search = g.routeTo = g.destination = g.roam = null;
    return;
  }
  if(doorBlocks(game,g,{...next,floor:g.floor},DOOR_RULES.body)){
    const approach=doorApproach(g);
    if(distance(g,approach)<=.10){
      forceRoomDoor(game,g,dt);
      return;
    }
    next=approach;
  }
  const k = Math.min(1, (botSpeed(game) * boost(g) * dt) / (distance(g, next) || 1));
  g.yaw = Math.atan2(next.x - g.x, next.z - g.z);
  g.x += (next.x - g.x) * k;
  g.z += (next.z - g.z) * k;
  updateFloor(g);
}
