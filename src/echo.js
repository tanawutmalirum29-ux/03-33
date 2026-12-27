import {scoreActiveSkill} from "./score-system.js";
import {samePhotoDimension,dimensionPoint} from "./world-dimension.js";
import { hunters,asHunter } from "./hunters.js";
import { hearingMultiplier } from "./ghost-perks.js";
import { isCloaked } from "./ghost-powers.js";
import { emitNoise } from "./hearing.js";
import { height } from "./stairs.js";
import { distance, sight, together, walkingDistance } from "./floor.js";

export const ECHO = { ghostRange:12, nearRange:1.25, duration: 9, shared: 4, speed: 24, hearing: 20, range: 5.5 };
export function hearingChance(g, p, game) {
  const range=ECHO.hearing*hearingMultiplier(g);
  if (p.eliminated || !together(g, p) || distance(g, p) >= range) return 0;
  const path = walkingDistance(g, p);
  return Math.max(0, 1 - path / range) * (sight(g, p, game?.hospital?game:undefined) ? 1 : 0.55);
}

// The host rolls once at the impact. A heard tap marks the point of impact,
// never a reference to the survivor or a later wardrobe.
export function tap(game, p, random = Math.random) {
  if (p.eliminated) return;
  p.echo = dimensionPoint(p,{ x: p.x, z: p.z, floor: p.floor });
  for(const g of hunters(game))asHunter(game,g,()=>{
  if (!g.active || g.delay || g.stun || random() >= hearingChance(g, p, game)) return;
  emitNoise(game,p,"cane",{level:Math.max(.1,hearingChance(g,p,game)),remember:8,slot:Object.keys(game.players).find(i=>game.players[i]===p)??null});
  });
}

// Each cane owns its own pulse. Overlapping pulses do not extend a teammate's
// short reveal to the full duration of the person who tapped.
export function wave(p, viewer) {
  if (p.eliminated || !p.echo || !p.power || !viewer || !samePhotoDimension(p,viewer)||!samePhotoDimension(p.echo,viewer)||viewer.eliminated || !viewer.job) return null;
  const elapsed = ECHO.duration - p.power;
  const remaining = (viewer === p ? ECHO.duration : ECHO.shared) - elapsed;
  if (remaining <= 0) return null;
  return { ...p.echo, radius: elapsed * ECHO.speed, remaining };
}

export function revealed(game, viewer, target = game.ghost) {
  if (!samePhotoDimension(viewer,target)||target.transit||isCloaked(target)||game?.hospital&&!together(viewer,target))return false;
  if (!viewer?.job || viewer.eliminated || target.eliminated || (!target.type && !together(viewer, target)) || target.hidden || target.delay) return false;
  return Object.values(game.players).some((p) => {
    const pulse = wave(p, viewer);
    return pulse && echoDistance(pulse, target) <= pulse.radius;
  });
}

// Echoes pass through ceilings. Physical contact and hearing still use the
// ordinary route and floor checks, never the sonar distance.
export const echoDistance = (a,b) => !samePhotoDimension(a,b)?Infinity:Math.hypot(a.x-b.x,a.z-b.z,height(a)-height(b));

// Restore the time-limited exact echo of the actual ghost across both
// floors. It is never available to the ghost or an unrevealed viewer.
export function echoLocation(game,viewer){
  if(!viewer?.job||!revealed(game,viewer))return null;
  const {x,z,floor}=game.ghost;
  return {x,z,floor};
}

// Passive blind perception is line-of-sight; cane/voice echoes retain the
// existing ability to reveal real geometry, never hidden player identity.
export function blindClarity(metres,ghost,echo=false){
  const range=ghost?ECHO.ghostRange:ECHO.range;
  const d=Math.max(0,Number.isFinite(metres)?metres:range);
  const smooth=t=>t*t*(3-2*t);
  const t=Math.max(0,Math.min(1,(d-ECHO.nearRange)/(range*.78-ECHO.nearRange)));
  if(echo)return {shape:1-(ghost?.34:.58)*smooth(t),haze:0};
  const shape=1-smooth(t);
  return {shape,haze:1-shape};
}
export function nearbyGhost(game,p,previous=false){
  const g=game?.ghost;
  if(!g?.active||g.delay||isCloaked(g)||!p?.job||p.eliminated||p.hidden||p.downed||p.camera!=null)return false;
  return distance(p,g)<(p.job==="blind"?8:5)+(previous?.65:0)&&sight(p,g,game);
}

// The private HUD alert sounds once on transition, with small hysteresis.
export function nearGhostSignal(game,p,previous=false,enabled=true){
 const active=enabled&&(nearbyGhost(game,p,previous)||!!game?.partner&&nearbyGhost({...game,ghost:game.partner},p,previous));
 return {active,play:active&&!previous};
}

// Called once per low-frequency score sample; count a cane pulse only when its
// real wave reaches a living, visible-to-echo hunter while a teammate can see it.
export function scoreEchoEffect(game,p){
 if(p.job!=="blind"||!p.echo||p.power<=0)return;
 for(const h of hunters(game)){if(!h.active||h.hearts===0||h.transit||h.delay||isCloaked(h))continue;
  if(Object.values(game.players).some(q=>!q.eliminated&&!q.downed&&(!game.hospital||together(q,h))&&wave(p,q)&&echoDistance(p.echo,h)<=wave(p,q).radius)){scoreActiveSkill(game,p);break}
 }
}
