// A local, non-directional threat cue. No ghost coordinates or bearing are
// added to snapshots: the host exposes only this person's strength/phase.
import { sanityFear } from "./sanity-ui.js";
import { emitNoise, pruneFearSound } from "./hearing.js";
import { distance, sight } from "./floor.js";
import { isCloaked } from "./ghost-powers.js";
export const HEARTBEAT_RANGE=15;
export const HEARTBEAT_SECOND_PHASE=.22;
const clamp=value=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;
const smooth=value=>value*value*(3-2*value);
export const heartbeatBpm=intensity=>70+110*clamp(intensity);
// Red body glow is a real nearby-hunter cue only. The sanity-derived
// intensity still contributes to the existing audio tempo and hearing.
// Keep the old same-floor, range and wall-attenuation semantics.
export function heartbeatProximityTarget(game,p){
 if(!p||p.eliminated||p.escaped||game.result)return 0;
 let strength=0;
 for(const g of [game.ghost,game.partner]){
  if(!g?.active||g.hearts===0||isCloaked(g)||g.floor!==p.floor||g.transit)continue;
  const d=distance(p,g);
  if(!Number.isFinite(d)||d>=HEARTBEAT_RANGE)continue;
  const proximity=Math.max(.08,smooth(clamp(1-d/HEARTBEAT_RANGE)));
  strength=Math.max(strength,proximity*(sight(p,g,game)?1:.35));
 }
 return strength;
}
export const heartbeatTarget=(game,p)=>!p||p.eliminated||p.escaped||game.result?0:Math.max(sanityFear(game,p),heartbeatProximityTarget(game,p));
const state=new WeakMap();
export function tickHeartbeat(game,dt){
 if(!Number.isFinite(dt)||dt<=0)return;
 for(const [slot,p] of Object.entries(game.players??{})){
  if(p.eliminated||p.escaped||game.result){state.delete(p);delete p.heartbeat;delete p.heartbeatPhase;delete p.heartbeatProximity;continue;}
  const proximity=heartbeatProximityTarget(game,p),target=Math.max(sanityFear(game,p),proximity);
  // This is deliberately not the smoothed audio amplitude: a cloak,
  // death, actual range/floor loss, or absence stops red immediately.
  const glow=Math.round(clamp(proximity)*64)/64;
  if(glow>0)p.heartbeatProximity=glow;else delete p.heartbeatProximity;
  const previous=state.get(p)??{strength:0,phase:0};
  const strength=previous.strength+(target-previous.strength)*(1-Math.exp(-Math.min(dt,.25)*(target>previous.strength?8:5)));
  if(strength<.005&&target===0){state.delete(p);delete p.heartbeat;delete p.heartbeatPhase;continue;}
  const intensity=Math.round(clamp(strength)*64)/64;
  const bpm=heartbeatBpm(intensity),advance=Math.min(dt,.25)*bpm/60;
  const phase=(previous.phase+advance)%1;
  // One directional lub-dub packet per cycle. Its recurrence uses the
  // same host clock; proximity-only warning never creates public noise.
  if(previous.phase+advance>=1&&sanityFear(game,p,slot)>0)emitNoise(game,p,"heartbeat",{slot,bpm:Math.round(bpm)});
  state.set(p,{strength,phase});
  p.heartbeat=intensity;
  p.heartbeatPhase=Math.floor(phase*64)/64;
 }
 pruneFearSound(game);
}
export function heartbeatGlow(intensity,phase){
 const strength=clamp(intensity);if(strength<.025||!Number.isFinite(phase))return 0;
 const t=((phase%1)+1)%1;
 const pulse=(at,width)=>{const d=(t-at+1)%1;return d>=width?0:d<.032?d/.032:((width-d)/(width-.032))**2;};
 return strength*(.18+.82*(pulse(0,.16)+.68*pulse(HEARTBEAT_SECOND_PHASE,.12)));
}
// Returns the most recent crossing; do not stack a late pair on delayed
// packets, and never replay a beat from a stale or first received snapshot.
export function heartbeatCrossing(previous,current){
 if(!Number.isFinite(previous)||!Number.isFinite(current)||previous===current)return null;
 const delta=(current-previous+1)%1;
 if(delta>.65)return null;
 const crossings=[0,HEARTBEAT_SECOND_PHASE].map(at=>({at,distance:(at-previous+1)%1}))
  .filter(q=>q.distance>0&&q.distance<=delta+1e-9).sort((a,b)=>b.distance-a.distance);
 return crossings[0]?.at??null;
}
