import { dormViewLayer } from "./dorm-path.js";

export {displayName,limitNameLength,MAX_NAME_LENGTH,normalizeName} from "./name-text.js";

// Do not alter the visibility/echo system. A label can only accompany an
// already-rendered human teammate and cannot reveal them through a wall.
export function canShowNameTag(game,me,slot,visible,inSight,monitoring=false) {
  if(!game||game.ghost.slot===me||slot===me||monitoring||!visible||!inSight)return false;
  const viewer=game.players[me],target=game.players[slot];
  return !!(viewer?.job&&viewer.job!=="blind"&&!viewer.eliminated&&!viewer.hidden&&target?.job&&!target.eliminated&&!target.hidden&&
   (game.dorm?dormViewLayer(game,viewer,target):viewer.floor===target.floor));
}
