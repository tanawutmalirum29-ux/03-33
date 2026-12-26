// A local, non-directional threat cue. No ghost coordinates or bearing are
// added to snapshots: the host exposes only this person's strength/phase.
import { distance, sight } from "./floor.js";
export const HEARTBEAT_RANGE=15;
export const HEARTBEAT_SECOND_PHASE=.22;
const clamp=value=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;
const smooth=value=>value*value*(3-2*value);
export const heartbeatBpm=intensity=>60+90*clamp(intensity);
export function heartbeatTarget(game,p){
 if(!p||p.eliminated||p.escaped||game.result)return 0;
 let strength=0;
 for(const g of [game.ghost,game.partner]){
  if(!g?.active||g.floor!==p.floor||g.transit)continue;
  const d=distance(p,g);
  if(!Number.isFinite(d)||d>=HEARTBEAT_RANGE)continue;
  const proximity=smooth(clamp(1-d/HEARTBEAT_RANGE));
  strength=Math.max(strength,proximity*(sight(p,g,game)?1:.35));
 }
 return strength;
}
const state=new WeakMap();
export function tickHeartbeat(game,dt){
 if(!Number.isFinite(dt)||dt<=0)return;
 for(const p of Object.values(game.players??{})){
  if(p.eliminated||p.escaped||game.result){state.delete(p);delete p.heartbeat;delete p.heartbeatPhase;continue;}
  const target=heartbeatTarget(game,p);
  const previous=state.get(p)??{strength:0,phase:0};
  const strength=previous.strength+(target-previous.strength)*(1-Math.exp(-Math.min(dt,.25)*(target>previous.strength?8:5)));
  if(strength<.025&&target<.025){state.delete(p);delete p.heartbeat;delete p.heartbeatPhase;continue;}
  const phase=(previous.phase+Math.min(dt,.25)*heartbeatBpm(strength)/60)%1;
  state.set(p,{strength,phase});
  p.heartbeat=Math.round(clamp(strength)*64)/64;
  p.heartbeatPhase=Math.floor(phase*64)/64;
 }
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
