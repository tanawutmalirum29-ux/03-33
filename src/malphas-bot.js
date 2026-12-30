// Role-only AI. Charge/release decisions use real sight and observed
// displacement, never a survivor's hidden skill timer, input or destination.
import {hunterLevel} from "./bot-level.js";
import {ghostCanSee} from "./hearing.js";
import {attackRules,attackYaw,meleeBarrierBlocked} from "./ghost-combat.js";
import {motionForecast} from "./bot-pursuit.js";
import {samePhotoDimension} from "./world-dimension.js";
import {MALPHAS,malphasChargeReady,malphasBindReady,malphasBindPreview,malphasMarksFor} from "./malphas.js";
const minds=new WeakMap(),eps=1e-8;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),clock=g=>g.team?.time||0;
const see=(game,g,p)=>p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.echoDowned&&!p.shield&&!p.hidden&&!p.transit&&samePhotoDimension(g,p)&&g.floor===p.floor&&ghostCanSee(g,p,game)&&!meleeBarrierBlocked(game,g,p);
const get=g=>{if(!minds.has(g))minds.set(g,{});return minds.get(g);};
export function malphasBotIntent(game,g,team){
 if(g.type!=="malphas"||g.slot!==null)return null;
 const m=get(g),now=clock(game),level=hunterLevel(game,g),r=attackRules(g);
 const entry=team.filter(([,p])=>see(game,g,p)).sort((a,b)=>gap(g,a[1])-gap(g,b[1]))[0];
 if(!entry){delete m.observed;return g.malphasCharge?{cancel:true}:null;}
 const [id,p]=entry,d=gap(g,p),yaw=attackYaw(g,p);
 if(m.observed?.id!==id||now-m.observed.last>.11)m.observed={id,since:now,last:now};
 else m.observed.last=now;
 if(g.malphasCharge){
   const q=g.malphasCharge;
   if(m.sequence!==g.malphasChargeSeq){
     m.sequence=g.malphasChargeSeq;
     // Deterministic but variable per use; harder bots vary timing rather
     // than gain reach, speed or knowledge of an opponent's cooldown.
     m.hold=[.34,.46,.61,.54][level.rank]+((g.malphasChargeSeq*7+level.rank*3)%5)*[.035,.055,.080,.12][level.rank];
     // Hospital has narrow bends and frequent line-of-sight breaks.
     // Expert uses the shortest plausible wind-up when an opening is
     // visible; a witnessed dodge still delays the release.
     if(game.hospital&&level.rank===3)m.hold=.27+((g.malphasChargeSeq*7)%5)*.035;
     // Against a visibly close Raven, occasionally hold the weapon
     // instead of using the usual short release. This is an observable
     // feint, not knowledge of the dodge charge or its private timing.
     const radial=((p.motionX||0)*(p.x-g.x)+(p.motionZ||0)*(p.z-g.z))/Math.max(.01,d);
     m.feint=!!game.hospital&&level.rank===3&&p.job==="raven"&&d<=2.1&&radial<1.5&&g.malphasChargeSeq%2===1;
     if(m.feint)m.hold=.86+((g.malphasChargeSeq*7)%5)*.065;
     m.dodgeAt=-Infinity;
   }
   // A visible evasive motion is evidence, not the Raven's private
   // perfect-window state. The normal/hard/expert bot may hesitate once.
   if(level.rank>0&&(p.animation?.kind==="ravenDodge"||Math.hypot(p.motionX||0,p.motionZ||0)>5.7)&&gap(g,p)<4)m.dodgeAt=now;
   const recentDodge=now-m.dodgeAt<[0,.12,.20,.26][level.rank];
   const forecast=motionForecast(game,p,MALPHAS.chargeContact*level.lead);
   const releaseBearing=attackYaw(g,forecast);
   const radial=((p.motionX||0)*(p.x-g.x)+(p.motionZ||0)*(p.z-g.z))/Math.max(.01,d);
   // A real player can choose to prolong an ongoing hold as the visible
   // opponent enters reach. Once committed, do not keep extending it.
   if(!m.feint&&game.hospital&&level.rank===3&&p.job==="raven"&&g.malphasChargeSeq%2===1&&d<=2.1&&radial<1.5&&q.elapsed<.7){
     m.feint=true;m.hold=.86+((g.malphasChargeSeq*7)%5)*.065;
   }
   // Do not insist on a feint when the visible runner is plainly
   // leaving contact range. Ordinary short windows still matter.
   const hold=m.feint&&radial>2&&d>1.8?MALPHAS.chargeMin:m.hold;
   const ready=q.elapsed+eps>=Math.max(MALPHAS.chargeMin,hold)&&!recentDodge;
   // Allow the actual attack resolver to decide contact. This only chooses a
   // plausible visible opening; there is no automatic follow/strike correction.
   if(ready&&d<=r.reach+.15&&gap(g,forecast)<=r.reach+.35)return {release:true,yaw:releaseBearing};
   if(q.elapsed>=MALPHAS.chargeMax-.025)return {cancel:true};
   return {yaw,walk:{yaw:yaw-Math.PI,forward:d>1.15?1:0,right:0,crouch:false}};
 }
 if(now-m.observed.since+eps<level.reaction)return null;
 if(malphasChargeReady(g)&&d<=r.reach+.85){
   // Holding slows Malphas below a running survivor. An expert reads
   // visible radial motion before paying that movement cost, rather than
   // raising the weapon at the edge of range and expiring the charge.
   // Nothing reads the opponent's cooldown or changes human controls.
   if(level.rank!==3||!game.dorm&&!game.hospital)return {start:true,yaw};
   if(game.hospital){
     const radial=((p.motionX||0)*(p.x-g.x)+(p.motionZ||0)*(p.z-g.z))/Math.max(.01,d);
     if(d<=1.9||radial<=.8||d<=r.reach+.2&&radial<2.5)return {start:true,yaw};
   }else{
   const dx=p.x-g.x,dz=p.z-g.z;
   const radial=((p.motionX||0)*dx+(p.motionZ||0)*dz)/Math.max(.01,d);
   const forecast=d+Math.max(0,radial-MALPHAS.chargeSpeed)*.8;
   if(radial<=MALPHAS.chargeSpeed-.45||d<=1.8||forecast<=r.reach+.1)return {start:true,yaw};
   }
 }
 if(malphasBindReady(g)&&d>=2.4&&d<=5.4&&now+eps>=(m.probeAt??0)){
   m.probeAt=now+.25;
   const at=motionForecast(game,p,.45*level.lead),range=Math.min(MALPHAS.bindRange,gap(g,at));
   const bearing=attackYaw(g,at),pitch=-Math.atan(1.57/Math.max(.55,range));
   const point=malphasBindPreview(game,g,bearing,pitch);
   if(point&&!malphasMarksFor(game,g).some(q=>gap(q,point)<MALPHAS.bindRadius))return {bind:true,yaw:bearing,pitch};
 }
 return null;
}
