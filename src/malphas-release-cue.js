// The economy frame cadence can be longer than the authored release
// telegraph. Deliver one tiny reliable, recipient-filtered visual cue per
// genuine charged release; never change attack/dodge timing or send a target
// position. Normal snapshots continue on their original sequence/cadence.
import {MALPHAS} from "./malphas-rules.js";
import {actorSight,actorDistance} from "./floor.js";
import {photoDimension,samePhotoDimension} from "./world-dimension.js";
import {playerAim,thirdPersonCamera,freeOrbitCamera,cameraOrigin} from "./player-camera.js";
import {height} from "./stairs.js";
const rounds=new WeakMap(),survivorViews=new WeakMap(),EPS=1e-8;
const clock=game=>game?.team?.time||0;
const live=p=>p?.job&&!p.bot&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit&&p.camera==null;
// Independent shoulder/orbit aiming is not the survivor's body yaw.
// The client submits only its native mode/angles, never a lens position.
// Rebuild the physically swept lens on the host and require both body
// and lens sight plus a conservative 30-degree optical cone. Missing
// camera metadata means no priority cue, not a guess from body facing.
export function rememberMalphasViewer(p,input){
 if(!p||p.bot)return;
 const mode=input?.viewMode,yaw=input?.viewYaw,pitch=input?.viewPitch;
 if([1,3,"free"].includes(mode)&&Number.isFinite(yaw)&&Number.isFinite(pitch))
   survivorViews.set(p,{mode,yaw,pitch:Math.max(-1.24,Math.min(1.24,pitch))});
 else survivorViews.delete(p);
}
export function malphasReleaseCouldSee(game,h,p,camera){
 if(!camera||![1,3,"free"].includes(camera.mode)||![camera.yaw,camera.pitch].every(Number.isFinite)||!live(p)||h?.type!=="malphas"||!h.active||h.hearts===0||h.hidden||h.obscured||h.cloaked||p.floor!==h.floor||!samePhotoDimension(p,h))return false;
 if(actorDistance(game,p,h)>(p.job==="blind"?3.5:6)||!actorSight(game,p,h))return false;
 const aim=playerAim(p,camera.yaw,camera.pitch);
 let eye=aim.eye,dir=aim.direction;
 if(camera.mode!==1){
   const lens=(camera.mode==="free"?freeOrbitCamera:thirdPersonCamera)(game,p,camera.yaw,camera.pitch);
   if(lens?.third){
     const origin=cameraOrigin(lens,p);
     if(!origin||origin.floor!==h.floor||!actorSight(game,origin,h))return false;
     eye=lens.position;dir={x:lens.framing.x-eye.x,y:lens.framing.y-eye.y,z:lens.framing.z-eye.z};
   }
 }
 const delta={x:h.x-eye.x,y:height(h)+1.25-eye.y,z:h.z-eye.z};
 const d=Math.hypot(delta.x,delta.y,delta.z),n=Math.hypot(dir.x,dir.y,dir.z);
 return d<.05||n>EPS&&(delta.x*dir.x+delta.y*dir.y+delta.z*dir.z)/(d*n)>=Math.cos(Math.PI/6);
}
function eligible(game,h,p){
 if(!h?.active||h.hearts===0||h.hidden||h.obscured||h.cloaked||h.stun||h.frozen||h.delay)return false;
 return malphasReleaseCouldSee(game,h,p,survivorViews.get(p));
}
const source=h=>h.secondary?1:0;
const state=game=>{let s=rounds.get(game);if(!s){s={seen:new Map(),last:new Map(),pending:[]};rounds.set(game,s);}return s;};
export function recordMalphasReleaseCue(game,h,dt=0){
 if(!game||game.result||h?.type!=="malphas"||!h.attack?.charged||h.attack.phase!=="strike"||!Number.isSafeInteger(h.attackSeq))return false;
 const s=state(game),id=source(h),seq=h.attackSeq;
 if((s.seen.get(id)||0)>=seq)return false;s.seen.set(id,seq);
 const releaseAt=clock(game),contactAt=releaseAt+Math.max(0,MALPHAS.chargeContact-dt);
 const cue={source:id,seq,floor:h.floor,world:photoDimension(h),releaseAt,contactAt};
 // Eligibility is evaluated at the actual release event (not at packet
 // time, not from a subsequently hidden destination). No actor coordinates,
 // role loadout or survivor identity enter the delivered cue.
 const slots=[];
 for(const [slot,p] of Object.entries(game.players||{}))if(eligible(game,h,p)){
   slots.push(Number(slot));s.last.set(Number(slot),cue);
 }
 if(slots.length)s.pending.push({cue,slots});
 // Solo rounds do not publish through Lobby; bound pending memory anyway.
 if(s.pending.length>4)s.pending.splice(0,s.pending.length-4);
 return true;
}
export function drainMalphasReleaseCues(game){
 const s=rounds.get(game);if(!s)return [];
 const batch=s.pending;s.pending=[];
 if(game.result)return [];
 const now=clock(game);
 return batch.filter(e=>e.cue.contactAt>now-EPS).map(e=>({cue:e.cue,slots:e.slots.filter(slot=>{
   const p=game.players[slot],h=e.cue.source===1?game.partner:game.ghost;
   return h?.type==="malphas"&&h.attackSeq===e.cue.seq&&h.attack?.phase==="strike"&&eligible(game,h,p);
 })})).filter(e=>e.slots.length);
}
export function localMalphasReleaseCue(game,slot){
 const cue=rounds.get(game)?.last.get(Number(slot));
 if(!cue||game.result||clock(game)>=cue.contactAt-EPS)return null;
 const h=cue.source===1?game.partner:game.ghost;
 const p=game.players[slot];
 return h?.attackSeq===cue.seq&&h.attack?.phase==="strike"&&validViewer(game,p,cue)?cue:null;
}
const valid=c=>c&&[0,1].includes(c.source)&&Number.isSafeInteger(c.seq)&&c.seq>0&&Number.isInteger(c.floor)&&Number.isInteger(c.world)&&c.world>=0&&Number.isFinite(c.releaseAt)&&Number.isFinite(c.contactAt)&&c.contactAt>=c.releaseAt&&c.contactAt-c.releaseAt<=MALPHAS.chargeContact+EPS;
function validViewer(game,viewer,c){
 return !!game&&!game.result&&live(viewer)&&viewer.floor===c.floor&&photoDimension(viewer)===c.world;
}
function stale(game,c){
 const h=c.source===1?game?.partner:game?.ghost;
 // A newer complete authoritative snapshot can invalidate a late cue.
 // An older interpolated snapshot must not erase a fresh release edge.
 if(h&&Number.isSafeInteger(h.attackSeq)){
   if(h.attackSeq>c.seq)return true;
   if(h.attackSeq===c.seq&&h.attack?.phase!=="strike")return true;
 }
 return clock(game)>=c.contactAt-EPS;
}
// Pure render-only bridge. A recipient can briefly animate the existing
// visible hunter model before its next complete snapshot. No HUD prompt,
// position/yaw prediction, combat state mutation, or new actor is created.
export function createMalphasCuePresenter(){
 let round=null;const active=new Map(),seen=new Map();
 const hide=()=>active.clear();
 const reset=(r=null)=>{round=r;seen.clear();hide();};
 function accept(message,game,viewer,currentRound,now,camera){
   const c=message?.cue;
   if(message?.type!=="malphas-release"||message.round!==currentRound||!valid(c)||!Number.isFinite(now)||!validViewer(game,viewer,c))return false;
   if(round!==currentRound)reset(currentRound);
   if((seen.get(c.source)||0)>=c.seq)return false;
   seen.set(c.source,c.seq);
   const h=c.source===1?game.partner:game.ghost;
   if(stale(game,c)||!malphasReleaseCouldSee(game,h,viewer,camera))return false;
   active.set(c.source,{cue:c,at:now,until:now+1000*Math.max(0,c.contactAt-c.releaseAt)});
   return true;
 }
 function sync(game,viewer,currentRound,now,camera){
   if(round!==currentRound){reset(currentRound);return false;}
   for(const [id,e] of active){
     const h=id===1?game?.partner:game?.ghost;
     if(!Number.isFinite(now)||now>=e.until||!validViewer(game,viewer,e.cue)||stale(game,e.cue)||
       !malphasReleaseCouldSee(game,h,viewer,camera))active.delete(id);
   }
   return active.size>0;
 }
 function modelState(game,viewer,currentRound,now,camera,id,h){
   sync(game,viewer,currentRound,now,camera);
   const e=active.get(id);
   if(!e||h?.type!=="malphas"||h.stun||h.frozen||h.delay||h.obscured||h.hidden||
     h.floor!==e.cue.floor||photoDimension(h)!==e.cue.world)return h;
   // A complete frame wins immediately. Do not override real attack
   // progress/recovery or change aim, position, movement, or mechanics.
   if(h.attackSeq>=e.cue.seq)return h;
   const elapsed=MALPHAS.chargeContact-(e.cue.contactAt-e.cue.releaseAt)+Math.max(0,now-e.at)/1000;
   return {...h,malphasCharge:null,attack:{phase:"strike",charged:true,remaining:Math.max(0,MALPHAS.chargeStrike-elapsed)}};
 }
 return {accept,sync,modelState,reset,suspend:hide};
}
