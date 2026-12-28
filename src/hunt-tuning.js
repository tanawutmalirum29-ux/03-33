import { huntPressure } from "./investigation.js";
import { photoDimension } from "./world-dimension.js";

// Ordinary movement: every ghost is faster than a human in the same mode.
// Slows, stuns, committed attacks, temporary career/perk boosts and
// obstacles remain explicit counterplay rather than hidden speed cheats.
import {BASE_SPEED,HUMAN_WALK,GHOST_SPRINT,WALK_SCALE} from "./movement-speeds.js";
export {BASE_SPEED,HUMAN_WALK,HUMAN_SPRINT,GHOST_SPRINT} from "./movement-speeds.js";
export const GHOST_PROFILES=Object.freeze({
 easy:Object.freeze({speed:.85,memory:1.8,soundMemory:1.8,maxSoundMemory:9,patrol:34,chase:5.08,scan:5.5}),
 normal:Object.freeze({speed:1,memory:3.2,soundMemory:3.5,maxSoundMemory:14,patrol:27,chase:5.43,scan:3.8}),
 hard:Object.freeze({speed:1.11,memory:4.5,soundMemory:5,maxSoundMemory:18,patrol:21,chase:5.8,scan:2.3}),
});
export const ghostProfile=g=>GHOST_PROFILES[g.difficulty]||GHOST_PROFILES.normal;
export const teamHunt=game=>(game.investigation?.teamSize??Object.keys(game.players||{}).length)>1;
export function botSpeed(game){
 const base=BASE_SPEED+WALK_SCALE*((game.stage==="search"?0:.12)+(game.stage==="exit"?.12:0));
 return Math.max(HUMAN_WALK+.15*WALK_SCALE,Math.min(4.35*WALK_SCALE,base*ghostProfile(game.ghost).speed*(1+huntPressure(game))));
}
export const patrolInterval=game=>teamHunt(game)?ghostProfile(game.ghost).patrol:8;
export function botChaseSpeed(game){
 const g=game.ghost,base=botSpeed(game);
 // Both solo and multiplayer use the same chase rule. The ghost may run
 // toward a real remembered cue, not live coordinates through a wall.
 return g.slot===null&&g.trail&&!g.search
  ?Math.min(GHOST_SPRINT,Math.max(ghostProfile(g).chase,base+.2)):base;
}

// A patrol on a one-wing map otherwise crosses the same corridor again
// almost immediately. Look around at the destination before departing.
// Sighting, sound, other active goals and player controls always take priority.
// The steering memory stays on the host, outside public snapshots.
const inspections=new WeakMap();
export function inspectCompactRoom(game,dt,arrived,goal){
 const g=game.ghost;
 if((game.hospital??game.dorm)?.profileId!=="compact"||g.slot!=null)return false;
 if(goal||g.trail||!g.roam||!arrived){inspections.delete(g);return false;}
 let scan=inspections.get(g);
 if(scan?.point!==g.roam){
  scan={point:g.roam,seconds:0};
  inspections.set(g,scan);
 }
 const duration=ghostProfile(g).scan*2;
 if(scan.seconds>=duration)return false;
 const slice=Math.min(dt,duration-scan.seconds);
 scan.seconds+=slice;
 g.yaw+=slice*Math.PI*2/duration;
 return true;
}

// Autonomous hunters do not use a downed survivor's noises as a chase
// destination. The underlying cue can still be audible for a human hunter.
export function botCanFollowCue(game,cue){
 const id=cue?.sourceSlot??cue?.slot;
 const survivor=id==null?null:game?.players?.[id];
 return !!cue&&(!survivor||(!survivor.downed&&!survivor.eliminated&&!survivor.escaped));
}

const knockdownSites=new WeakMap();
const LEAVE_SITE_SECONDS=8,LEAVE_SITE_RADIUS=5;
export function rememberBotKnockdown(game,g,at){
 if(g.slot!==null)return;
 knockdownSites.set(g,{x:at.x,z:at.z,floor:at.floor,world:photoDimension(g),until:game.team.time+LEAVE_SITE_SECONDS});
}
// For idle patrol selection only; live victims and real standing-survivor
// cues always win, even if they are near the original knockdown point.
export function awayFromKnockdown(game,g,point){
 const site=knockdownSites.get(g);
 return !site||site.until<=game.team.time||site.floor!==point.floor||site.world!==photoDimension(g)||
  Math.hypot(site.x-point.x,site.z-point.z)>=LEAVE_SITE_RADIUS;
}
