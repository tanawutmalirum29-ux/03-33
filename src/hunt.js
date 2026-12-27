import { noviceSlow, applyNoviceField } from "./novice-field.js";
import { DOOR_RULES, blockingDoor, doorApproach, forceRoomDoor } from "./room-door.js";
import { BASE_SPEED, botSpeed, botChaseSpeed, ghostProfile, patrolInterval, teamHunt, awayFromKnockdown } from "./hunt-tuning.js";
import { cctvDoor } from "./power.js";
import { ghostCanSee } from "./hearing.js";
import { boost } from "./abilities.js";
import { TURN, depth, foot, lane, onStair, point, sideOf, stairs, updateFloor } from "./stairs.js";
import { desk, distance, patrol, rooms, shutterBlocks, walkingDistance, waypoint } from "./floor.js";

export { BASE_SPEED, botSpeed } from "./hunt-tuning.js";
export const SEARCH_SECONDS = 3;
export const HIDE = { minQuiet: 15, maxQuiet: 28, escape: 5, grace: 6 };

// Work out how long the bot needs to approach the last clue, search, then
// walk out and continue five metres down the hall. A blind entry is silent.
export function hideWindow(game, p, number, door) {
  const g = game.ghost;
  const { wing: x, z } = desk(number);
  const towardSouth = z < -9;
  const away = { x, z: z + (towardSouth ? 5 : -5) };
  let searchStarted=false;
  let length = walkingDistance({ x, z }, door) + walkingDistance(door, away);
  const bot = g.slot === null;
  if (bot && g.active && !g.delay && !g.stun && !p.shield) {
    const track = ghostCanSee(g,p,game) ? p : g.trail && game.players[g.trail.slot] === p ? g.trail : null;
    if (track) {
      const travel = walkingDistance(g, track) + walkingDistance(track, away);
      if (Number.isFinite(travel)) {
        length = travel;
        searchStarted=true;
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
  const minimum=bot?({easy:19,normal:17,hard:15}[g.difficulty]??17):HIDE.minQuiet;
  const quiet=Math.min(HIDE.maxQuiet, Math.max(minimum, budget));
  if(searchStarted)g.search.exitUntil=quiet;
  return quiet;
}

function investigate(g, dt) {
  const s = g.search;
  if(s.exitUntil>0)s.exitUntil=Math.max(0,s.exitUntil-dt);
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
  g.roamRest=Math.max(0,(s.exitUntil||0));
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

export function pursue(game, team, dt,pace=1,goal=null) {
  const g = game.ghost;
  const sensed = goal?["@osman-goal",goal]:team.find(([, p]) => ghostCanSee(g,p,game));
  if (sensed) {
    g.patrolScan=0;
    const [slot, p] = sensed;
    // Remember a position, never a reference to a hidden player.
    g.trail = { x: p.x, z: p.z, floor: p.floor, slot, ttl: ghostProfile(g).memory, score:1 };
    g.search = null;g.roam=null;g.roamRest=0;if(teamHunt(game))g.roamClock=0;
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
    // Finish inspecting the far end before re-entering an old search area.
    // Actual new sight/sound overrides this deliberate search pattern.
    if(g.roamRest>0){g.roamRest=Math.max(0,g.roamRest-dt);if(g.roam&&distance(g,g.roam)<.12)return;}
    g.roamClock=(g.roamClock||0)+dt;
    // Visit floors independently of where survivors actually are. A seeded
    // random sequence keeps simulated worlds reproducible through snapshots.
    // Search the hallway at each reached waypoint instead of constantly
    // sweeping both floors at sprint speed. New real cues interrupt.
    if(!game.investigation)g.patrolScan=0;
    if(game.investigation && g.roam && distance(g,g.roam)<.12 && g.patrolScan===undefined)g.patrolScan=ghostProfile(g).scan;
    if(g.patrolScan>0){g.patrolScan=Math.max(0,g.patrolScan-dt);g.yaw+=dt*.50;return;}
    if(!(g.roamRest>0)&&g.roamClock>patrolInterval(game)){
      g.routeTo=nearestStair(game);g.destination=5-g.floor;g.roamClock=0;g.roam=null;
    }else if(!g.roam||distance(g,g.roam)<.12){
      const nearby=[...patrol,...rooms.map(r=>({x:r.wing,z:r.z}))].filter(p=>distance(g,p)>3);
      const away=nearby.filter(p=>awayFromKnockdown(game,g,{...p,floor:g.floor}));
      const options=away.length?away:nearby;
      g.roamSeed=(Math.imul(g.roamSeed||1,1664525)+1013904223)>>>0;
      g.roam={...options[g.roamSeed%options.length],floor:g.floor};
      delete g.patrolScan;
    }
  }
  const target = g.search ? investigate(g,dt) : g.trail || g.roam || patrol[g.patrol];
  if (!target) return;
  let next = g.routeTo ? stairTarget(g,g.routeTo) : waypoint(g,target);
  if (!next) {
    g.trail = g.search = g.routeTo = g.destination = g.roam = null;
    return;
  }
  // The graph shares the floor plan; its static route may cross the
  // still-locked CCTV quest shutter. Investigate the outside, not the wall
  // or the room behind it. Unlike bedroom 303, the ghost cannot force it.
  if(shutterBlocks(g,{...next,floor:g.floor},game,.23)){
    const approach={x:cctvDoor.x+(g.x<cctvDoor.x?-.55:.55),z:cctvDoor.z,floor:2};
    if(distance(g,approach)<=.10){
      g.trail=g.search=g.routeTo=g.destination=g.roam=null;
      return;
    }
    next=waypoint(g,approach);
    if(!next||shutterBlocks(g,{...next,floor:g.floor},game,.23)){
      g.trail=g.search=g.routeTo=g.destination=g.roam=null;
      return;
    }
  }
  const blocking=blockingDoor(game,g,{...next,floor:g.floor},DOOR_RULES.body);
  if(blocking){
    const approach=doorApproach(g,blocking);
    if(distance(g,approach)<=.10){
      forceRoomDoor(game,g,dt,blocking);
      return;
    }
    next=approach;
  }
  const k = Math.min(1, (botChaseSpeed(game) * boost(g) * noviceSlow(game,g) * dt * pace) / (distance(g, next) || 1));
  g.yaw = Math.atan2(next.x - g.x, next.z - g.z);
  g.x += (next.x - g.x) * k;
  g.z += (next.z - g.z) * k;
  updateFloor(g);
  applyNoviceField(game,g);
}
