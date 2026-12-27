import {therapySilent} from "./psychologist-rules.js";
import {publishQuestFailure,QUEST_COMPLETION_TTL} from "./quest-completion.js";
import {emitNoise} from "./hearing.js";

// Only called after the host accepts a real answer and evaluates it as wrong.
// The noise is anonymous and points at the station, never at a moving player.
export function questAlarm(game,station,slot){
  const quiet=therapySilent(game.players?.[slot],"questFail");
  if(!publishQuestFailure(game,station,slot,QUEST_COMPLETION_TTL,quiet))return;
  if(game.ghost)emitNoise(game,station,"questFail",{sourceSlot:slot,remember:QUEST_COMPLETION_TTL});
}
