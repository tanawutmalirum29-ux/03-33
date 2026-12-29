import {hunterLevel} from "./bot-level.js";
import { photoDimension } from "./world-dimension.js";

import {BASE_SPEED} from "./movement-speeds.js";
export {BASE_SPEED,HUMAN_WALK} from "./movement-speeds.js";

// Difficulty changes decisions and perception. Tracking a clue, stage
// changes and investigation pressure never grant a movement bonus.
export const GHOST_PROFILES=Object.freeze({
 easy:Object.freeze({memory:1.8,soundMemory:1.8,maxSoundMemory:9,patrol:34,scan:5.5}),
 normal:Object.freeze({memory:3.2,soundMemory:3.5,maxSoundMemory:14,patrol:27,scan:3.8}),
 hard:Object.freeze({memory:4.5,soundMemory:5,maxSoundMemory:18,patrol:21,scan:2.3}),
 // Expert remembers an actual sighting longer; does not change sight or hearing range.
 expert:Object.freeze({memory:8,soundMemory:7,maxSoundMemory:20,patrol:18,scan:1.8}),
});
export const ghostProfile=g=>GHOST_PROFILES[g.difficulty]||GHOST_PROFILES.normal;
export const teamHunt=game=>(game.investigation?.teamSize??Object.keys(game.players||{}).length)>1;
export const botSpeed=()=>BASE_SPEED;
export const botChaseSpeed=botSpeed;
export const patrolInterval=game=>teamHunt(game)?ghostProfile(game.ghost).patrol:8;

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

const knockdownSites=new WeakMap(),observedRecoveries=new WeakMap();
const LEAVE_SITE_SECONDS=8,LEAVE_SITE_RADIUS=5;
export function rememberBotKnockdown(game,g,at,slot=null){
 if(g.slot!==null)return;
 const site={x:at.x,z:at.z,floor:at.floor,world:photoDimension(g),until:game.team.time+LEAVE_SITE_SECONDS};
 knockdownSites.set(g,site);
 if(slot==null||!game.selfRevive||hunterLevel(game,g).rank<3||site.world)return;
 let memory=observedRecoveries.get(g);if(!memory){memory=new Map();observedRecoveries.set(g,memory);}
 memory.set(String(slot),{...site,seenAt:game.team.time});
}
// A hunter can see the public roster go from downed to standing. Only
// revisit a nearby STATIC patrol point by the hunter's own actual prior
// knockdown. No current location, self-rescue intent/progress or item is
// read. Never return while the victim is downed, and only once per episode.
export function recoveredSiteChoice(game,g,points,reachable=()=>true){
 if(!game.selfRevive||hunterLevel(game,g).rank!==3||photoDimension(g)||!teamHunt(game))return null;
 const memory=observedRecoveries.get(g);if(!memory)return null;
 const now=game.team.time,candidates=[];
 for(const [slot,site] of memory){
   const status=game.players[slot];
   if(!status||status.eliminated||status.escaped||now-site.seenAt>45){memory.delete(slot);continue;}
   if(status.downed){delete site.recoveredAt;continue;}
   site.recoveredAt??=now;
   if(now<site.until)continue;
   if(now-site.recoveredAt>13){memory.delete(slot);continue;}
   for(const q of points(site.floor)){
     if(!q||q.floor!==site.floor||!awayFromKnockdown(game,g,q))continue;
     const around=Math.hypot(q.x-site.x,q.z-site.z),from=Math.hypot(g.x-q.x,g.z-q.z);
     if(around<1.6||around>9||g.floor===q.floor&&from<3)continue;
     const travel=from+Math.abs(q.floor-g.floor)*16;
     if(travel>64)continue;
     candidates.push({slot,q,cost:travel+Math.abs(around-4)+(now-site.recoveredAt)*1.4});
   }
 }
 candidates.sort((a,b)=>a.cost-b.cost);
 const choice=candidates.slice(0,8).find(({q})=>reachable(q));
 if(!choice)return null;
 memory.delete(choice.slot);
 return choice.q;
}
// For idle patrol selection only; live victims and real standing-survivor
// cues always win, even if they are near the original knockdown point.
export function awayFromKnockdown(game,g,point){
 const site=knockdownSites.get(g);
 return !site||site.until<=game.team.time||site.floor!==point.floor||site.world!==photoDimension(g)||
  Math.hypot(site.x-point.x,site.z-point.z)>=LEAVE_SITE_RADIUS;
}
