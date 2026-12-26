import { huntPressure } from "./investigation.js";

export const BASE_SPEED=1.52;
export const GHOST_SPRINT=3.65;
export const GHOST_PROFILES=Object.freeze({
 easy:Object.freeze({speed:.76,memory:1.8,soundMemory:1.8,maxSoundMemory:9,patrol:34,chase:1.18}),
 normal:Object.freeze({speed:1,memory:3.2,soundMemory:3.5,maxSoundMemory:14,patrol:27,chase:1.55}),
 hard:Object.freeze({speed:1.28,memory:4.5,soundMemory:5,maxSoundMemory:18,patrol:21,chase:1.75}),
});
export const ghostProfile=g=>GHOST_PROFILES[g.difficulty]||GHOST_PROFILES.normal;
// Balance mobile teams without making the single-survivor round unwinnable.
// Use the initial investigation roster when available (as huntPressure does).
export const teamHunt=game=>(game.investigation?.teamSize??Object.keys(game.players||{}).length)>1;
export function botSpeed(game){
 const base=BASE_SPEED+(game.stage==="search"?0:.14)+(game.stage==="exit"?.14:0);
 const solo=game.investigation?.teamSize===1;
 const relief=solo?({easy:.85,normal:.93,hard:1}[game.ghost.difficulty]||1):1;
 return base*ghostProfile(game.ghost).speed*(1+huntPressure(game))*relief;
}
export const patrolInterval=game=>teamHunt(game)?ghostProfile(game.ghost).patrol:8;
export function botChaseSpeed(game){
 const g=game.ghost,base=botSpeed(game);
 // No live position is consulted here: only the host's confirmed remembered
 // sight/sound clue. Quiet patrol and human-controlled ghosts retain their pace.
 return teamHunt(game)&&g.slot===null&&g.trail&&!g.search
  ?Math.min(GHOST_SPRINT,base*ghostProfile(g).chase):base;
}
