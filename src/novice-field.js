import {scoreZoneOwner,scoreZoneEffect} from "./score-system.js";
import {samePhotoDimension,dimensionPoint} from "./world-dimension.js";
// A single host-authoritative ground blessing. The caster does not carry
// it along while moving; each identified hunter is marked once per zone.
import { hunters } from "./hunters.js";
import { sight, distance } from "./floor.js";
import { isCloaked } from "./ghost-powers.js";
import { damageHunter, hunterDead } from "./ghost-health.js";
import { NOVICE_FIELD } from "./novice-rules.js";
export { NOVICE_FIELD } from "./novice-rules.js";
export const noviceUsesLeft=p=>Math.max(0,(p?.noviceCharges??NOVICE_FIELD.soloCharges)-(p?.noviceUses||0));
export function noviceReady(game,p){
 return !!game&&!game.result&&p?.job==="novice"&&!p.eliminated&&!p.downed&&!p.hidden&&p.camera==null&&!p.recharge&&noviceUsesLeft(p)>0&&[p.x,p.z,p.floor].every(Number.isFinite);
}
export function initNovice(game){
 if(Object.values(game.players).some(p=>p.job==="novice")){game.noviceZones=[];game.noviceSeq=0;}
 for(const p of Object.values(game.players))if(p.job==="novice"){
   p.noviceCharges=hunters(game).length===2?NOVICE_FIELD.dualCharges:NOVICE_FIELD.soloCharges;p.noviceUses=0;
 }
}
export function castNoviceField(game,p){
 if(!noviceReady(game,p))return false;
 p.noviceUses=(p.noviceUses||0)+1;
 const zone={...dimensionPoint(p,{}),id:game.noviceSeq=(game.noviceSeq||0)+1,x:p.x,z:p.z,floor:p.floor,remaining:NOVICE_FIELD.duration,hit:[]};
 (game.noviceZones??=[]).push(zone);scoreZoneOwner(game,zone,p);
 return true;
}
export function fieldContains(game,zone,g){
 return !!g?.active&&!hunterDead(g)&&zone.remaining>0&&samePhotoDimension(zone,g)&&zone.floor===g.floor&&
   Math.hypot(zone.x-g.x,zone.z-g.z)<=NOVICE_FIELD.radius&&sight(zone,g,game);
}
export function noviceSlow(game,g){
 return game?.noviceZones?.some(zone=>fieldContains(game,zone,g))?NOVICE_FIELD.slow:1;
}
// The identity is the stable round role (also for anonymous AI). Changing
// controller or respawning cannot make the same hunter take a second hit.
export function applyNoviceField(game,g){
 if(!g?.active||hunterDead(g)||game.result||!game.noviceZones?.length)return false;
 let changed=false;
 const key=g.secondary?1:0;
 for(const zone of game.noviceZones){
   if(zone.hit?.includes(key)||!fieldContains(game,zone,g))continue;
   if(damageHunter(game,g,NOVICE_FIELD.damage)){
     (zone.hit??=[]).push(key);changed=true;scoreZoneEffect(game,zone);
     if(hunterDead(g))break;
   }
 }
 return changed;
}
export function tickNoviceZones(game,dt){
 if(!game.noviceZones?.length)return;
 for(const z of game.noviceZones)z.remaining=Math.max(0,z.remaining-dt);
 game.noviceZones=game.noviceZones.filter(z=>z.remaining>1e-9);
}
export function publicNoviceZones(game,viewer){
 return (game.noviceZones||[]).filter(z=>!viewer||samePhotoDimension(z,viewer)).map(z=>dimensionPoint(z,{id:z.id,x:z.x,z:z.z,floor:z.floor,remaining:z.remaining}));
}
export function noviceBotReady(game,p){
 return noviceReady(game,p)&&hunters(game).some(g=>g.active&&!hunterDead(g)&&!isCloaked(g)&&g.floor===p.floor&&distance(p,g)<=NOVICE_FIELD.radius&&sight(p,g,game));
}
