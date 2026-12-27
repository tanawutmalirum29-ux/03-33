import { poweredAt, placeName } from "./dorm-plan.js";
import { roomLightOn } from "./map-interactions.js";
import { hospitalPlans } from "./hospital-plan.js";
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
  delay:8, rise:.042, recover:.17, companion:4.5, litPool:.25,
  nearGhost:7,ghostRise:.105,lastHeartRise:.022,witnessRange:7,witnessRise:.38,
  breathAt:.34, breathInterval:5, captionSeconds:1.65, maxShade:.20,
});
export function ambientPool(game,p){
 if(game?.dorm&&p){const r=placeName(p);return poweredAt(game,p)&&!(p.floor===3&&game.dorm.done.includes("unlock"))?typeof r?.id==="number"?(roomLightOn(game,r.id)?.88:.1):.76:.04;}
 if(game?.hospital&&p){
   const room=hospitalPlans[p.floor]?.rooms.find(r=>Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2);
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
export function witnessSequence(game,slot){
 const p=game?.players?.[slot];
 if(!p)return 0;
 return witnesses.get(game)?.get(p)??(Number.isSafeInteger(game.fearWitness)?game.fearWitness:0);
}
export function recordFearWitness(game,target){
 const g=game.ghost;
 if(!g.active||isCloaked(g))return;
 let records=witnesses.get(game);
 if(!records)witnesses.set(game,records=new WeakMap());
 for(const p of Object.values(game.players)){
   if(p===target||p.eliminated||p.downed||p.hidden||p.camera!=null||p.floor!==target.floor||
      distance(p,target)>FEAR_RULES.witnessRange||!sight(p,target,game)||!sight(p,g,game))continue;
   records.set(p,(records.get(p)||0)+1);
 }
}
export function fearConditions(game,slot,{light}={}){
 const p=game?.players?.[slot],witness=witnessSequence(game,slot);
 if(!p||p.eliminated||p.escaped||p.downed||p.camera!=null||game.result||!Number.isFinite(p.x)||!Number.isFinite(p.z))
   return {eligible:false,lit:false,companion:false,witness};
 // A hiding place is dark and isolated, not a reset button.
 if(p.hidden||p.hospitalHide)return {eligible:true,lit:false,companion:false,nearby:false,lastHeart:p.lives===1,witness};
 const torch=(light??p.light)&&usableLight(p);
 const companion=Object.entries(game.players).some(([id,q])=>String(id)!==String(slot)&&!q.eliminated&&!q.downed&&!q.hidden&&
   q.camera==null&&distance(p,q)<=FEAR_RULES.companion&&sight(p,q,game));
 const nearby=[game.ghost,game.partner].some(g=>g?.active&&!g.delay&&!g.stun&&!g.obscured&&!isCloaked(g)&&p.floor===g.floor&&distance(p,g)<=FEAR_RULES.nearGhost&&sight(p,g,game));
 return {eligible:true,lit:!!torch||ambientPool(game,p)>=FEAR_RULES.litPool,companion,nearby,lastHeart:p.lives===1,witness};
}
export const initialFear=()=>({alone:0,level:0,breathWait:0,caption:0,witness:0,cause:""});
export function advanceFear(previous,dt,conditions,{paused=false,suppress=false}={}){
 const p=previous||initialFear();
 let {alone,level,breathWait,caption,cause=""}=p;
 const witness=Math.max(p.witness||0,conditions?.witness||0);
 const witnessed=witness>(p.witness||0);
 dt=Number.isFinite(dt)?Math.max(0,dt):0;
 // Consume event IDs in excluded modes, so returning from a camera or
 // paused menu cannot play an old witness shock as a fresh event.
 if(suppress||!conditions?.eligible)return {...initialFear(),witness,breath:false};
 if(paused)return {...p,witness,caption:0,breath:false};
 let breath=false;
 breathWait=Math.max(0,breathWait-dt);caption=Math.max(0,caption-dt);
 const safe=conditions.lit||conditions.companion;
 if(safe)alone=0;
 else{
   const grow=Math.max(0,alone+dt-FEAR_RULES.delay)-Math.max(0,alone-FEAR_RULES.delay);
   alone=Math.min(FEAR_RULES.delay+1/FEAR_RULES.rise,alone+dt);
   level+=grow*FEAR_RULES.rise;
 }
 if(witnessed){level+=FEAR_RULES.witnessRise;cause="witness";}
 if(conditions.nearby){level+=dt*FEAR_RULES.ghostRise;if(!witnessed)cause="ghost";}
 if(conditions.lastHeart&&!safe){level+=dt*FEAR_RULES.lastHeartRise;if(!witnessed&&!conditions.nearby)cause="heart";}
 if(!witnessed&&!conditions.nearby){
   if(safe){level-=dt*FEAR_RULES.recover;caption=0;}
   else if(!conditions.lastHeart&&alone<=FEAR_RULES.delay){level-=dt*.025;}
   else if(!conditions.lastHeart&&caption<=0)cause="dark";
 }
 level=clamp(level,0,1);
 if((witnessed||conditions.nearby||!safe)&&level>=FEAR_RULES.breathAt&&!breathWait){
   breath=true;breathWait=FEAR_RULES.breathInterval;caption=FEAR_RULES.captionSeconds;
 }
 return {alone,level,breathWait,caption,witness,cause,breath};
}
export function fearPresentation(state,reduced=false,active=true){
 if(!active||!state)return {opacity:0,caption:"",breath:false};
 return {
   opacity:reduced?0:FEAR_RULES.maxShade*smooth(.18,1,state.level),
   caption:state.caption>0?("หายใจถี่ · "+({witness:"เพื่อนถูกโจมตี",ghost:"ผีอยู่ใกล้",heart:"หัวใจสุดท้าย"}[state.cause]||"อยู่ลำพังในที่มืด")):"",
   breath:!reduced&&!!state.breath,
 };
}
