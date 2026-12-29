// Host-owned, temporary seal on exactly the physical window just vaulted.
// No new map collision, movement stat or client command; committed vaults
// finish safely. The seal prohibits starting a new crossing in either direction.
import {hasMinor} from "./minor-perks.js";
import {chaseAt} from "./chase-plan.js";
import {actorInMap} from "./world-dimension.js";
export const WINDOW_SEAL=Object.freeze({duration:8,cooldown:45});
const EPS=1e-8;
export const windowSealed=(game,id)=>(game?.windowSeals?.[id]?.remaining||0)>EPS;
export function sealCompletedWindow(game,h,id){
 if(!h||h.job||!hasMinor(h,"windowSeal")||!actorInMap(game,h)||game.result||h.hearts===0||
   (h.windowSealCooldown||0)>EPS||windowSealed(game,id))return false;
 const w=chaseAt(game,h.floor).windows.find(w=>w.id===id);
 if(!w)return false;
 (game.windowSeals??={})[id]={floor:w.floor,remaining:WINDOW_SEAL.duration};
 h.windowSealCooldown=WINDOW_SEAL.cooldown;return true;
}
export function tickWindowSeals(game,dt){
 for(const id in game.windowSeals){
   const row=game.windowSeals[id];row.remaining=Math.max(0,row.remaining-dt);
   if(row.remaining<=EPS)delete game.windowSeals[id];
 }
 if(game.windowSeals&&!Object.keys(game.windowSeals).length)delete game.windowSeals;
}
export function tickWindowSealCooldown(h,dt){
 if(!h?.windowSealCooldown)return;
 h.windowSealCooldown=Math.max(0,h.windowSealCooldown-dt);
 if(h.windowSealCooldown<=EPS)delete h.windowSealCooldown;
}
export const windowSealBoundary=game=>Math.min(Infinity,...Object.values(game?.windowSeals||{}).map(q=>q.remaining).filter(t=>t>EPS));
