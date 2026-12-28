// One authoritative fear state per survivor. Full environment sampling
// remains at 5Hz; witness time and danger interruption follow host ticks.
import { initialFear, fearConditions, advanceFear, fearDelta, tickFearWitnessClock, witnessSequence, nearbyGhostFearRate } from "./fear.js";
import { emitNoise } from "./hearing.js";
import { hostSanityPercent } from "./sanity-ui.js";
const teamFear=new WeakMap(),SAMPLE=.2;
function roundFor(game){
 let round=teamFear.get(game);
 if(!round)teamFear.set(game,round={elapsed:0,states:new WeakMap(),blocked:new WeakSet(),excluded:new WeakSet()});
 return round;
}
// Adjust the real private authoritative fear record, not its public meter.
// Preserve darkness, witness cooldown and safe dwell across the treatment.
export function restoreTeamSanity(game,p,amount){
 if(!game||game.result||!p||p.eliminated||p.escaped||!Number.isFinite(amount)||amount<=0)return false;
 const slot=Object.keys(game.players??{}).find(id=>game.players[id]===p);if(slot==null)return false;
 const round=roundFor(game),prior=round.states.get(p)||initialFear();
 const next={...prior,level:Math.max(0,prior.level-Math.min(1,amount))};
 round.states.set(p,next);
 (game.teamSanity??={})[slot]=hostSanityPercent(next);
 return true;
}
export function fearCueFor(game,slot){
 const record=teamFear.get(game)?.states.get(game?.players?.[slot]);
 return record?{seq:record.seq||0,caption:record.caption,cause:record.cause}:null;
}
export function tickTeamSanity(game,dt){
 if(game.result||!Number.isFinite(dt)||dt<=0)return;
 const round=roundFor(game);
 const elapsed=fearDelta(dt);
 tickFearWitnessClock(game,elapsed);
 round.elapsed+=elapsed;
 const slices=Math.floor((round.elapsed+1e-9)/SAMPLE);
 round.elapsed=Math.max(0,round.elapsed-slices*SAMPLE);
 const values={...game.teamSanity},breaths=[];
 for(const [slot,p] of Object.entries(game.players)){
   if(p.eliminated||p.escaped){round.states.delete(p);delete values[slot];continue;}
   let prior=round.states.get(p)||initialFear();
   const event=witnessSequence(game,slot)>(prior.witness||0);
   const excluded=!!(p.downed||p.transit||p.camera!=null);
   if(excluded){round.excluded.add(p);round.blocked.add(p);}
   // A real near/visible hunter immediately breaks an active safe
   // dwell, including a brief appearance between samples. For ordinary
   // actors without a safe dwell, no extra LOS query is needed.
   if(prior.safeTime>0&&(excluded||p.hidden||p.hospitalHide||!slices&&nearbyGhostFearRate(game,p)>0)){
     prior={...prior,safeTime:0};round.blocked.add(p);round.states.set(p,prior);
   }
   if(!slices&&!event)continue;
   const conditions=fearConditions(game,slot);
   if(round.excluded.has(p))conditions.eligible=false;
   if(round.blocked.has(p))conditions.recoveryBlocked=true;
   let next=prior,count=0;
   if(!slices&&event){
     next=advanceFear(next,0,conditions);count+=Number(!!next.breath);
     round.blocked.add(p);
   }else{
     for(let i=0;i<slices;i++){
       next=advanceFear(next,SAMPLE,conditions);count+=Number(!!next.breath);
     }
     round.blocked.delete(p);round.excluded.delete(p);
   }
   next.seq=(prior.seq||0)+count;
   round.states.set(p,next);
   values[slot]=hostSanityPercent(next);
   if(count)breaths.push([slot,p]);
 }
 game.teamSanity=values;
 for(const [slot,p] of breaths)emitNoise(game,p,"fear",{slot});
}

// Kairos restores only the host-owned fear level, not witness events,
// sound sequence IDs, safe dwell, or a teammate's sanity.
export function readKairosFear(game,p){
 return roundFor(game).states.get(p)?.level??initialFear().level;
}
export function writeKairosFear(game,p,level){
 if(!Number.isFinite(level)||game.result||p.eliminated||p.escaped)return false;
 const slot=Object.keys(game.players||{}).find(id=>game.players[id]===p);if(slot==null)return false;
 const round=roundFor(game),prior=round.states.get(p)||initialFear();
 const next={...prior,level:Math.max(0,Math.min(1,level)),safeTime:0};
 round.states.set(p,next);(game.teamSanity??={})[slot]=hostSanityPercent(next);return true;
}
