// Transferable hunter perks. All observations and episode IDs stay host
// private; recipients get only a frozen last-seen silhouette or short cue.
// No input preknowledge, target tracking through walls or elapsed client time.
import {hasMinor} from "./minor-perks.js";
import {photoDimension,samePhotoDimension} from "./world-dimension.js";
const state=new WeakMap(),runnerEpisodes=new WeakMap(),EPS=1e-8;
const get=g=>{if(!state.has(g))state.set(g,{deceptionCD:0,priceCD:0,patienceCD:0,priceEpisodes:new WeakMap(),priceEvidence:new WeakMap()});return state.get(g);};
const at=p=>({x:p.x,z:p.z,floor:p.floor,yaw:p.yaw||0,worldId:photoDimension(p),...(p.v2?{v2:true}:{})});
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const same=(a,b)=>a.floor===b.floor&&samePhotoDimension(a,b);
const active=p=>p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit;
const usable=g=>g?.active&&g.hearts!==0&&!g.stun&&!g.frozen&&!g.delay&&!g.transit&&!g.practiceAbsent;
const episode=g=>g.malphasCharge||g.attack?.charged?"charge:"+g.malphasChargeSeq:g.attack||null;
const visibleNear=(g,p,visible,range)=>usable(g)&&active(p)&&same(g,p)&&gap(g,p)<=range&&visible(g,p);
export function tickMalphasMinor(g,dt){
 const s=state.get(g);if(!s)return;
 for(const k of ["deceptionCD","priceCD","patienceCD"])s[k]=Math.max(0,s[k]-dt);
 for(const k of ["silhouette","notice"]){const q=s[k];if(q&&(q.remaining-=dt)<=EPS)delete s[k];}
 if(g.hearts===0||g.transit||g.practiceAbsent){delete s.deception;delete s.patience;delete s.silhouette;}
 if(g.stun||g.frozen||g.delay){delete s.deception;delete s.patience;}
 if(s.silhouette&&!same(g,s.silhouette))delete s.silhouette;
}
// An episode is opened only by the host's actual windup. Mobility
// evidence is collected around the survivor's real legal movement step,
// below; merely moving a visible ordinary walker cannot arm the perk.
export function observeDeception(game,g,visible){
 if(!hasMinor(g,"perfectDeception")||!usable(g))return;
 const s=get(g),key=episode(g);
 if(s.deception?.key!==key)s.deception={key,seen:new Map(),qualified:false};
}
const deceptionReady=g=>hasMinor(g,"perfectDeception")&&usable(g)&&
 !!(g.malphasCharge||g.attack?.phase==="windup")&&get(g).deceptionCD<=EPS;
