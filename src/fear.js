// Local presentation only: no host state, AI hearing, input, damage, quest
// or battery changes. The light estimate follows the same permanent pools
// and circuits as materials.js, not the blind player's grayscale shader,
// a third-person camera, or any private hallucination.
import { circuit, powerLevel } from "./power.js";
import { distance, sight } from "./floor.js";
import { usableLight } from "./inventory.js";
import { dark } from "./abilities.js";
import { onStair } from "./stairs.js";

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const smooth=(lo,hi,v)=>{const t=clamp((v-lo)/(hi-lo),0,1);return t*t*(3-2*t);};
export const FEAR_RULES=Object.freeze({
  delay:8, rise:.042, recover:.17, companion:4.5, litPool:.25,
  breathAt:.34, breathInterval:5, captionSeconds:1.65, maxShade:.20,
});
export function ambientPool(game,p){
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
 return hall*pool*(powerLevel(game)>=id?1:.06);
}
export function fearConditions(game,slot,{light}={}){
 const p=game?.players?.[slot];
 if(!p||p.eliminated||p.downed||p.hidden||p.camera!=null||game.result||!Number.isFinite(p.x)||!Number.isFinite(p.z))
   return {eligible:false,lit:false,companion:false};
 // The local view may be one frame ahead of the network torch snapshot;
 // it still requires a real, usable battery and respects Blackout.
 const torch=(light??p.light)&&usableLight(p)&&!dark(game.ghost,p,game);
 const companion=Object.entries(game.players).some(([id,q])=>String(id)!==String(slot)&&!q.eliminated&&!q.hidden&&
   q.camera==null&&distance(p,q)<=FEAR_RULES.companion&&sight(p,q,game));
 return {eligible:true,lit:!!torch||ambientPool(game,p)>=FEAR_RULES.litPool,companion};
}
export const initialFear=()=>({alone:0,level:0,breathWait:0,caption:0});
export function advanceFear(previous,dt,conditions,{paused=false,suppress=false}={}){
 const p=previous||initialFear();
 let {alone,level,breathWait,caption}=p;
 dt=Number.isFinite(dt)?Math.max(0,dt):0;
 // Pause is not time spent in a dark room. Excluded modes reset, so neither
 // a CCTV feed, wardrobe spirit nor spectating inherits a stale breath.
 if(suppress||!conditions?.eligible)return {...initialFear(),breath:false};
 if(paused)return {...p,caption:0,breath:false};
 let breath=false;
 breathWait=Math.max(0,breathWait-dt);caption=Math.max(0,caption-dt);
 if(conditions.lit||conditions.companion){
   alone=0;level=Math.max(0,level-dt*FEAR_RULES.recover);
   // A safe state stops future breath cues immediately; do not override
   // current warnings with stale fear captions.
   caption=0;
 }else{
   const grow=Math.max(0,alone+dt-FEAR_RULES.delay)-Math.max(0,alone-FEAR_RULES.delay);
   alone=Math.min(FEAR_RULES.delay+1/FEAR_RULES.rise,alone+dt);
   level=Math.min(1,level+grow*FEAR_RULES.rise);
   if(level>=FEAR_RULES.breathAt&&!breathWait){
     breath=true;breathWait=FEAR_RULES.breathInterval;caption=FEAR_RULES.captionSeconds;
   }
 }
 return {alone,level,breathWait,caption,breath};
}
export function fearPresentation(state,reduced=false,active=true){
 if(!active||!state)return {opacity:0,caption:"",breath:false};
 return {
   opacity:reduced?0:FEAR_RULES.maxShade*smooth(.18,1,state.level),
   caption:state.caption>0?"หายใจถี่ · อยู่ลำพังในที่มืด":"",
   breath:!reduced&&!!state.breath,
 };
}
