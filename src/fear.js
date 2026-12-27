import {dormPassageAt} from "./dorm-scope.js";
import { fearLossMultiplier } from "./psychologist-rules.js";
import { poweredAt, placeName } from "./dorm-plan.js";
import { repairedPool } from "./dorm-fixtures.js";
import { roomLightOn } from "./map-interactions.js";
import { hospitalPlan } from "./hospital-plan.js";
import { roomLightPool } from "./map-interactions.js";
// Shared fear calculation for local presentation and host-authoritative
// Fear-scent hearing. No movement, damage, quest or battery changes.
// The light estimate follows the same permanent pools
// and circuits as materials.js, not the blind player's grayscale shader,
// a third-person camera, or any private hallucination.
import { circuit, powerLevel } from "./power.js";
import { distance, sight } from "./floor.js";
import { usableLight } from "./inventory.js";
import { onStair } from "./stairs.js";
import { isCloaked } from "./ghost-powers.js";

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const smooth=(lo,hi,v)=>{const t=clamp((v-lo)/(hi-lo),0,1);return t*t*(3-2*t);};
export const FEAR_RULES=Object.freeze({
  delay:15,rise:.004,recover:.008,companionRecover:.004,safeDelay:5,companion:4.5,litPool:.25,
  nearGhost:7,ghostRise:.015,ghostMidRise:.010,ghostFarRise:.005,lastHeartRise:.002,continuousCap:.02,
  witnessRange:7,witnessRise:.08,witnessCooldown:10,maxDelta:.25,
  breathAt:.34,breathInterval:5,captionSeconds:1.65,maxShade:.20,
});
// Preserve the authored distance bands, but blend through short .4m
// transition windows to remove jumps at 2/4/7m. Full strength through
// 2m; 1.0% most of 2–4m; .5% most of 4–7m; zero exactly at 7m.
export function ghostFearRate(d){
 if(!Number.isFinite(d)||d<0||d>=FEAR_RULES.nearGhost)return 0;
 const {ghostRise,ghostMidRise,ghostFarRise}=FEAR_RULES;
 if(d<=2)return ghostRise;
 if(d<2.4)return ghostRise+(ghostMidRise-ghostRise)*smooth(2,2.4,d);
 if(d<=4)return ghostMidRise;
 if(d<4.4)return ghostMidRise+(ghostFarRise-ghostMidRise)*smooth(4,4.4,d);
 if(d<=6.6)return ghostFarRise;
 return ghostFarRise*(1-smooth(6.6,7,d));
}
export const fearDelta=dt=>Number.isFinite(dt)?clamp(dt,0,FEAR_RULES.maxDelta):0;
export function ambientPool(game,p){
 if(game?.dorm&&p){
   if(!poweredAt(game,p)||p.floor===3&&game.dorm.done.includes("unlock"))return .04;
   const r=dormPassageAt(game.dorm,p)?null:placeName(p);
   if(typeof r?.id==="number")return roomLightOn(game,r.id)?.88:.1;
   return Math.max(.04,.76*repairedPool(p,r?.id??null));
 }
 if(game?.hospital&&p){
   const room=hospitalPlan(game.hospital,p.floor)?.rooms.find(r=>Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2);
   if(room&&game.hospital.lights?.[room.code])return .65;
   if(p.floor===13)return .33;
   const dx=p.x-Math.round(p.x/5)*5,dz=p.z-Math.round(p.z/22)*22;
   return (.32+.16*game.installed)/(1+.28*(dx*dx+dz*dz));
 }
 if(!p||![2,3].includes(p.floor)||!Number.isFinite(p.x)||!Number.isFinite(p.z)||onStair(p))return 0;
 const wing=Number(p.x>=7.1),localX=p.x-wing*14.2,lower=Number(p.floor===2);
 const crossing=Math.abs(p.z+9)>=10.6;
 const hall=crossing?1:1-smooth(1.82,2.20,Math.abs(localX));
 const fixture=clamp(Math.floor((1.5-p.z)/7+.5),0,3);
 let dx=localX,dz=p.z-(1.5-7*fixture),dy=3.15-1.57,id=circuit(fixture,p.floor,wing);
 if(crossing){
   dx=p.x-Math.round(p.x/3.55)*3.55;
   dz=12.5-Math.abs(p.z+9);dy=3.08-1.57;
   id=circuit(clamp(Math.floor(p.x/3.55+.5),0,4),p.floor,0);
 }
 const pool=1/(1+(dx*.53)**2+(dy*.44)**2+(dz*.82)**2);
 return Math.max(hall*pool*(powerLevel(game)>=id?1:.06),roomLightPool(game,p));
}
// A private, monotonically increasing witness token, with no actor ID,
// location, or information about unseen attacks sent over the wire.
const witnesses=new WeakMap();
function witnessRound(game){
 let round=witnesses.get(game);
 if(!round)witnesses.set(game,round={elapsed:0,players:new WeakMap()});
 return round;
}
// The private witness clock is real simulation time, independent of
// countdown penalties, client clocks, camera state or slot reuse.
export function tickFearWitnessClock(game,dt){witnessRound(game).elapsed+=fearDelta(dt);}
export function witnessSequence(game,slot){
 const p=game?.players?.[slot];
 if(!p)return 0;
 return witnesses.get(game)?.players.get(p)?.seq??(Number.isSafeInteger(game.fearWitness)?game.fearWitness:0);
}
export function recordFearWitness(game,target){
 const g=game.ghost;
 if(game.result||!g?.active||g.hearts===0||isCloaked(g))return;
 const round=witnessRound(game);
 for(const p of Object.values(game.players)){
   if(p===target||p.eliminated||p.escaped||p.downed||p.hidden||p.hospitalHide||p.camera!=null||p.transit||p.floor!==target.floor||p.floor!==g.floor||
      distance(p,target)>FEAR_RULES.witnessRange||!sight(p,target,game)||!sight(p,g,game))continue;
   const prior=round.players.get(p);
   if(prior&&round.elapsed-prior.at<FEAR_RULES.witnessCooldown-1e-8)continue;
   round.players.set(p,{seq:(prior?.seq||0)+1,at:round.elapsed});
 }
}
// Cheap floor/range prefilters avoid unnecessary wall tests on each
// short host substep. Full environment integration stays at 5Hz.
export function nearbyGhostFearRate(game,p){
 if(!p||p.eliminated||p.downed||p.hidden||p.hospitalHide||p.transit||p.camera!=null)return 0;
 let ghostRate=0;
 for(const g of [game.ghost,game.partner]){
   if(!g?.active||g.hearts===0||g.delay||g.stun||g.obscured||g.transit||isCloaked(g)||p.floor!==g.floor)continue;
   const rate=ghostFearRate(distance(p,g));
   if(rate>ghostRate&&sight(p,g,game))ghostRate=rate;
 }
 return ghostRate;
}
export function fearConditions(game,slot,{light}={}){
 const p=game?.players?.[slot],witness=witnessSequence(game,slot);
 if(!p||p.eliminated||p.escaped||p.downed||p.camera!=null||p.transit||game.result||!Number.isFinite(p.x)||!Number.isFinite(p.z))
   return {eligible:false,lit:false,ambient:false,torch:false,companion:false,nearby:false,ghostRate:0,witness};
 // A hiding place is dark and isolated, not a reset or recovery button.
 if(p.hidden||p.hospitalHide)return {eligible:true,lit:false,ambient:false,torch:false,companion:false,nearby:false,ghostRate:0,lastHeart:p.lives===1,lossMultiplier:fearLossMultiplier(p),witness};
 const torch=!!((light??p.light)&&usableLight(p)),ambient=ambientPool(game,p)>=FEAR_RULES.litPool;
 const companion=Object.entries(game.players).some(([id,q])=>String(id)!==String(slot)&&!q.eliminated&&!q.escaped&&!q.downed&&!q.hidden&&!q.hospitalHide&&!q.transit&&
   q.camera==null&&q.floor===p.floor&&distance(p,q)<=FEAR_RULES.companion&&sight(p,q,game));
 const ghostRate=nearbyGhostFearRate(game,p);
 return {eligible:true,lit:torch||ambient,ambient,torch,companion,nearby:ghostRate>0,ghostRate,lastHeart:p.lives===1,lossMultiplier:fearLossMultiplier(p),witness};
}
export const initialFear=()=>({alone:0,safeTime:0,level:0,breathWait:0,caption:0,witness:0,cause:""});
export function advanceFear(previous,dt,conditions,{paused=false,suppress=false}={}){
 const p=previous||initialFear();
 let {alone=0,safeTime=0,level=0,breathWait=0,caption=0,cause=""}=p;
 const witness=Math.max(p.witness||0,conditions?.witness||0),witnessed=witness>(p.witness||0);
 dt=fearDelta(dt);
 // Paused or excluded gameplay retains accumulated fear and darkness.
 // It never grants recovery or carries a stale witness into a new event.
 if(paused)return {...p,witness,caption:0,breath:false};
 if(suppress||!conditions?.eligible)return {...p,safeTime:0,witness,caption:0,breath:false};
 let breath=false;
 breathWait=Math.max(0,breathWait-dt);caption=Math.max(0,caption-dt);
 // The actual host distinguishes ambient light from the flashlight.
 // Legacy pure callers specifying only 'lit' treat it as ambient.
 const ambient=conditions.ambient??!!conditions.lit,torch=!!conditions.torch,companion=!!conditions.companion;
 const ghostRate=Number.isFinite(conditions.ghostRate)?clamp(conditions.ghostRate,0,FEAR_RULES.ghostRise):conditions.nearby?FEAR_RULES.ghostRise:0;
 const danger=ghostRate>0||witnessed,dark=!ambient&&!torch&&!conditions.lit&&!companion;
 let darkTime=0;
 if(dark){
   darkTime=clamp(Math.max(0,alone+dt-FEAR_RULES.delay)-Math.max(0,alone-FEAR_RULES.delay),0,dt);
   alone=Math.min(FEAR_RULES.delay+1000,alone+dt);
 }
 // Light or a visible companion pauses darkness accumulation; neither
 // toggling the torch nor repeatedly joining a friend resets the delay.
 const protectedPlace=ambient||companion;
 const regenRate=ambient?FEAR_RULES.recover:companion?FEAR_RULES.companionRecover:0;
 let regenTime=0;
 if(protectedPlace&&!danger&&!conditions.recoveryBlocked){
   regenTime=Math.max(0,safeTime+dt-FEAR_RULES.safeDelay)-Math.max(0,safeTime-FEAR_RULES.safeDelay);
   safeTime=Math.min(FEAR_RULES.safeDelay+1,safeTime+dt);
 }else safeTime=0;
 const lastHeart=conditions.lastHeart&&(!protectedPlace||danger)?FEAR_RULES.lastHeartRise:0;
 const baseLoss=Math.min(FEAR_RULES.continuousCap,ghostRate+lastHeart);
 const continuous=baseLoss*(dt-darkTime)+Math.min(FEAR_RULES.continuousCap,baseLoss+FEAR_RULES.rise)*darkTime;
 const lossMultiplier=Number.isFinite(conditions.lossMultiplier)?clamp(conditions.lossMultiplier,0,1):1;
 level+=continuous*lossMultiplier-regenTime*regenRate;
 if(witnessed){level+=FEAR_RULES.witnessRise*lossMultiplier;cause="witness";}
 else if(ghostRate>0)cause="ghost";
 else if(lastHeart>0)cause="heart";
 else if(darkTime>0)cause="dark";
 if(regenTime>0)caption=0;
 level=clamp(level,0,1);
 if((witnessed||ghostRate>0||darkTime>0||lastHeart>0&&!protectedPlace)&&level>=FEAR_RULES.breathAt&&!breathWait){
   breath=true;breathWait=FEAR_RULES.breathInterval;caption=FEAR_RULES.captionSeconds;
 }
 return {alone,safeTime,level,breathWait,caption,witness,cause,breath};
}
export function fearPresentation(state,reduced=false,active=true){
 if(!active||!state)return {opacity:0,caption:"",breath:false};
 return {
   opacity:reduced?0:FEAR_RULES.maxShade*smooth(.18,1,state.level),
   caption:state.caption>0?("หายใจถี่ · "+({witness:"เพื่อนถูกโจมตี",ghost:"ผีอยู่ใกล้",heart:"หัวใจสุดท้าย"}[state.cause]||"อยู่ลำพังในที่มืด")):"",
   breath:!reduced&&!!state.breath,
 };
}