export function deceptionMissMultiplier(g,outcome){
 const s=state.get(g),d=s?.deception;
 if(!d)return 1;
 delete s.deception;
 if(outcome!=="miss"||!hasMinor(g,"perfectDeception")||s.deceptionCD>EPS||!d.qualified||d.key!==episode(g))return 1;
 s.deceptionCD=20;s.notice={kind:"deception",remaining:1.8};return .7;
}
// Observe the actual survivor step; the start point must be visible before
// moving, or the new point visible after. A disappearing actor leaves only
// the static position that was genuinely seen.
export function beforePriceMovement(game,p,hunters,visible){
 const owners=hunters.filter(g=>hasMinor(g,"priceOfEscape"));
 const deceivers=hunters.filter(deceptionReady);
 if(!owners.length&&!deceivers.length)return null;
 if(!active(p)||!["raven","guard","runner","kairos"].includes(p.job)){
   for(const g of owners)get(g).priceEvidence.delete(p);
   for(const g of deceivers)get(g).deception?.seen.delete(p);
   return null;
 }
 // Capture the genuine host windup key and visibility BEFORE the
 // survivor moves; a later attack, hidden actor or unrelated skill cannot
 // retroactively earn evidence for a different swing.
 for(const g of deceivers)observeDeception(game,g,visible);
 return {point:at(p),observed:new Set(owners.filter(g=>visibleNear(g,p,visible,6))),owners,
   deceivers:deceivers.map(g=>({g,windup:episode(g),seen:visibleNear(g,p,visible,4)})),
   animation:p.animation,guard:p.guardDash,guardUses:p.guardUses||0,rewind:p.rewindSeq||0,power:p.power||0};
}
function movementEpisode(p,b){
 if(p.job==="raven"){
   const anim=p.animation?.kind==="ravenDodge"?p.animation:b.animation?.kind==="ravenDodge"?b.animation:null;
   return anim;
 }
 if(p.job==="guard"&&(p.guardDash||b.guard||(p.guardUses||0)!==b.guardUses))return "guard:"+(p.guardUses||0);
 if(p.job==="kairos"&&(p.rewindSeq||0)!==b.rewind)return "rewind:"+p.rewindSeq;
 if(p.job==="runner"){
   let r=runnerEpisodes.get(p);
   if(!(p.power>EPS)||!b.power&&p.power>EPS){if(p.power>EPS)r={};else r=null;runnerEpisodes.set(p,r);}
   if(p.power>EPS&&!r){r={};runnerEpisodes.set(p,r);}
   return r;
 }
 return null;
}
export function afterPriceMovement(game,p,b,visible){
 if(!b)return;
 const key=movementEpisode(p,b),q=at(p);
 for(const {g,windup,seen} of b.deceivers||[]){
   const d=get(g).deception;
   if(!d||d.qualified||!deceptionReady(g)||d.key!==windup||episode(g)!==windup)continue;
   const end=visibleNear(g,p,visible,4);
   // Runner must actually be using boosted walking, not crouch movement
   // in the background while its activation timer happens to be active.
   const mobility=key&&!(p.job==="runner"&&p.crouch);
   if(!mobility||!seen&&!end){d.seen.delete(p);continue;}
   let evidence=d.seen.get(p);
   if(!seen||evidence?.key!==key){evidence={key,origin:seen?b.point:q};d.seen.set(p,evidence);}
   // Require genuinely observed net displacement in the SAME movement
   // skill episode. An observed Kairos rewind (actual host sequence change)
   // can leave the floor at the instant of the visible departure; retain
   // no hidden destination or actor coordinates in any recipient frame.
   const rewind=p.job==="kairos"&&(p.rewindSeq||0)!==b.rewind&&seen;
   if((seen&&end||rewind)&&(!same(evidence.origin,q)||gap(evidence.origin,q)>=.24))d.qualified=true;
   if(!end)d.seen.delete(p);
 }
 for(const g of b.owners){
   const s=get(g);
   if(!key||!usable(g)){s.priceEvidence.delete(p);continue;}
   if(s.priceEpisodes.get(p)===key)continue;
   const end=visibleNear(g,p,visible,6),start=b.observed.has(g),last=end?q:start?b.point:null;
   if(!last){s.priceEvidence.delete(p);continue;}
   let evidence=s.priceEvidence.get(p);
   if(!start||evidence?.key!==key){evidence={key,origin:start?b.point:q};s.priceEvidence.set(p,evidence);}
   // Aggregate NET displacement within the witnessed skill episode. A
   // 25ms boosted Runner step is only .114m; several steps can qualify,
   // while jitter, collision oscillation and activation in place cannot.
   if(same(evidence.origin,q)&&gap(evidence.origin,q)<.14){if(!end)s.priceEvidence.delete(p);continue;}
   s.priceEvidence.delete(p);s.priceEpisodes.set(p,key);
   if(s.priceCD>EPS)continue;
   // Deliberately copy authored geometry only. The silhouette has no
   // identity, velocity, current floor or follow link to the survivor.
   s.silhouette={...last,remaining:2.5};s.priceCD=25;
 }
}
function inFront(g,p){const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz);return d>.05&&(Math.sin(g.yaw||0)*dx+Math.cos(g.yaw||0)*dz)/d>.18;}
export function trackDevilPatience(game,g,dt,visible,reduce){
 if(!hasMinor(g,"devilsPatience"))return;
 const s=get(g);
 if(!usable(g)){delete s.patience;return;}
 const range=g.slot==null?5.4:14;
 let c=s.patience,target=c?.target;
 if(!target||!visibleNear(g,target,visible,range)){
   const next=Object.values(game.players).filter(p=>visibleNear(g,p,visible,range)&&inFront(g,p)).sort((a,b)=>gap(g,a)-gap(g,b))[0];
   if(!next){delete s.patience;return;}
   c=s.patience={target:next,head:at(g),tail:at(next),time:0,chase:0,idle:0,used:false};return;
 }
 if(!same(g,c.head)||!same(target,c.tail)){delete s.patience;return;}
 c.time+=dt;if(c.time<1-EPS)return;
 const head=at(g),tail=at(target),elapsed=c.time,dx=head.x-c.head.x,dz=head.z-c.head.z,net=Math.hypot(dx,dz);
 // Net displacement over a wall-clock second, not instantaneous velocity
 // or accumulated wiggling. A stationary collision loop can never qualify.
 const tx=c.tail.x-c.head.x,tz=c.tail.z-c.head.z,dist=Math.hypot(tx,tz);
 const approach=dist>.05?(dx*tx+dz*tz)/dist:0;
 const targetNet=gap(tail,c.tail),closed=dist-gap(head,tail);
 const real=net>=.45*elapsed&&approach>=.15*elapsed&&(targetNet>=.25*elapsed||closed>=.25*elapsed);
 if(real){c.chase+=elapsed;c.idle=0;}
 else {c.chase=0;c.idle+=elapsed;if(c.idle>=2){delete s.patience;return;}}
 c.head=head;c.tail=tail;c.time=0;
 if(!c.used&&c.chase>=20-EPS&&s.patienceCD<=EPS&&reduce(g)){
   c.used=true;s.patienceCD=60;s.notice={kind:"patience",remaining:1.8};
 }
}
export function resetDevilPatience(g){const s=state.get(g);if(s)delete s.patience;}
export function malphasMinorView(game,viewer){
 if(!game||game.result||!viewer?.type||viewer.hearts===0||viewer.practiceAbsent)return null;
 const s=state.get(viewer);if(!s)return null;const out={};
 if(s.silhouette&&same(viewer,s.silhouette)&&hasMinor(viewer,"priceOfEscape"))out.silhouette={...s.silhouette};
 if(s.notice)out.minorNotice={...s.notice};
 return Object.keys(out).length?out:null;
}
