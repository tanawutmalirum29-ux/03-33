// Nox already has the authored room-warp action that a player selects in
// the hospital journal. Choose one public static room from a real cue,
// never inspect occupancy or an unseen survivor to decide where to go.
// Host hospitalWarp still validates the action, landing, time and cooldown.
import {hunterLevel} from "./bot-level.js";
import {hunterSkillLocked} from "./hunter-skill-lock.js";
import {ghostCanSee} from "./hearing.js";
import {hospitalPlan,hospitalClear} from "./hospital-plan.js";
import {hospitalWarp} from "./hospital.js";
import {questMarkers} from "./quest-completion.js";
import {awayFromKnockdown} from "./hunt-tuning.js";
const attempts=new WeakMap();
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const walk=(a,b)=>range(a,b)+Math.abs(a.floor-b.floor)*25;
export function noxBotWarpChoice(game,g,team=[]){
 const rank=hunterLevel(game,g).rank;
 if(rank!==2||g.slot!==null||g.type!=="blackout"||game.hospital?.profileId!=="standard"||Object.keys(game.players).length!==4||game.partner||g.worldId>0||!g.active||hunterSkillLocked(g)||g.delay||g.stun||g.frozen||g.power||g.attack||g.transit||g.warpWait>0||g.traceChannel||g.traceAiming||g.wardrobeSearch||g.listenTime)return null;
 if(team.some(([,p])=>ghostCanSee(g,p,game)))return null;
 const now=game.team.time;if(now<(attempts.get(g)??-Infinity))return null;
 const cues=questMarkers(game,g).filter(q=>q.ttl>2.75&&!q.inactive);
 if(g.trail?.ttl>2.75)cues.push({...g.trail,failed:true});
 const minimum=28;
 const ranked=[];
 for(const cue of cues){
  const direct=walk(g,cue);if(direct<minimum)continue;
  const rooms=hospitalPlan(game.hospital,cue.floor)?.rooms??[];
  for(const room of rooms){
   const q=[room.warp,room.spawn,room.station].find(p=>p&&hospitalClear(p.x,p.z,p.floor,game));
   if(!q||q.floor!==cue.floor||!awayFromKnockdown(game,g,q))continue;
   const d=range(q,cue);if(d<4||d>10)continue;
   const time=1.5+d/4.5,remain=cue.ttl;
   if(time>remain+.5||direct/4.5-time<2.5)continue;
   ranked.push({code:room.code,score:direct/4.5-time+(cue.failed?.8:0),point:{x:q.x,z:q.z,floor:q.floor}});
  }
 }
 return ranked.sort((a,b)=>b.score-a.score||a.code.localeCompare(b.code))[0]??null;
}
export function tryNoxBotWarp(game,g,team){
 const choice=noxBotWarpChoice(game,g,team);if(!choice)return false;
 // One ordinary attempt. A blocked landing does not disclose occupancy
 // or cause a rapid sequence of alternate room probes.
 attempts.set(g,game.team.time+12);
 return hospitalWarp(game,g,"warp:"+choice.code);
}
