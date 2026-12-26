// Host-side fear sampling for the ghost's passive perk. The breathing signal
// derives from the same real environmental and witness calculation as the survivor HUD,
// never from a client-reported meter. State is kept off the wire.
import { initialFear, fearConditions, advanceFear } from "./fear.js";
import { emitNoise } from "./hearing.js";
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
