import {samePhotoDimension} from "./world-dimension.js";
// The round keeps a stable primary hunter. Scope existing single-hunter
// combat and perception to each actor, preserving host-owned shared state.
export const hunters=game=>game.partner?[game.ghost,game.partner]:[game.ghost];
export function asHunter(game,g,fn){
  if(game.ghost===g)return fn();
  const first=game.ghost;
  game.ghost=g;game.partner=first;
  try{return fn();}
  finally{game.ghost=first;game.partner=g;}
}

// A map pin belongs to the viewer's floor. Browsing a different floor
// never provides remote tracking, even when the host has both actors.
export function hunterAllyPoint(game,viewer,floor=viewer?.floor){
  if(!game?.partner||game.result||!viewer||viewer.hearts===0||viewer.transit||viewer.floor!==floor)return null;
  const ally=viewer===game.ghost?game.partner:viewer===game.partner?game.ghost:null;
  if(!ally||ally.hearts===0||ally.transit||!samePhotoDimension(viewer,ally))return null;
  const at=ally.obscured?ally.allyMapPoint:ally;
  if(!at||at.floor!==floor||!Number.isFinite(at.x)||!Number.isFinite(at.z))return null;
  return {x:at.x,z:at.z,floor};
}
