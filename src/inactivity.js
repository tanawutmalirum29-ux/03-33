// Host-owned anti-stall rule. Actual contribution, not idle input or menu
// presence, resets the timer. Only the explicit 3s reveal is sent to hunters.
import {scoreSnapshot} from "./score-system.js";
import {photoDimension,mapDimension} from "./world-dimension.js";
import {practiceSandbox} from "./practice-authority.js";
import {hunterLevel} from "./bot-level.js";
export const INACTIVITY=Object.freeze({seconds:90,warning:15,reveal:3,interval:.25,limit:9});
const states=new WeakMap(),searches=new WeakMap();
const valid=p=>[1,2,3,4,10,11,12,13].includes(p?.floor)&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const eligible=p=>p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.transit&&!photoDimension(p)&&valid(p);
const enabled=game=>!!(game?.dorm||game?.hospital&&game.questEnabled)&&!game.result&&!game.drill&&!practiceSandbox(game)&&mapDimension(game)===0;
const contributionFields=["questPercent","quests","delaySeconds","escapeChase","stop","rescue","heal","exitOpen"];
function facts(game,p){
 const s=scoreSnapshot(game,p),target=p.rescuing!=null?game.players[p.rescuing]:null;
 return {score:contributionFields.reduce((n,k)=>n+(s[k]||0),0),exitId:p.exitPose?.id,exitWork:p.exitPose?.elapsed??0,
  rescueId:p.rescuing,rescueWork:target?.downed?.progress??0};
}
function madeProgress(a,b){
 return b.score>a.score+1e-8||
  b.exitId!=null&&a.exitId===b.exitId&&b.exitWork>a.exitWork+1e-8||
  b.rescueId!=null&&a.rescueId===b.rescueId&&b.rescueWork>a.rescueWork+1e-8;
}
export function tickInactivity(game,dt){
 if(!enabled(game)||!Number.isFinite(dt)||dt<=0)return;
 let s=states.get(game);
 if(!s){s={rows:new Map(),serial:0,sample:0};states.set(game,s);}
 for(const [id,row] of s.rows){row.reveal=Math.max(0,row.reveal-dt);if(!game.players[id])s.rows.delete(id);}
 s.sample+=dt;if(s.sample+1e-8<INACTIVITY.interval)return;
 const elapsed=s.sample;s.sample=0;
 for(const [id,p] of Object.entries(game.players)){
  const f=facts(game,p);let row=s.rows.get(id);
  if(!row){row={idle:0,reveal:0,seq:0,warn:0,facts:f};s.rows.set(id,row);}
  const progress=madeProgress(row.facts,f);row.facts=f;
  if(p.eliminated||p.escaped||p.downed){row.idle=0;row.reveal=0;row.warn=0;continue;}
  if(!eligible(p))continue; // photo/transit pause, not a contribution
  if(progress){row.idle=0;row.warn=0;continue;}
  row.idle+=elapsed;
  if(row.idle+1e-8>=INACTIVITY.seconds){
   row.idle=0;row.warn=0;row.reveal=INACTIVITY.reveal;row.seq=++s.serial;
  }else if(!row.warn&&row.idle+1e-8>=INACTIVITY.seconds-INACTIVITY.warning){
   row.warn=++s.serial;
  }
 }
}
// Recipient only: reveal actual current point for 3s, no owner name, inventory,
// task, hidden countdown, or cross-world exposure. No continuous broadcast.
export function inactivityMarksFor(game,viewer){
 if(!enabled(game)||!viewer?.type||viewer.hearts===0||!viewer.active||photoDimension(viewer))return [];
 const s=states.get(game);if(!s)return [];
 const out=[];
 for(const [id,row] of s.rows){
  const p=game.players[id];if(row.reveal<=1e-8||!eligible(p))continue;
  out.push({seq:row.seq,x:p.x,z:p.z,floor:p.floor,ttl:row.reveal,inactive:true});
 }
 return out.slice(-INACTIVITY.limit);
}
export function inactivityWarningFor(game,slot){
 if(!enabled(game)||!eligible(game.players?.[slot]))return null;
 const row=states.get(game)?.rows.get(String(slot));if(!row)return null;
 if(row.reveal>0)return {seq:row.seq,exposed:true,remaining:Math.ceil(row.reveal)};
 if(row.warn)return {seq:row.warn,exposed:false,remaining:Math.ceil(INACTIVITY.seconds-row.idle)};
 return null;
}
// Local host rendering uses the canonical world; remote viewers already
// receive a recipient-projected frame. Neither path exposes data to survivors.
export function inactivityPresentationMarks(game,viewer){
 if(!viewer?.type||viewer.job||!viewer.active||viewer.hearts===0||photoDimension(viewer)||game?.result)return [];
 if(states.has(game))return inactivityMarksFor(game,viewer);
 return (game?.inactivityMarks??[]).filter(q=>q.inactive&&q.ttl>0&&valid(q)).slice(-INACTIVITY.limit);
}
export function inactivityPresentationWarning(game,slot){
 if(states.has(game))return inactivityWarningFor(game,slot);
 return eligible(game?.players?.[slot])?game?.inactivityWarning??null:null;
}
// Bots can remember a disclosed point once. No live hidden actor lookup
// after disclosure; normal sight, sound and collision still decide pursuit.
export function inactivityPatrolChoice(game,g,reachable=()=>true){
 const rank=hunterLevel(game,g).rank,known=searches.get(g)??{last:0};
 // The expert avoids distant stale clues; keep tested lower-tier
 // behaviour unchanged. Neither rule hides the disclosed point from
 // human participants or changes the real reveal duration.
 const expertHospital=rank===3&&game.hospital?.profileId==="standard";
 const range=q=>Math.hypot(g.x-q.x,g.z-q.z)+Math.abs(g.floor-q.floor)*(expertHospital?22:16);
 const marks=inactivityMarksFor(game,g).filter(q=>q.seq>known.last&&range(q)<=(expertHospital?44:[16,30,50,75][rank])).sort((a,b)=>range(a)-range(b));
 if(!marks.length)return null;
 const choice=marks.find(q=>reachable(q));
 known.last=Math.max(...marks.map(q=>q.seq));searches.set(g,known);
 return choice?{x:choice.x,z:choice.z,floor:choice.floor,...(game.dorm?{v2:true}:{})}:null;
}
