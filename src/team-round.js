// The friends lobby supplies connected seats and resolved loadouts. A watched
// match supplies only bot seats. Both run the same host rules and clock.
import {newGame,step} from "./game.js";

export function newTeamRound(slots,options){
  return newGame(slots,{...options,rescuePilot:true,selfRevive:options.selfRevive!==false,archiveMode:false,investigation:true,questEnabled:true});
}

const HOST_TICK=.025;
export function advanceRound(game,inputs,dt,afterTick){
  for(let remaining=dt;remaining>1e-9&&!game.result;remaining-=HOST_TICK){
    step(game,inputs,Math.min(HOST_TICK,remaining));
    afterTick?.();
  }
}
