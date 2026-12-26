import { listening } from "./listen-perk.js";
// Authoritative melee state; clients can only request a swing.
import { isCloaked, dashing } from "./ghost-powers.js";
import { distance, sight, together } from "./floor.js";

// v0.11.54: authored ranges (2.2/2/2.1 m), retaining 10% wider arc.
// Literal metre/degree values avoid rounding artifacts in the HUD.
export const GHOST_ATTACKS=Object.freeze({
 warden:Object.freeze({reach:2.2,angle:99,windup:.40,strike:.15,recovery:1.44,interruptedRecovery:1.6}),
 doll:Object.freeze({reach:2,angle:82.5,windup:.30,strike:.15,recovery:1.35,interruptedRecovery:1.5}),
 blackout:Object.freeze({reach:2.1,angle:110,windup:.25,strike:.15,recovery:1.26,interruptedRecovery:1.4}),
});
export const attackRules=g=>GHOST_ATTACKS[g.type]||GHOST_ATTACKS.warden;
export const ATTACK_WALK_FACTOR=1;
export const recoveringAttack=g=>g?.attack?.phase==="recovery";
export const hitRecovery=g=>recoveringAttack(g)&&g.attack.outcome==="hit";
export const swinging=g=>g.attack?.phase==="windup"||g.attack?.phase==="strike";
export const attackReady=g=>!g.transit&&!!g.active&&!g.delay&&!g.stun&&!g.frozen&&!g.attack&&!dashing(g)&&!listening(g)&&!g.wardrobeSearch&&!g.doorPush;
export const attackYaw=(g,p)=>Math.atan2(p.x-g.x,p.z-g.z);
export function attackTarget(game,yaw=game.ghost.yaw){
 const g=game.ghost,r=attackRules(g);
 if(!Number.isFinite(yaw))return null;
 return Object.entries(game.players).filter(([,p])=>{
   if(p.eliminated||p.downed||p.hidden||(p.shield&&p.perk!=="adrenaline")||!together(g,p)||distance(g,p)>r.reach||!sight(g,p,game))return false;
   const dx=p.x-g.x,dz=p.z-g.z,len=Math.hypot(dx,dz);
   return len<.05||(dx*Math.sin(yaw)+dz*Math.cos(yaw))/len>=Math.cos(r.angle*Math.PI/360)-1e-9;
 }).sort(([,a],[,b])=>Number(!!a.shield)-Number(!!b.shield)||distance(g,a)-distance(g,b))[0]||null;
}
export function beginAttack(g){
 if(!attackReady(g)||!Number.isFinite(g.yaw))return false;
 if(isCloaked(g))g.power=0;
 g.attack={phase:"windup",remaining:attackRules(g).windup,yaw:g.yaw};
 g.attackSeq=(g.attackSeq||0)+1;
 g.windup=.001;g.victim=null;
 return true;
}
function recover(g,outcome="interrupted"){
 const r=attackRules(g);
 // Hit and miss cooldowns are 10% shorter; stun interruptions retain
 // their existing independent recovery, and Bloodlust still stacks on misses.
 const duration=(outcome==="interrupted"?r.interruptedRecovery:r.recovery)*(outcome==="miss"&&g.perk==="bloodlust"?.75:1);
 // The authored ghost visual follow-through resumes at the exact contact point,
 // even if a survivor enters the arc late. No change to hit timing/rules.
 const strikeElapsed=outcome==="hit"?Math.max(0,Math.min(r.strike,r.strike-g.attack.remaining)):undefined;
 g.attack={phase:"recovery",outcome,remaining:duration,duration,...(strikeElapsed===undefined?{}:{strikeElapsed})};
 g.windup=0;g.victim=null;
}
export function cancelAttack(g){
 if(swinging(g))recover(g);
 else {g.windup=0;g.victim=null;}
}
export function tickAttack(game,dt){
 const g=game.ghost,r=attackRules(g);
 if(!g.attack)return null;
 if(g.attack.phase==="recovery"){
   g.attack.remaining=Math.max(0,g.attack.remaining-dt);
   if(g.attack.remaining<=1e-9)g.attack=null;
   return null;
 }
 if(!g.active||g.stun||g.delay||g.frozen){cancelAttack(g);return null;}
 g.yaw=g.attack.yaw;
 let time=dt;
 if(g.attack.phase==="windup"){
   const used=Math.min(time,g.attack.remaining);
   g.attack.remaining-=used;time-=used;
   g.windup=Math.max(.001,r.windup-g.attack.remaining);
   g.victim=attackTarget(game,g.attack.yaw)?.[0]??null;
   if(g.attack.remaining>1e-9)return null;
   g.attack.phase="strike";g.attack.remaining=r.strike;
 }
 const target=attackTarget(game,g.attack.yaw);
 if(target){recover(g,"hit");return target;}
 g.attack.remaining-=time;
 if(g.attack.remaining<=1e-9)recover(g,"miss");
 return null;
}

// Real captures retain the existing post-catch delay/respawn rules; the wipe
// spans that same time rather than imposing another independent timer.
export function extendHitRecovery(g,seconds){
 if(!hitRecovery(g))return;
 const duration=Math.max(g.attack.remaining,seconds);
 g.attack.duration=g.attack.remaining=duration;
}
