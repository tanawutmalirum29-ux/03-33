// Host-only interruption lock. WeakMap excludes locks and expiry from state snapshots.
// The core owns timing and sets this only after a successful shock.
const locks=new WeakMap();
export function taskLinkLocked(game,p){
  const slot=Object.keys(game.players||{}).find(k=>game.players[k]===p);
  const until=locks.get(game)?.get(slot);
  return Number.isFinite(until)&&until>(game.team?.time??game.elapsedPlay??0);
}
export function lockTaskLinkActor(game,p,seconds=5){
  if(!p)return;
  const slot=Object.keys(game.players||{}).find(k=>game.players[k]===p);if(slot==null)return;
  let group=locks.get(game);if(!group){group=new Map();locks.set(game,group);}
  group.set(slot,(game.team?.time??game.elapsedPlay??0)+seconds);
}

export function clearTaskLinkActorLock(game,p){
  const slot=Object.keys(game.players||{}).find(k=>game.players[k]===p);
  return slot!=null&&!!locks.get(game)?.delete(slot);
}
