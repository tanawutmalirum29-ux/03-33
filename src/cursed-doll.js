import {hunterLevel} from "./bot-level.js";
import {movementSkillEnded} from "./hunter-minor-tactics.js";
import {scoreEvent} from "./score-system.js";
import {clear,distance,sight} from "./floor.js";
import {onStair} from "./stairs.js";
import {shafts,hospitalStairAt,isHospitalFloor} from "./hospital-plan.js";
import {cctvUnlocked} from "./power.js";
import {hunters} from "./hunters.js";
import {listening} from "./listen-perk.js";

export const CURSED_DOLL=Object.freeze({firstUnlock:20,swapSeconds:1,swapCooldown:10,signalRange:12});
const privateRounds=new WeakMap();
const ensure=game=>{
 let state=privateRounds.get(game);
 if(!state){state={elapsed:0,serial:0,owners:new Map()};privateRounds.set(game,state);}
 return state;
};
function owner(game,g){
 const state=ensure(game);
 if(!state.owners.has(g))state.owners.set(g,{id:++state.serial,injured:false,cooldown:0,seq:0,dolls:[null,null]});
 return state.owners.get(g);
}
export function tickCursedDolls(game,dt){
 if(!hunters(game).some(g=>g.type==="cursedDoll")&&!privateRounds.has(game)){
   // Clock is also available when a doll hunter is added later in practice.
   ensure(game).elapsed+=dt;return;
 }
 const state=ensure(game);state.elapsed+=dt;
 for(const [g,entry] of state.owners){
   if(!hunters(game).includes(g)||g.practiceAbsent||g.type!=="cursedDoll"){
     delete g.cursedSwapRemaining;state.owners.delete(g);continue;
   }
   entry.cooldown=Math.max(0,entry.cooldown-dt);
 }
}
export function resetCursedDollCooldown(game,g){
 if(g?.type==="cursedDoll")owner(game,g).cooldown=0;
}
export function unlockCursedDollHit(game,g){
 if(g.type==="cursedDoll")owner(game,g).injured=true;
}
export function sanitizeDollCommand(raw){
 return raw&&typeof raw==="object"&&!Array.isArray(raw)&&Object.keys(raw).every(k=>k==="index"||k==="seq")&&[0,1].includes(raw.index)&&Number.isSafeInteger(raw.seq)&&raw.seq>0?{index:raw.index,seq:raw.seq}:null;
}
const living=p=>!p.eliminated&&!p.escaped&&(p.lives??1)>0;
const validFloor=(game,p)=>game.hospital?isHospitalFloor(p.floor):game.dorm?[1,2,3,4].includes(p.floor):[2,3].includes(p.floor);
function safe(game,p,g,occupancy){
 if(!p||![p.x,p.z,p.yaw].every(Number.isFinite)||!validFloor(game,p)||onStair({...p,v2:!!game.dorm})||hospitalStairAt(p))return false;
 // A stationary marker never occupies a moving cabin/shaft, even when
 // the car happens to be aligned with a landing.
 if(game.hospital&&shafts.some(s=>Math.abs(s.x-p.x)<1.7&&Math.abs(s.z-p.z)<1.75))return false;
 if(!clear(p.x,p.z,p.floor,game.stage!=="search",cctvUnlocked(game),game))return false;
 if(occupancy&&[...hunters(game).filter(h=>h!==g&&h.active&&!h.eliminated&&h.hearts>0),...Object.values(game.players).filter(living)].some(a=>a.floor===p.floor&&distance(a,p)<.55))return false;
 return true;
}
function physicalReady(g){
 return g?.type==="cursedDoll"&&g.active&&!g.eliminated&&g.hearts>0&&!g.delay&&!g.stun&&!g.frozen&&!g.attack&&!g.transit&&!g.dash&&!g.traceAiming&&!g.traceChannel&&!g.wardrobeSearch&&!g.doorPush&&!listening(g);
}
function status(game,g){
 const state=privateRounds.get(game);
 if(!state)return g?.cursedDollUI||[];
 const e=owner(game,g);
 return e.dolls.map((d,i)=>{
   const unlock=i===0?Math.max(0,CURSED_DOLL.firstUnlock-state.elapsed):0;
   const locked=i===1&&!e.injured;
   let signal=0;
   if(d)for(const p of Object.values(game.players))if(living(p)&&!p.downed&&p.floor===d.floor&&!p.transit){
     const metres=Math.hypot(p.x-d.x,p.z-d.z);
     if(metres<=CURSED_DOLL.signalRange)signal=Math.max(signal,.01,1-metres/CURSED_DOLL.signalRange);
   }
   const swapping=e.swap?.index===i;
   return {placed:!!d,...(swapping?{swapRemaining:g.cursedSwapRemaining}:{}),remaining:Math.round(Math.max(unlock,d?e.cooldown:0)*10)/10,signal:Math.round(signal*100)/100,locked,seq:e.seq,ready:!e.swap&&!locked&&unlock<=1e-9&&(!d||e.cooldown<=1e-9)&&physicalReady(g)};
 });
}
export function cursedDollStatus(game,g){
 return g?.type==="cursedDoll"?status(game,g):[];
}
export function cursedDollAction(game,g,raw){
 const cmd=sanitizeDollCommand(raw);
 if(!cmd||!hunters(game).includes(g)||g.type!=="cursedDoll")return false;
 const state=ensure(game),e=owner(game,g);
 if(cmd.seq<=e.seq)return false;
 e.seq=cmd.seq; // consume failed attempts too; never bank/replay on unlock
 if(game.result||e.swap||!physicalReady(g)||(cmd.index===0?state.elapsed+1e-9<CURSED_DOLL.firstUnlock:!e.injured))return false;
 const old={x:g.x,z:g.z,floor:g.floor,yaw:g.yaw};
 if(!safe(game,old,g,false))return false;
 const d=e.dolls[cmd.index];
 if(!d){
   for(const offset of [0,Math.PI/3,-Math.PI/3,Math.PI]){
     const yaw=g.yaw+offset,at={x:g.x+Math.sin(yaw)*.65,z:g.z+Math.cos(yaw)*.65,floor:g.floor,yaw:g.yaw};
     if(!safe(game,at,g,true)||!sight(g,at,game)||e.dolls.some(other=>other&&distance(other,at)<.65))continue;
     e.dolls[cmd.index]={id:e.id+":"+(cmd.index+1),...at};
     g.cursedPlaceSeq=(g.cursedPlaceSeq||0)+1;
     return true;
   }
   return false;
 }
 if(e.cooldown>1e-9||!safe(game,d,g,true)||!safe(game,old,g,true))return false;
 // Only the host knows which slot and endpoints are paired. The actor
 // publishes a clock, and only observers of the selected prop get its cue.
 e.swap={index:cmd.index,old};
 g.cursedSwapRemaining=CURSED_DOLL.swapSeconds;
 g.motion=g.motionX=g.motionZ=0;
 return true;
}
export function cancelCursedSwap(game,g){
 const e=privateRounds.get(game)?.owners.get(g);
 if(e)delete e.swap;
 delete g.cursedSwapRemaining;
}
// After ordinary stun/beam checks, before locomotion and all other actions.
// Consume the completion tick too, so held movement cannot move the landing.
export function advanceCursedSwap(game,g,dt){
 const e=privateRounds.get(game)?.owners.get(g);
 if(!e?.swap)return false;
 const {index,old}=e.swap,d=e.dolls[index];
 if(game.result||!physicalReady(g)||g.floor!==old.floor||g.x!==old.x||g.z!==old.z){
   cancelCursedSwap(game,g);return true;
 }
 g.cursedSwapRemaining-=dt;
 if(g.cursedSwapRemaining>1e-9)return true;
 cancelCursedSwap(game,g);
 // A door may have shut or someone may have stepped onto either end.
 if(!safe(game,d,g,true)||!safe(game,old,g,true))return true;
 Object.assign(g,{x:d.x,z:d.z,floor:d.floor,motion:0,motionX:0,motionZ:0,trail:null,search:null,routeTo:null,destination:null,roam:null,cloakTravel:0,cloakStepAge:0});
 e.dolls[index]={id:d.id,...old};
 e.cooldown=CURSED_DOLL.swapCooldown;
 movementSkillEnded(g,"recharge",()=>{e.cooldown*=.75;});
 g.cursedSwapSeq=(g.cursedSwapSeq||0)+1;
 if(Object.values(game.players).some(p=>!p.eliminated&&!p.downed&&!p.hidden&&p.floor===g.floor&&distance(g,p)<=5.4&&sight(g,p,game)))scoreEvent(game,g,"skill");
 return true;
}
export function cursedDollsFor(game,viewer){
 if(!game)return [];
 const state=privateRounds.get(game);
 if(!state)return game.cursedDolls||[];
 const out=[];
 for(const [g,e] of state.owners){
   if(!hunters(game).includes(g)||g.practiceAbsent)continue;
   for(const [index,d] of e.dolls.entries()){
     if(!d)continue;
     if(viewer!==g&&(!viewer||viewer.eliminated||viewer.hidden||viewer.floor!==d.floor||!sight(viewer,d,game)))continue;
     out.push(index===e.swap?.index?{...d,swapRemaining:g.cursedSwapRemaining}:{...d});
   }
 }
 return out;
}

