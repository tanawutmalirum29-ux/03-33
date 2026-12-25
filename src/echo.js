import { emitNoise } from "./hearing.js";
import { height } from "./stairs.js";
import { distance, sight, together, walkingDistance } from "./floor.js";

export const ECHO = { duration: 9, shared: 4, speed: 24, hearing: 20, range: 5.5 };
export function hearingChance(g, p) {
  if (p.eliminated || !together(g, p) || distance(g, p) >= ECHO.hearing) return 0;
  const path = walkingDistance(g, p);
  return Math.max(0, 1 - path / ECHO.hearing) * (sight(g, p) ? 1 : 0.55);
}

// The host rolls once at the impact. A heard tap marks the point of impact,
// never a reference to the survivor or a later wardrobe.
export function tap(game, p, random = Math.random) {
  if (p.eliminated) return;
  const g = game.ghost;
  p.echo = { x: p.x, z: p.z, floor: p.floor };
  if (!g.active || g.delay || g.stun || random() >= hearingChance(g, p)) return;
  emitNoise(game,p,"cane",{level:Math.max(.1,hearingChance(g,p)),remember:8,slot:Object.keys(game.players).find(i=>game.players[i]===p)??null});
}

// Each cane owns its own pulse. Overlapping pulses do not extend a teammate's
// short reveal to the full duration of the person who tapped.
export function wave(p, viewer) {
  if (p.eliminated || !p.echo || !p.power || !viewer || viewer.eliminated || !viewer.job) return null;
  const elapsed = ECHO.duration - p.power;
  const remaining = (viewer === p ? ECHO.duration : ECHO.shared) - elapsed;
  if (remaining <= 0) return null;
  return { ...p.echo, radius: elapsed * ECHO.speed, remaining };
}

export function revealed(game, viewer, target = game.ghost) {
  if (!viewer?.job || viewer.eliminated || target.eliminated || (target !== game.ghost && !together(viewer, target)) || target.hidden || target.delay) return false;
  return Object.values(game.players).some((p) => {
    const pulse = wave(p, viewer);
    return pulse && echoDistance(pulse, target) <= pulse.radius;
  });
}

// Echoes pass through ceilings. Physical contact and hearing still use the
// ordinary route and floor checks, never the sonar distance.
export const echoDistance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z,height(a)-height(b));

// Restore the time-limited exact echo of the actual ghost across both
// floors. It is never available to the ghost or an unrevealed viewer.
export function echoLocation(game,viewer){
  if(!viewer?.job||!revealed(game,viewer))return null;
  const {x,z,floor}=game.ghost;
  return {x,z,floor};
}
