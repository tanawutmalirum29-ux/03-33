import { distance, sight, together, walkingDistance } from "./floor.js";

export const ECHO = { duration: 9, shared: 4, speed: 24, hearing: 20, range: 5.5 };
export function hearingChance(g, p) {
  if (!together(g, p) || distance(g, p) >= ECHO.hearing) return 0;
  const path = walkingDistance(g, p);
  return Math.max(0, 1 - path / ECHO.hearing) * (sight(g, p) ? 1 : 0.55);
}

// The host rolls once at the impact. A heard tap marks the point of impact,
// never a reference to the survivor or a later wardrobe.
export function tap(game, p, random = Math.random) {
  const g = game.ghost;
  p.echo = { x: p.x, z: p.z, floor: p.floor };
  if (!g.active || g.delay || g.stun || random() >= hearingChance(g, p)) return;
  g.heard = { ...p.echo, ttl: 4 };
  if (g.slot === null) {
    g.trail = { ...p.echo, ttl: 8 };
    g.search = null;
  }
}

// Each cane owns its own pulse. Overlapping pulses do not extend a teammate's
// short reveal to the full duration of the person who tapped.
export function wave(p, viewer) {
  if (!p.echo || !p.power || !viewer || viewer.trip || viewer.floor !== p.echo.floor || !viewer.job) return null;
  const elapsed = ECHO.duration - p.power;
  const remaining = (viewer === p ? ECHO.duration : ECHO.shared) - elapsed;
  if (remaining <= 0) return null;
  return { ...p.echo, radius: elapsed * ECHO.speed, remaining };
}

export function revealed(game, viewer, target = game.ghost) {
  if (!viewer?.job || !together(viewer, target) || target.hidden || target.delay) return false;
  return Object.values(game.players).some((p) => {
    const pulse = wave(p, viewer);
    return pulse && distance(pulse, target) <= pulse.radius;
  });
}
