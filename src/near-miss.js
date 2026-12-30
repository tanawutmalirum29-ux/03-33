import {hasMinor} from "./minor-perks.js";
import {samePhotoDimension,photoDimension} from "./world-dimension.js";
import {reduceRavenRecovery} from "./raven.js";
import {reduceKairosCooldown} from "./kairos.js";
import {reduceTaskLinkCooldown} from "./task-link.js";
export const NEAR_MISS=Object.freeze({window:.18,minMove:.15,silence:3,closeCooldown:20,vaultWindow:2,vaultReduction:.25,hesitationCooldown:30,comboWindow:45,comboReduction:.20,comboCooldown:60});
const rounds=new WeakMap(),EPS=1e-8;
const clock=g=>g.team?.time||0;
export const nearMissTracking=p=>hasMinor(p,"closeCall")||hasMinor(p,"noHesitation")||hasMinor(p,"beyondInstinct");
const viable=p=>p&&!p.type&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit&&!p.vault&&!p.shield&&p.camera==null&&!p.adrenalinePending;
function state(g,p){let list=rounds.get(g);if(!list){list=new WeakMap;rounds.set(g,list);}let r=list.get(p);if(!r){r={samples:[],events:[],silence:0,closeReady:0,vaultUntil:0,vaultReady:0,comboReady:0};list.set(p,r);}return r;}
export function recordNearMissWalk(g,p,before,at=clock(g)){
 if(!nearMissTracking(p)||!viable(p)||!samePhotoDimension(p,before)||p.floor!==before.floor||Math.hypot(p.x-before.x,p.z-before.z)<EPS)return;
 const r=state(g,p);r.samples=r.samples.filter(q=>at-q.at<=NEAR_MISS.window+EPS);
 r.samples.push({...before,at});
}
export function nearMissPoints(g,p){
 if(!nearMissTracking(p)||!viable(p))return [];
 const r=rounds.get(g)?.get(p);if(!r)return [];
 return r.samples.filter(q=>clock(g)-q.at<=NEAR_MISS.window+EPS&&p.floor===q.floor&&samePhotoDimension(p,q)&&Math.hypot(p.x-q.x,p.z-q.z)>=NEAR_MISS.minMove);
}
function shorten(g,p){
 if(p.job==="raven")return reduceRavenRecovery(g,p,NEAR_MISS.comboReduction);
 if(p.job==="kairos")return reduceKairosCooldown(g,p,NEAR_MISS.comboReduction);
 if(p.job==="engineer")return reduceTaskLinkCooldown(g,p,NEAR_MISS.comboReduction);
 if(p.recharge>EPS){p.recharge*=1-NEAR_MISS.comboReduction;return true;}
 return false;
}
// The combat authority calls this only after a committed, valid hit was
// avoided. Nothing here accepts an input packet, grants immunity, or scores.
export function confirmNearMiss(g,p){
 if(!nearMissTracking(p)||!viable(p))return false;
 const t=clock(g),r=state(g,p);
 // No second payout for another contact sample from the same instant.
 if(r.last!=null&&Math.abs(r.last-t)<EPS)return false;r.last=t;
 r.samples=[];
 if(hasMinor(p,"closeCall")&&t>=r.closeReady-EPS){r.silence=t+NEAR_MISS.silence;r.closeReady=t+NEAR_MISS.closeCooldown;}
 if(hasMinor(p,"noHesitation")&&t>=r.vaultReady-EPS){r.vaultUntil=t+NEAR_MISS.vaultWindow;}
 if(hasMinor(p,"beyondInstinct")){
   r.events=r.events.filter(a=>t-a<=NEAR_MISS.comboWindow+EPS);r.events.push(t);
   if(r.events.length>=2&&t>=r.comboReady-EPS&&shorten(g,p)){r.events=[];r.comboReady=t+NEAR_MISS.comboCooldown;}
   else r.events=r.events.slice(-2);
 }
 return true;
}
export const silentNearMiss=(g,p)=>hasMinor(p,"closeCall")&&(rounds.get(g)?.get(p)?.silence||0)>clock(g)+EPS;
export function nearMissVaultTime(g,p,wall,base,consume=false){
 const r=rounds.get(g)?.get(p),t=clock(g);
 if(!r||!hasMinor(p,"noHesitation")||!wall?.window||r.vaultUntil<=t+EPS||r.vaultReady>t+EPS)return base;
 if(consume){r.vaultUntil=0;r.vaultReady=t+NEAR_MISS.hesitationCooldown;}
 return base*(1-NEAR_MISS.vaultReduction);
}
