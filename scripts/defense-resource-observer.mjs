// Read-only telemetry from resolved host facts. Never changes AI or votes.
import {activeLight,lightCharge} from "../src/inventory.js";
import {scoreSnapshot} from "../src/score-system.js";
export function observeDefenseResources(game){
 const actors=Object.entries(game.players).map(([slot,p])=>({slot,p,role:p.job,perk:p.perk,seq:p.wardSeq||0,quota:p.lightStunsLeft||0,batteryId:activeLight(p)?.id,battery:lightCharge(activeLight(p)),wardsUsed:0,wardHits:0,lightStops:0,batterySpent:0,paidFrozenSeconds:0}));
 let previousTime=game.team.time;
 function tick(){
  const dt=Math.max(0,game.team.time-previousTime);previousTime=game.team.time;
  for(const r of actors){
   const p=r.p,seq=p.wardSeq||0,quota=p.lightStunsLeft||0,item=activeLight(p),charge=lightCharge(item);
   if(seq>r.seq){r.wardsUsed+=seq-r.seq;if(p.wardHit)r.wardHits++;}
   if(quota<r.quota)r.lightStops+=r.quota-quota;
   if(item?.id===r.batteryId&&item)r.batterySpent+=Math.max(0,r.battery-charge);
   if([game.ghost,game.partner].some(h=>h?.frozen&&String(h.beamOwner)===r.slot))r.paidFrozenSeconds+=dt;
   Object.assign(r,{seq,quota,batteryId:item?.id,battery:charge});
  }
 }
 return {tick,finish(){return actors.map(({p,slot,role,perk,wardsUsed,wardHits,lightStops,batterySpent,paidFrozenSeconds})=>({slot,role,perk,wardsUsed,wardHits,lightStops,batterySpent:+batterySpent.toFixed(3),paidFrozenSeconds:+paidFrozenSeconds.toFixed(3),selfRevives:p.selfRevives||0,...scoreSnapshot(game,p)}));}};
}
