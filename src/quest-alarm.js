import {publishQuestFailure,QUEST_COMPLETION_TTL} from "./quest-completion.js";
import {emitNoise} from "./hearing.js";

// Only called after the host accepts a real answer and evaluates it as wrong.
// The noise is anonymous and points at the station, never at a moving player.
export function questAlarm(game,station,slot){
  if(!publishQuestFailure(game,station,slot))return;
  if(game.ghost)emitNoise(game,station,"questFail",{remember:QUEST_COMPLETION_TTL});
}
