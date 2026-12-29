import {hasMinor} from "./minor-perks.js";
import {echoEntries} from "./osman-world.js";
import {chaseAt} from "./chase-plan.js";
import {wallProjection} from "./roman-wall-geometry.js";
import {samePhotoDimension} from "./world-dimension.js";
import { magicianDecoyEntries,hitMagicianDecoy,magicianInvisible } from "./magician.js";
import { listening } from "./listen-perk.js";
// Authoritative melee state; clients can only request a swing.
import { isCloaked, dashing } from "./ghost-powers.js";
import { distance, sight, together } from "./floor.js";

// Authored reach (2.2/2/2.1 m), with a shared 130-degree total arc.
// Literal metre/degree values avoid rounding artifacts in the HUD.
export const GHOST_ATTACKS=Object.freeze({
 osman:Object.freeze({reach:2.2,angle:130,windup:.40,strike:.15,recovery:1.44,interruptedRecovery:1.6}),
 shadow:Object.freeze({reach:2.1,angle:130,windup:.30,strike:.15,recovery:1.44,interruptedRecovery:1.6}),
 warden:Object.freeze({reach:2.2,angle:130,windup:.40,strike:.15,recovery:1.44,interruptedRecovery:1.6}),
 doll:Object.freeze({reach:2,angle:130,windup:.30,strike:.15,recovery:1.35,interruptedRecovery:1.5}),
 cursedDoll:Object.freeze({reach:2.1,angle:130,windup:.30,strike:.15,recovery:1.35,interruptedRecovery:1.5}),
 blackout:Object.freeze({reach:2.1,angle:130,windup:.25,strike:.15,recovery:1.26,interruptedRecovery:1.4}),
});
export const attackRules=g=>GHOST_ATTACKS[g.type]||GHOST_ATTACKS.warden;
export const ATTACK_WALK_FACTOR=1;
export const HIT_RECOVERY_SECONDS=2.8;
// The loaded dash arm reaches its authored impact after .05s of the .15s swing.
export const DASH_STRIKE_CONTACT=.05;
export const recoveringAttack=g=>g?.attack?.phase==="recovery";
export const hitRecovery=g=>recoveringAttack(g)&&g.attack.outcome==="hit";
export const swinging=g=>g.attack?.phase==="windup"||g.attack?.phase==="strike";
// A shadow hunter may request a melee attack while still in shadow. The
// host reforms first; actual beginAttack still refuses a shadow body.
export const attackIntentReady=g=>!!g&&g.hearts!==0&&!g.vault&&!g.breakWall&&!g.cursedSwapRemaining&&!g.shadowReform&&!g.transit&&!!g.active&&!g.delay&&!g.osmanExitRecovery&&!g.osmanPhoto&&!g.stun&&!g.frozen&&!g.traceAiming&&!g.traceChannel&&!g.attack&&!dashing(g)&&!listening(g)&&!g.wardrobeSearch&&!g.doorPush;
export const attackReady=g=>attackIntentReady(g)&&!g.shadowActive;
export const attackYaw=(g,p)=>Math.atan2(p.x-g.x,p.z-g.z);
// Movement permitted during a committed swing. The AI also uses this
// envelope to estimate whether walking can actually close a future gap.
export function canTrackSwing(g,p,bearing,r){
 const d=distance(g,p);
 if(d<=.95||d>r.reach+.8)return false;
 const alignment=((p.x-g.x)*Math.sin(bearing)+(p.z-g.z)*Math.cos(bearing))/d;
 return alignment>=Math.cos(r.angle*Math.PI/360);
}
// A low sill may be transparent to sight but is solid to a melee strike.
export function meleeBarrierBlocked(game,a,b){
  if(a.floor!==b.floor)return false;
  for(const w of [...(game.romanWalls||[]),...chaseAt(game,a.floor).windows]){
    if(w.floor!==a.floor||b.vault?.wallId===w.id)continue;
    const from=wallProjection(w,a.x,a.z),to=wallProjection(w,b.x,b.z);
    if(!from||!to||from.side*to.side>0||Math.abs(from.side-to.side)<1e-8)continue;
    const t=from.t+(to.t-from.t)*from.side/(from.side-to.side);
    if(t>=-1e-8&&t<=from.length+1e-8)return true;
  }
  return false;
}
export function attackTarget(game,yaw=game.ghost.yaw,visibleOnly=false){
 const g=game.ghost,r=attackRules(g);
 if(g.hearts===0||!Number.isFinite(yaw))return null;
 return [...magicianDecoyEntries(game),...Object.entries(game.players),...echoEntries(game,g).filter(([,p])=>p.echoHearts>0&&!p.echoDowned)].filter(([,p])=>{
   if(!samePhotoDimension(g,p)||visibleOnly&&magicianInvisible(p)||p.vault?.hit||p.eliminated||p.echo!==true&&p.downed||p.hidden||(p.shield&&p.perk!=="adrenaline")||!together(g,p)||distance(g,p)>r.reach||!sight(g,p,game)||meleeBarrierBlocked(game,g,p))return false;
   const dx=p.x-g.x,dz=p.z-g.z,len=Math.hypot(dx,dz);
   return len<.05||(dx*Math.sin(yaw)+dz*Math.cos(yaw))/len>=Math.cos(r.angle*Math.PI/360)-1e-9;
 }).sort(([,a],[,b])=>Number(!!a.shield)-Number(!!b.shield)||distance(g,a)-distance(g,b))[0]||null;
}
// Cosmetic aim/readiness and windup head-tracking must not become an
// invisibility detector for a local host. Physical strikes still use the
// unrestricted attackTarget and can hit a hidden magician by contact.
export const attackPreviewTarget=(game,yaw)=>attackTarget(game,yaw,true);
const cloakAttacks=new WeakSet();
export const cloakAttack=g=>cloakAttacks.has(g);
export function beginAttack(g){
 if(!attackReady(g)||!Number.isFinite(g.yaw))return false;
 cloakAttacks.delete(g);if(isCloaked(g)){cloakAttacks.add(g);g.power=0;}
 g.attack={phase:"windup",remaining:attackRules(g).windup,yaw:g.yaw};
 g.attackSeq=(g.attackSeq||0)+1;
 g.windup=.001;g.victim=null;
 return true;
}
// Dash windup is a single committed attack, not a second tap. The
// dash controller owns the preparation clock and physical travel.
export function beginDashAttack(g){
 if(g.type!=="warden"||!g.dash||g.attack)return false;
 g.attack={phase:"windup",remaining:attackRules(g).windup,yaw:g.dash.yaw,fromDash:true};
 g.attackSeq=(g.attackSeq||0)+1;g.windup=.001;g.victim=null;
 return true;
}
export function dashAttackStrike(g){
 if(!g.attack?.fromDash||g.attack.phase!=="windup")return false;
 g.attack.phase="strike";g.attack.remaining=attackRules(g).strike;
 return true;
}
export function dashAttackMiss(g){
 if(g.attack?.fromDash&&g.attack.phase==="windup"){recover(g,"miss");return true;}
 return false;
}
function recover(g,outcome="interrupted"){
 const r=attackRules(g);
 // Hit and miss cooldowns are 10% shorter; stun interruptions retain
 // their existing independent recovery, and Bloodlust still stacks on misses.
 const duration=outcome==="hit"?HIT_RECOVERY_SECONDS:(outcome==="interrupted"?r.interruptedRecovery:r.recovery)*(outcome==="miss"&&g.perk==="bloodlust"?.75:1)*(outcome==="miss"&&hasMinor(g,"steadyStrike")?.95:1);
 // The authored ghost visual follow-through resumes at the exact contact point,
 // even if a survivor enters the arc late. No change to hit timing/rules.
 const strikeElapsed=outcome==="hit"?Math.max(0,Math.min(r.strike,r.strike-g.attack.remaining)):undefined;
 g.attack={phase:"recovery",outcome,remaining:duration,duration,...(g.attack.fromDash?{fromDash:true}:{}),...(strikeElapsed===undefined?{}:{strikeElapsed})};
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
   const tracked=attackPreviewTarget(game,g.attack.yaw)?.[0];
   g.victim=tracked!=null&&!String(tracked).startsWith("@")?tracked:null;
   if(g.attack.remaining>1e-9)return null;
   g.attack.phase="strike";g.attack.remaining=r.strike;
 }
 // Unlike an ordinary windup (which reaches its contact pose when
 // strike starts), a prepared dash begins the short visible swing at
 // strike start. No health loss before its authored contact instant.
 if(g.attack.fromDash){
   g.attack.remaining=Math.max(0,g.attack.remaining-time);
   if(r.strike-g.attack.remaining+1e-9>=DASH_STRIKE_CONTACT){
     const target=attackTarget(game,g.attack.yaw);
     if(target){if(hitMagicianDecoy(game,target[1])){recover(g,"miss");return null;}recover(g,"hit");return target;}
   }
   if(g.attack.remaining<=1e-9)recover(g,"miss");
   return null;
 }
 const target=attackTarget(game,g.attack.yaw);
 if(target){if(hitMagicianDecoy(game,target[1])){recover(g,"miss");return null;}recover(g,"hit");return target;}
 g.attack.remaining-=time;
 if(g.attack.remaining<=1e-9)recover(g,"miss");
 return null;
}

// Shield and Last Chance are valid contacts but not damaging hits. Keep
// the same ordinary blocked-contact recovery rather than a blood wipe.
export function blockHitRecovery(g){
 if(!hitRecovery(g))return;
 g.attack.outcome="blocked";g.attack.remaining=g.attack.duration=attackRules(g).recovery;
}
