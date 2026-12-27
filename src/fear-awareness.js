// Host-side fear sampling for the ghost's passive perk. The breathing signal
// derives from the same real environmental and witness calculation as the survivor HUD,
// never from a client-reported meter. State is kept off the wire.
import { initialFear, fearConditions, advanceFear } from "./fear.js";
import { emitNoise } from "./hearing.js";
import { sanityPercent } from "./sanity-ui.js";
const states=new WeakMap();
export function tickFearAwareness(game,dt){
 if(game.ghost.perk!=="fear"||!game.ghost.active||game.result)return;
 let records=states.get(game.ghost);if(!records)states.set(game.ghost,records=new WeakMap());
 for(const [slot,p] of Object.entries(game.players)){
   const next=advanceFear(records.get(p)||initialFear(),dt,fearConditions(game,slot));
   records.set(p,next);
   if(next.breath)emitNoise(game,p,"fear",{slot});
 }
}


// One authoritative team meter per round, sampled at 5 Hz independently
// of the hunters' selected perks. Only the integer percentages are shared.
const teamFear=new WeakMap();
export function tickTeamSanity(game,dt){
 if(game.result)return;
 let round=teamFear.get(game);
 if(!round)teamFear.set(game,round={elapsed:0,states:new WeakMap()});
 round.elapsed+=dt;
 if(round.elapsed<.2-1e-9)return;
 const elapsed=round.elapsed;round.elapsed=0;
 const values={};
 for(const [slot,p] of Object.entries(game.players)){
   if(p.eliminated)continue;
   const next=advanceFear(round.states.get(p)||initialFear(),elapsed,fearConditions(game,slot));
   round.states.set(p,next);
   values[slot]=sanityPercent(next);
 }
 game.teamSanity=values;
}
