// QA observer only. Track real host events and public outcomes, never steer.
import {osmanState,photoDimension} from "../src/osman-world.js";
export function observeOsmanCounter(game){
 const windows=[],players=Object.values(game.players),activity=players.map((p,slot)=>({slot,role:p.job,entries:0,exits:0,insideSeconds:0,photoHits:0,photoFalls:0,photoRevives:0,deferredDamage:0,priorWorld:0,seq:0}));
 let previous=game.team.time,lastWorld=null,ownerEntries=0,ownerExits=0,ownerDimension=0;
 return {tick(){
   const now=game.team.time,dt=Math.max(0,now-previous);previous=now;
   const s=osmanState(game),w=s?.world;if(w&&lastWorld!==w.id){
    windows.push({id:w.id,opened:+now.toFixed(3),captures:[...w.echoes.values()].map(e=>({slot:e.slot,hearts:e.hearts,downed:e.downed}))});
    lastWorld=w.id;
   }
   const ow=photoDimension(s?.owner);if(ow!==ownerDimension){if(ow)ownerEntries++;else ownerExits++;ownerDimension=ow;}
   for(const [i,p] of players.entries()){
    const a=activity[i],dimension=photoDimension(p);
    if(dimension!==a.priorWorld){if(dimension)a.entries++;else a.exits++;a.priorWorld=dimension;}
    if(dimension)a.insideSeconds+=dt;
    if(p.osmanNotice?.seq>a.seq){const key={"echo-hit":"photoHits","echo-down":"photoFalls","echo-revived":"photoRevives","echo-damage":"deferredDamage"}[p.osmanNotice.kind];if(key)a[key]++;a.seq=p.osmanNotice.seq;}
   }
 },finish(){return {windows,ownerEntries,ownerExits,players:activity.map(({seq,priorWorld,...a})=>({...a,insideSeconds:+a.insideSeconds.toFixed(3)}))};}};
}
