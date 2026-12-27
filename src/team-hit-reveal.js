// Host-only combat disclosure. These records are not raw round snapshot fields;
// only the requesting living survivor receives their applicable live actors.
import { hunters } from "./hunters.js";
const records=new WeakMap();
const HIT_SECONDS=2,DOWN_SECONDS=10;
function add(game,victim,kind,actor,seconds){
 const slot=Object.keys(game.players).find(id=>game.players[id]===victim);
 if(slot==null||!actor)return;
 let list=records.get(game);
 if(!list){list=[];records.set(game,list);}
 list.push({victimSlot:Number(slot),victim,kind,actor,remaining:seconds});
}
export function recordTeamHitReveal(game,victim,hunter){
 add(game,victim,"survivor",victim,HIT_SECONDS);
 add(game,victim,"hunter",hunter,HIT_SECONDS);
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
 const out={};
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
 if(!game||game.result||!living(game.players?.[slot])||hunters(game).some(g=>g?.slot===slot))return [];
 // Guests have the already recipient-filtered projection; the authoritative
 // host derives from live object references, never from client input.
 if(Array.isArray(game.teamHitReveal))return game.teamHitReveal;
 const list=records.get(game)||[], active=new Map();
 for(const r of list){
  if(r.remaining<=1e-9||!r.photo&&(r.victimSlot===Number(slot)||game.players[r.victimSlot]!==r.victim))continue;
  const p=r.actor;
  const hunter=r.kind==="hunter";
  if(hunter?(!hunters(game).includes(p)||!p.active||p.hearts===0):!living(p))continue;
  const current=active.get(p);
  if(current&&current.remaining>=r.remaining)continue;
  active.set(p,{kind:r.kind,slot:hunter?p.slot??null:r.victimSlot,secondary:hunter&&!!p.secondary,remaining:r.remaining,actor:pose(p,r.kind)});
 }
 return [...active.values()];
}
