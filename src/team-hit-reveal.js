import {samePhotoDimension,dimensionPoint} from "./world-dimension.js";
// Host-only combat disclosure. These records are not raw round snapshot fields;
// each team receives only the live actors from its applicable events.
import { distance } from "./floor.js";
import { hunters } from "./hunters.js";
const records=new WeakMap();
const HIT_SECONDS=2,DOWN_SECONDS=10;
function add(game,victim,kind,actor,seconds,attacker=null,rescue=false){
 const slot=Object.keys(game.players).find(id=>game.players[id]===victim);
 if(slot==null||!actor)return;
 let list=records.get(game);
 if(!list){list=[];records.set(game,list);}
 list.push({victimSlot:Number(slot),victim,kind,actor,attacker,remaining:seconds,...(rescue?{rescue:true,episode:victim.downed}:{} )});
}
export function recordTeamHitReveal(game,victim,hunter){
 add(game,victim,"survivor",victim,HIT_SECONDS,hunter);
 add(game,victim,"hunter",hunter,HIT_SECONDS,hunter);
}
// A successful photograph is a committed team disclosure and survives
// the photographer disconnecting. It does not reveal the source to hunters.
export function recordTeamPhotoReveal(game,photographer,hunter,seconds){
 if(!hunter)return;
 let list=records.get(game);if(!list){list=[];records.set(game,list);}
 list.push({kind:"hunter",actor:hunter,remaining:seconds,photo:true});
}
export function recordTeamDownReveal(game,victim){
 add(game,victim,"survivor",victim,DOWN_SECONDS);
}
// Manual SOS is separate from automatic attack/down disclosures. Only the
// living hunters within 3 m on the same floor/world at the call are selected.
export function recordTeamRescueReveal(game,victim,seconds,radius){
 if(!(seconds>0)||!victim.downed)return;
 add(game,victim,"survivor",victim,seconds,null,true);
 for(const h of hunters(game))if(h.active&&h.hearts!==0&&h.floor===victim.floor&&!h.transit&&samePhotoDimension(h,victim)&&distance(h,victim)<=radius)
   add(game,victim,"hunter",h,seconds,null,true);
}
export function tickTeamHitReveal(game,dt){
 if(!records.has(game))return;
 const list=records.get(game).filter(r=>{
  r.remaining-=dt;
  return r.remaining>1e-9&&(r.photo||game.players[r.victimSlot]===r.victim);
 });
 if(list.length)records.set(game,list);
 else records.delete(game);
}
function living(p){return !!p&&!p.eliminated&&!p.escaped;}
function pose(p,kind){
 // Never copy the full authoritative actor; that includes private perk,
 // invisible sound records, hidden state, inventory, and interaction data.
 const keys=["x","z","floor","yaw","pitch","job","type","v2","hospital","motion","motionX","motionZ","running","crouch","active","delay","stun","frozen","windup","moving","modelYaw","power","dash","transit","rise","stair"];
 const out=dimensionPoint(p,{});
 for(const k of keys)if(p[k]!=null&&typeof p[k]!=="object")out[k]=p[k];
 if(Number.isFinite(p.transit?.y))out.transit={y:p.transit.y};
 if(p.dash?.phase)out.dash={phase:p.dash.phase};
 if(kind==="survivor"){
  out.downed=!!p.downed;
  if(p.animation)out.animation={kind:p.animation.kind,remaining:p.animation.remaining,duration:p.animation.duration};
 }else if(p.attack){
  const {phase,remaining,duration,outcome,strikeElapsed,fromDash}=p.attack;
  out.attack={phase,remaining,duration,outcome,strikeElapsed,fromDash};
 }
 return out;
}
export function teamHitRevealFor(game,slot){
 if(!game||game.result||slot==null)return [];
 const team=hunters(game),viewer=team.find(h=>h?.slot===slot);
 if(viewer?(!game.partner||viewer.hearts===0):!living(game.players?.[slot]))return [];
 // Guests have the already recipient-filtered projection; the authoritative
 // host derives from live object references, never from client input.
 if(Array.isArray(game.teamHitReveal))return game.teamHitReveal;
 const list=records.get(game)||[], active=new Map();
 for(const r of list){
  if(r.remaining<=1e-9||!r.photo&&game.players[r.victimSlot]!==r.victim||r.rescue&&(r.victim.downed!==r.episode||!samePhotoDimension(r.victim,r.actor)||!samePhotoDimension(game.players[slot],r.victim)))continue;
  // Only a real impact has an attacker. Photos and the extended ten-second
  // rescue highlight must never extend or start the other hunter's window.
  if(viewer){
    if(!r.attacker||r.attacker===viewer||!team.includes(r.attacker))continue;
  }else if(!r.photo&&r.victimSlot===Number(slot))continue;
  const p=r.actor;
  if(!samePhotoDimension(viewer||game.players[slot],p))continue;
  const hunter=r.kind==="hunter";
  if(hunter){
    if(!team.includes(p)||!p.active||p.hearts===0)continue;
  }else if(p.escaped||p.eliminated&&!viewer)continue;
  const current=active.get(p);
  const rescueRemaining=Math.max(current?.rescueRemaining||0,r.rescue?r.remaining:0);
  if(current&&current.remaining>=r.remaining){if(rescueRemaining)current.rescueRemaining=rescueRemaining;continue;}
  active.set(p,{kind:r.kind,slot:hunter?p.slot??null:r.victimSlot,secondary:hunter&&!!p.secondary,remaining:r.remaining,actor:pose(p,r.kind),...(rescueRemaining?{rescueRemaining}:{})});
 }
 return [...active.values()];
}
