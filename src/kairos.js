import {isCloaked} from "./ghost-powers.js";
import {distance,sight,clear,locationLabel} from "./floor.js";
import {onStair} from "./stairs.js";
import {hospitalStairAt,hospitalLiftDoorBlocks} from "./hospital-plan.js";
import {photoDimension,samePhotoDimension,dimensionMapFor} from "./world-dimension.js";
import {cctvUnlocked} from "./power.js";
import {humanCooldownMultiplier} from "./survivor-perks.js";
import {readKairosFear,writeKairosFear} from "./fear-awareness.js";
import {hunters} from "./hunters.js";
import {actorDistance,actorSight} from "./floor.js";
import {HUNTER_VISUAL_RANGE} from "./hunter-vision-range.js";
import {survivorLevel} from "./bot-level.js";
import {attackRules} from "./ghost-combat.js";

import {KAIROS} from "./kairos-rules.js";
export {KAIROS} from "./kairos-rules.js";
const records=new WeakMap(),EPS=1e-8;
const clock=g=>g?.team?.time||0;
const personal=(g,p)=>records.get(g)?.get(p);
const slotOf=(g,p)=>Object.keys(g.players||{}).find(id=>g.players[id]===p);
const remaining=(g,r)=>Math.max(0,(r?.anchor?.expires||0)-clock(g));
const cooldown=(g,r)=>Math.max(0,(r?.cooldownUntil||0)-clock(g));
const alive=p=>p?.job==="kairos"&&!p.eliminated&&!p.escaped&&!p.downed&&!p.adrenalinePending&&!p.vault?.hit&&p.lives>0;
const free=p=>alive(p)&&!p.hidden&&!p.hospitalHide&&!p.transit&&!p.vault&&!p.guardDash&&!p.guardDaze&&p.camera==null&&!p.firstAidPose&&!p.rescuing&&!p.exitPose&&!p.questPose&&!p.work&&!p.repair;
function record(g,p){
 let list=records.get(g);if(!list){list=new Map();records.set(g,list);}
 let r=list.get(p);if(!r){r={seq:0,cooldownUntil:0};list.set(p,r);}return r;
}
const point=p=>({x:p.x,z:p.z,floor:p.floor,yaw:p.yaw,pitch:p.pitch||0,worldId:photoDimension(p),...(p.v2?{v2:true}:{})});
const flat=p=>!onStair(p)&&!hospitalStairAt(p);
const legal=(g,p)=>[p.x,p.z,p.floor].every(Number.isFinite)&&flat(p)&&clear(p.x,p.z,p.floor,g.stage!=="search",cctvUnlocked(g),g);
const visible=(g,v,p)=>!!v&&!v.eliminated&&!v.escaped&&!v.hidden&&!v.hospitalHide&&samePhotoDimension(v,p)&&v.floor===p.floor&&actorDistance(g,v,p)<=HUNTER_VISUAL_RANGE&&actorSight(g,v,p);
const expiry=(g,r)=>{if(r?.anchor&&remaining(g,r)<=EPS){const deadline=r.anchor.expires;r.anchor=null;r.cooldownUntil=deadline+r.duration;r.event={seq:++r.seq,kind:"expired",at:deadline};return true;}return false;};
function close(g,p,r,kind){r.anchor=null;r.cooldownUntil=clock(g)+r.duration;r.event={seq:++r.seq,kind,at:clock(g)};}
export function cancelKairos(g,p,kind="cancelled"){
 const r=personal(g,p);if(!r?.anchor)return false;
 if(expiry(g,r))return true;close(g,p,r,kind);return true;
}
export function resetKairos(g,p){records.get(g)?.delete(p);}
export function tickKairos(g){
 const list=records.get(g);if(!list)return;
 if(g.result){list.clear();return;}
 for(const [p,r] of list){
  if(slotOf(g,p)==null){list.delete(p);continue;}
  if(expiry(g,r))continue;
  if(r.anchor&&(!alive(p)||photoDimension(p)!==r.anchor.worldId||
     (p.downCount||0)!==r.anchor.downCount))close(g,p,r,"cancelled");
  if(r.effect&&clock(g)-r.effect.at>0.8)delete r.effect;
 }
}
export function kairosCanPress(g,p){
 if(!g||g.result||!free(p)||!Number.isFinite(p.yaw))return false;
 const r=personal(g,p),status=g.kairos?.own;
 if(r?.anchor)return remaining(g,r)>EPS&&photoDimension(p)===r.anchor.worldId;
 if(status?.remaining>EPS)return true; // projected client readiness; host rechecks all geometry
 if(cooldown(g,r)>EPS||(status?.cooldown||0)>EPS||(p.recharge||0)>EPS)return false;
 return legal(dimensionMapFor(g,p),p);
}
function safeDestination(g,a){
 if(legal(g,a))return a;
 // Fallback is confined to the original floor, world and same named room,
 // and cannot leave through a newly locked door or cross a static wall.
 for(const radius of [.35,.55,.75,KAIROS.fallback])for(let i=0;i<16;i++){
  const angle=i*Math.PI/8,q={...a,x:a.x+Math.cos(angle)*radius,z:a.z+Math.sin(angle)*radius};
  if(legal(g,q)&&locationLabel(q,g)===a.room&&sight(q,a,g)&&!(g.hospital&&hospitalLiftDoorBlocks(g,q,a)))return q;
 }
 return null;
}
export function pressKairos(g,p,hooks={}){
 if(slotOf(g,p)==null||!kairosCanPress(g,p))return false;
 const r=record(g,p),map=dimensionMapFor(g,p);
 if(!r.anchor){
  r.duration=KAIROS.cooldown*humanCooldownMultiplier(p);
  r.anchor={...point(p),room:locationLabel(p,map),lives:p.lives,injuryTime:Math.max(0,p.injuryTime||0),
    guardDaze:Math.max(0,p.guardDaze||0),fear:readKairosFear(g,p),downCount:p.downCount||0,expires:clock(g)+KAIROS.duration};
  r.event={seq:++r.seq,kind:"armed",at:clock(g)};
  hooks.onArm?.(p);return "armed";
 }
 const a=r.anchor;
 if(!alive(p)||a.downCount!==(p.downCount||0)||a.worldId!==photoDimension(p)){close(g,p,r,"cancelled");return false;}
 const dest=safeDestination(map,a);if(!dest){close(g,p,r,"blocked");return "blocked";}
 const from=point(p),oldLives=p.lives,oldFear=readKairosFear(g,p);
 hooks.beforeRewind?.(p);
 // Only the actor's body state is restored. No whole-object assignment:
 // inventory, scores, progress, hit sequence, perks and world stay current.
 Object.assign(p,{x:dest.x,z:dest.z,floor:dest.floor,yaw:a.yaw,pitch:a.pitch,lives:a.lives,
   motion:0,motionX:0,motionZ:0,running:false,crouch:false,shield:0,rewindSeq:(p.rewindSeq||0)+1,animation:null});
 delete p.rescueShield;
 if(a.injuryTime>EPS)p.injuryTime=a.injuryTime;else delete p.injuryTime;
 if(a.guardDaze>EPS)p.guardDaze=a.guardDaze;else delete p.guardDaze;
 writeKairosFear(g,p,a.fear);
 close(g,p,r,"rewound");
 r.effect={seq:r.seq,at:clock(g),from,to:point(p)};
 hooks.onRewind?.(p,{healed:p.lives>oldLives,distance:from.floor===dest.floor?Math.hypot(from.x-dest.x,from.z-dest.z):Infinity,calmer:oldFear>a.fear});
 return "rewound";
}
// Only physical, visible traces are sent to other actors. Anchor health,
// position outside sight, original fear and private event are host-only.
export function kairosView(g,viewer,{authoritative=false}={}){
 if(!g||g.result||!viewer)return null;
 if(!authoritative&&g.kairos)return g.kairos;
 const list=records.get(g),markers=[],effects=[];
 const my=personal(g,viewer);
 if(list)for(const [p,r] of list){
  const a=r.anchor,id=slotOf(g,p);
  if(a&&id!=null&&remaining(g,r)>EPS&&alive(p)&&samePhotoDimension(p,a)&&(p===viewer?viewer.floor===a.floor:visible(g,viewer,a)))
   markers.push({id,x:a.x,z:a.z,floor:a.floor,yaw:a.yaw,worldId:a.worldId,remaining:remaining(g,r)});
  const fx=r.effect;
  if(fx&&id!=null&&clock(g)-fx.at<.8){
   for(const [side,q] of [["from",fx.from],["to",fx.to]])
    if(samePhotoDimension(viewer,q)&&viewer.floor===q.floor&&(p===viewer||visible(g,viewer,q)))effects.push({id,seq:fx.seq,side,x:q.x,z:q.z,floor:q.floor,worldId:q.worldId,age:Math.max(0,clock(g)-fx.at)});
  }
 }
 const own=viewer.job==="kairos"?{remaining:remaining(g,my),cooldown:cooldown(g,my),event:my?.event||null}:null;
 return own||markers.length||effects.length?{...(own?{own}:{}),markers,effects}:null;
}
export function kairosBotReady(g,p,input){
 if(!p.bot||!input||input.use||input.ward||input.drop||!kairosCanPress(g,p))return false;
 const r=personal(g,p),near=hunters(g).filter(h=>h.active&&!h.delay&&h.hearts!==0&&!isCloaked(h)&&samePhotoDimension(h,p)&&distance(h,p)<7&&sight(h,p,g));
 if(!r?.anchor)return near.length>0&&p.lives>=2;
 const a=r.anchor,ttl=remaining(g,r);
 if(survivorLevel(g).rank===3){
   const unsafe=near.some(h=>h.floor===a.floor&&Math.hypot(h.x-a.x,h.z-a.z)<attackRules(h).reach+1.1&&sight(h,a,g));
   const clearReturn=!unsafe&&near.every(h=>h.floor!==a.floor||Math.hypot(h.x-a.x,h.z-a.z)>distance(h,p)+1.2);
   if(p.lives<a.lives){
     // A real first-hit shield is ours to use. Wait briefly if a visible
     // pursuer is still on the anchor, rather than rewind into the melee.
     if(unsafe&&p.shield>.3&&ttl>.4)return false;
     return true;
   }
   // Preempt the actual visible windup with the legitimate second press;
   // no automatic revive, no extra charge and no unseen hunter position.
   const imminent=near.some(h=>h.attack?.phase==="windup"&&distance(h,p)<attackRules(h).reach+.6);
   if(imminent&&clearReturn&&(a.floor!==p.floor||Math.hypot(p.x-a.x,p.z-a.z)>2.5))return true;
 }
 if(p.lives<a.lives)return true;
 return ttl<1.2&&near.some(h=>distance(h,p)<3)&&Math.hypot(p.x-a.x,p.z-a.z)>5;
}

export function reduceKairosCooldown(g,p,fraction){
 const r=personal(g,p),t=cooldown(g,r);if(!r||r.anchor||t<=EPS)return false;
 r.cooldownUntil=clock(g)+t*(1-fraction);return true;
}
