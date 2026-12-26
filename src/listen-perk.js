import { hunterSkillLocked } from "./hunter-skill-lock.js";
// Host-authoritative echoes. A pulse produces anonymous, quantized impact
// markers from actual activity during the current listening session, not a
// stream of live survivor positions. Both floors are scanned, hidden players are not.
import { isHospitalFloor } from "./hospital-plan.js";
import { height } from "./stairs.js";
const scanDistance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,height(a)-height(b));
export const LISTEN=Object.freeze({duration:5,cooldown:35,uses:3,radius:48,interval:.6,memory:.75,hold:.85,grid:.5});
const activities=new WeakMap();
const now=game=>game?.team?.time||0;
const quantize=v=>Math.round(v/LISTEN.grid)*LISTEN.grid;
export function recordListenActivity(game,p,kind){
 if((game?.ghost?.perk!=="listen"&&game?.partner?.perk!=="listen")||!p?.job||p.eliminated||p.downed&&kind!=="movement"||p.hidden||!(isHospitalFloor(p.floor)||(game.dorm?[1,2,3,4]:[2,3]).includes(p.floor))||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
 let entries=activities.get(game);if(!entries)activities.set(game,entries=new WeakMap());
 entries.set(p,{x:p.x,z:p.z,floor:p.floor,at:now(game),kind});
 return true;
}
export const remainingListens=g=>Math.max(0,LISTEN.uses-(g?.listenUses||0));
export const listening=g=>g?.perk==="listen"&&g.listenTime>0;
export function startListen(game){
 const g=game?.ghost;
 if(!g||g.perk!=="listen"||!g.active||hunterSkillLocked(g)||g.traceAiming||g.traceChannel||g.delay||g.stun||g.frozen||g.dash||g.attack||g.perkRecharge||listening(g)||!remainingListens(g))return false;
 g.listenUses=(g.listenUses||0)+1;
 g.listenTime=LISTEN.duration;g.perkRecharge=LISTEN.cooldown;
 g.listenStart=now(game);g.listenNext=0;g.listenMarks=[];
 g.listenOrigin={x:g.x,z:g.z,floor:g.floor};g.listenLead=null;
 g.motion=0;
 return true;
}
export function cancelListen(g,{keepLead=false}={}){
 if(!g||g.perk!=="listen"&&g.listenTime==null)return;
 g.listenTime=0;g.listenMarks=[];delete g.listenOrigin;delete g.listenStart;delete g.listenNext;
 if(!keepLead)delete g.listenLead;
}
export function listenPulse(g){
 if(!listening(g)||!g.listenOrigin)return null;
 const elapsed=Math.max(0,LISTEN.duration-g.listenTime);
 // A short radar wave expands beyond the building and restarts with each discrete sample.
 const radius=Math.min(LISTEN.radius,(elapsed%LISTEN.interval)/LISTEN.interval*LISTEN.radius);
 return {...g.listenOrigin,radius,remaining:g.listenTime};
}
export function tickListen(game,dt){
 const g=game.ghost;if(!listening(g))return false;
 if(g.delay||g.stun||g.frozen||g.dash||g.attack||g.floor!==g.listenOrigin.floor){cancelListen(g);return false;}
 g.listenTime=Math.max(0,g.listenTime-dt);
 if(g.listenTime<=1e-9)g.listenTime=0;
 if(!g.listenTime){
   const lead=g.listenLead;
   cancelListen(g);
   // An AI follows only the sampled impact point, never a live reference.
   if(g.slot===null&&lead){
     g.trail={x:lead.x,z:lead.z,floor:lead.floor,slot:null,ttl:7,budget:7,score:1.1};
     g.search=null;g.roam=null;g.roamClock=0;
   }
   return false;
 }
 g.listenMarks=(g.listenMarks||[]).filter(m=>(m.ttl-=dt)>0);
 g.listenNext-=dt;
 if(g.listenNext>0)return true;
 g.listenNext+=LISTEN.interval;
 const entries=activities.get(game),time=now(game),origin=g.listenOrigin,marks=[];
 for(const p of Object.values(game.players)){
   if(!p.job||p.eliminated||p.hidden||!(isHospitalFloor(p.floor)||(game.dorm?[1,2,3,4]:[2,3]).includes(p.floor)))continue;
   const event=entries?.get(p);
   if(!event||p.downed&&event.kind!=="movement"||event.floor!==p.floor||event.at+1e-9<g.listenStart||time-event.at>LISTEN.memory)continue;
   marks.push({x:quantize(event.x),z:quantize(event.z),floor:event.floor,ttl:LISTEN.hold});
 }
 // A bounded frame of anonymous impacts. No names, slot, motion, or live references.
 marks.sort((a,b)=>scanDistance(origin,a)-scanDistance(origin,b));
 for(const m of marks.slice(0,4)){
   const old=g.listenMarks.find(e=>e.floor===m.floor&&e.x===m.x&&e.z===m.z);
   if(old)old.ttl=LISTEN.hold;else g.listenMarks.push(m);
 }
 g.listenMarks=g.listenMarks.slice(-8);
 if(marks.length)g.listenLead={...marks[0]};
 return true;
}
export function botWantsListen(g,visible){
 if(g.perk!=="listen"||visible)return false;
 const cue=g.heard||g.trail;
 return !!cue&&(isHospitalFloor(cue.floor)||(g.v2?[1,2,3,4]:[2,3]).includes(cue.floor))&&Number.isFinite(cue.x)&&Number.isFinite(cue.z);
}