// Bots use the same two controls/authority as human hunters. A current
// visible prey or live acoustic/memory clue is more valuable than a vague
// doll-distance glow. No survivor coordinates are consulted for the decision:
// only the same quantized signal, owned doll location and observed hunt state.
export function botCursedDoll(game,g,visibleTarget=false){
 if(g?.slot!==null||!physicalReady(g)||game.result)return false;
 const state=ensure(game),e=owner(game,g);
 if(state.elapsed<(e.nextBotDecision||0))return false;
 e.nextBotDecision=state.elapsed+1.5;
 const prior=e.botPosition;
 const stuck=prior&&prior.floor===g.floor&&state.elapsed-prior.at<=3.2&&distance(g,prior)<.5;
 e.botPosition={x:g.x,z:g.z,floor:g.floor,at:state.elapsed};
 if(visibleTarget)return false;
 const controls=status(game,g);
 // Leaving a marker requires one legal host action; if the current spot
 // is unsuitable, normal pathfinding continues and the AI retries later.
 const placement=controls.findIndex(s=>s.ready&&!s.placed);
 if(placement>=0)return cursedDollAction(game,g,{index:placement,seq:e.seq+1});
 const following=!!(g.trail?.ttl>0||g.search||(g.noises||[]).some(q=>q.ttl>0));
 // Avoid short same-floor swaps and bouncing to weak signals. These are
 // useful ambush opportunities, not a reason to abandon every patrol.
 const candidates=controls.map((s,index)=>({s,index,d:e.dolls[index]}))
   .filter(({s,d})=>s.ready&&s.placed&&s.signal>=.45&&(d.floor!==g.floor||distance(g,d)>8))
   .sort((a,b)=>b.s.signal-a.s.signal);
 if(!candidates.length)return false;
 if(following){
   // An Expert stalled beside a weak ordinary noise can choose the same
   // very strong owned-doll signal a player sees. Never abandon a direct
   // sighting, quest/exit notice or strong chase for speculative travel.
   const weak=new Set(["walk","storage","heartbeat","fear"]),top=candidates[0];
   const alternative=game.dorm?.profileId==="standard"&&Object.keys(game.players??{}).length===4&&
      !game.partner&&hunterLevel(game,g).rank===3&&stuck&&top.s.signal>=.78&&
      (top.d.floor!==g.floor||distance(g,top.d)>12)&&!g.search&&
      (!g.trail||g.trail.ttl<=0||weak.has(g.trail.kind))&&
      !(g.noises||[]).some(q=>q.ttl>0&&!weak.has(q.kind));
   if(!alternative)return false;
 }
 return cursedDollAction(game,g,{index:candidates[0].index,seq:e.seq+1});
}

export function reduceCursedDollCooldown(game,g,fraction){const e=privateRounds.get(game)?.owners.get(g);if(!e||e.cooldown<=1e-9)return false;e.cooldown*=1-fraction;return true;}
