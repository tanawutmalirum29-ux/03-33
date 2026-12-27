// One authoritative fear state per survivor, independent of hunter perks.
// Sample real host environment at 5 Hz; never accept client-reported fear.
import { initialFear, fearConditions, advanceFear } from "./fear.js";
import { emitNoise } from "./hearing.js";
import { sanityPercent } from "./sanity-ui.js";
const teamFear=new WeakMap();
export function fearCueFor(game,slot){
 const record=teamFear.get(game)?.states.get(game?.players?.[slot]);
 return record?{seq:record.seq||0,caption:record.caption,cause:record.cause}:null;
}
export function tickTeamSanity(game,dt){
 if(game.result||!Number.isFinite(dt)||dt<=0)return;
 let round=teamFear.get(game);
 if(!round)teamFear.set(game,round={elapsed:0,states:new WeakMap()});
 round.elapsed+=dt;
 if(round.elapsed<.2-1e-9)return;
 const elapsed=round.elapsed;round.elapsed=0;
 const values={},breaths=[];
 for(const [slot,p] of Object.entries(game.players)){
   if(p.eliminated||p.escaped){round.states.delete(p);continue;}
   const prior=round.states.get(p)||initialFear(),conditions=fearConditions(game,slot);
   // In excluded camera/downed states retain actual fear and consume old
   // witness tokens rather than silently resetting to full sanity.
   const next=conditions.eligible?advanceFear(prior,elapsed,conditions):
     {...prior,witness:Math.max(prior.witness||0,conditions.witness||0),caption:0,breath:false};
   next.seq=(prior.seq||0)+Number(!!next.breath);
   round.states.set(p,next);
   values[slot]=sanityPercent(next);
   if(next.breath)breaths.push([slot,p]);
 }
 game.teamSanity=values;
 // The same breath now exists for every hunter; the perk expands radius.
 for(const [slot,p] of breaths)emitNoise(game,p,"fear",{slot});
}
