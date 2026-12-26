import {hunterSkillLocked} from "./hunter-skill-lock.js";
import {recommendationObjectives,target,tasks} from "./dorm-quests.js";
import {desk,panel,radio,exit,clear} from "./floor.js";
import {locker,storageFor} from "./storage.js";
import {pendingClue,nextValve} from "./investigation.js";
import {archiveRequired} from "./archive.js";
import {cctvUnlocked} from "./power.js";
import {height,onStair} from "./stairs.js";
import {hunters} from "./hunters.js";
import {clearBeamCharge} from "./light-rules.js";

import {TRACE,remainingTraces,traceReady,traceLive,cancelTrace,sanitizeTraceCommands} from "./trace-state.js";
export {TRACE,remainingTraces,traceReady,cancelTrace} from "./trace-state.js";
const validNumber=n=>Number.isFinite(n);
const providers=new Map();
// Future map integration uses this explicit adapter. A missing provider
// exposes no destinations. The current main has no hospital dependency.
export function registerTraceMap(map,provider){providers.set(map,provider);}
const providerFor=game=>game.hospital?providers.get("hospital"):null;
function safe(game,p){
 if(!p||![p.x,p.z,p.floor].every(validNumber))return false;
 if(game.hospital)return !!providerFor(game)?.safe(game,p);
 if(!(game.dorm?[1,2,3,4]:[2,3]).includes(p.floor)||onStair(p))return false;
 return clear(p.x,p.z,p.floor,game.stage!=="search",cctvUnlocked(game),game);
}
function staticRows(game){
 if(game.result)return [];
 if(game.hospital)return providerFor(game)?.stations(game)||[];
 if(game.dorm)return recommendationObjectives(game).map(id=>{
   const q=target(game,id);
   return q&&{id,title:tasks[id].title,x:q.x,z:q.z,floor:q.floor,v2:true,landing:q.stand};
 }).filter(Boolean);
 const rows=[];
 const room=(id,title,n,storage=false)=>{
   const q=desk(n);if(!q)return;
   const p=storage&&storageFor(n)==="cupboards"?locker(n):q;
   // Land on the traversable room aisle, not inside furniture or the closed
   // leaf. Room 210 is legal only once its independent shutter is open.
   if(n===210&&!cctvUnlocked(game))return;
   rows.push({id,title,x:p.x,z:p.z,floor:Math.floor(n/100),
     landing:{x:q.wing+q.side*4,z:q.z,floor:Math.floor(n/100)}});
 };
 const fixture=(id,title,p,floor,landing)=>rows.push({id,title,x:p.x,z:p.z,floor,landing:{...landing,floor}});
 if(archiveRequired(game)){room("archive","กล้องย้อนหลัง",210);return rows;}
 const clue=pendingClue(game);
 if(clue){room("clue:"+clue.stage+":"+clue.index,clue.title,clue.room,true);return rows;}
 switch(game.stage){
  case "search":
    for(const [i,fuse] of (game.fuses||[]).entries())if(!fuse.taken)room("fuse:"+i,"ค้นฟิวส์",fuse.room,true);
    if(game.installed<2&&(game.fuses||[]).some(f=>f.taken))fixture("panel","ติดตั้งฟิวส์",panel,3,{x:panel.x,z:-21.5});
    break;
  case "bells":room("bell:"+game.rung,"กดกริ่ง",game.order[game.rung]);break;
  case "key":room("key","ค้นกุญแจ",game.keyRoom,true);break;
  case "case":room("case","เปิดกล่องเทป",312);break;
  case "radio":fixture("radio","เปิดเทป",radio,3,{x:radio.x,z:3.5});break;
  case "evidence":
    for(const [i,n] of game.evidenceRooms.entries())if(!game.found[i])room("evidence:"+i,"ค้นหลักฐาน",n,true);
    if(game.found.some((v,i)=>v&&!game.sent[i]))fixture("fax","ส่งหลักฐาน",radio,2,{x:radio.x,z:3.5});
    break;
  case "fax":fixture("fax","ส่งหลักฐาน",radio,2,{x:radio.x,z:3.5});break;
  case "water":for(const [i,n] of [205,212].entries())if(!game.water[i]&&(nextValve(game)==null||nextValve(game)===n))room("valve:"+i,"หมุนวาล์ว",n);break;
  case "pump":fixture("pump","เปิดปั๊ม",panel,2,{x:panel.x,z:-21.5});break;
  case "exit":fixture("exit","ทางออก",exit,2,{x:exit.x,z:3.5});break;
 }
 return rows;
}
const markerY=(game,row)=>game.hospital&&Number.isFinite(row.y)?row.y:height(row)+TRACE.markerY;
function legalRows(game){
 return staticRows(game).filter(row=>row&&typeof row.id==="string"&&[row.x,row.z,row.floor].every(validNumber)&&safe(game,row.landing)).map(row=>({...row,y:markerY(game,row)}));
}
// Only the aiming hunter sees current station markers. The projected list is
// authoritative even when the opposing quest details are redacted in wire state.
export function traceTargets(game,g){
 if(!g?.traceAiming||g.perk!=="trace"||game.result)return [];
 if(Array.isArray(g.traceStations))return g.traceStations;
 return legalRows(game).map(({id,title,x,z,floor,v2,y})=>({id,title,x,z,floor,...(v2?{v2:true}:{}),y}));
}
function aimDot(game,g,row,yaw,pitch){
 const eye=game.hospital?providerFor(game)?.eyeHeight?.(game,g)??height(g)+TRACE.eyeY:height(g)+TRACE.eyeY;
 const dx=row.x-g.x,dz=row.z-g.z,dy=row.y-eye,d=Math.hypot(dx,dy,dz);
 if(d<.1||!Number.isFinite(d))return -1;
 return (-Math.sin(yaw)*Math.cos(pitch)*dx+Math.sin(pitch)*dy-Math.cos(yaw)*Math.cos(pitch)*dz)/d;
}
// Native camera yaw looks along -Z at zero. Markers intentionally show
// through geometry/floors; the same static station is shown and validated.
export function traceAimTarget(game,g,yaw,pitch){
 if(![yaw,pitch].every(validNumber)||Math.abs(pitch)>Math.PI/2)return null;
 const threshold=Math.cos(TRACE.coneDegrees*Math.PI/180);
 return traceTargets(game,g).map(row=>({row,dot:aimDot(game,g,row,yaw,pitch)})).filter(q=>q.dot>=threshold)
   .sort((a,b)=>b.dot-a.dot||String(a.row.id).localeCompare(String(b.row.id)))[0]?.row??null;
}
export function traceWarnings(game){
 if(game.result)return [];
 if(Array.isArray(game.traceWarnings))return game.traceWarnings;
 return hunters(game).map(g=>g.traceChannel).filter(Boolean).map(({seq,x,z,floor,v2,remaining,duration})=>({seq,x,z,floor,...(v2?{v2:true}:{}),remaining,duration})).sort((a,b)=>a.seq-b.seq);
}
// No client coordinates ever enter movement. A release commits a vulnerable
// warning at a host-chosen static stand. Invalid/cancelled aim costs nothing.
export function handleTrace(game,g,commands,yaw,pitch){
 if(g.perk!=="trace"||g.slot==null)return false;
 let consumed=!!(g.traceAiming||g.traceChannel);
 for(const c of sanitizeTraceCommands(commands)){
  if(c.life!==(g.respawnSeq||0))continue;
  if(c.action==="start"){
    if(!traceReady(g)||g.traceAiming||c.token<=(g.traceToken||0))continue;
    g.traceToken=c.token;g.traceAiming=true;g.traceAimRemaining=TRACE.aimSeconds;consumed=true;
  }else if(g.traceAiming&&c.token===g.traceToken){
    consumed=true;
    if(c.action==="cancel"){cancelTrace(g);continue;}
    const chosen=traceReady(g)&&traceAimTarget(game,g,yaw,pitch);
    const row=chosen?.id===c.id&&legalRows(game).find(q=>q.id===c.id);
    delete g.traceAiming;delete g.traceAimRemaining;
    if(!row)continue;
    commitTrace(game,g,row);
  }
 }
 return consumed;
}
function commitTrace(game,g,row){
 const at=row.landing;
 g.traceUses=(g.traceUses||0)+1;g.perkRecharge=TRACE.cooldown;
 g.traceChannel={...at,id:row.id,seq:(game.traceSequence=(game.traceSequence||0)+1),remaining:TRACE.windup,duration:TRACE.windup};
}
// A bot only teleports toward a static active station near its own actual
// remembered sound/visibility clue, never toward an unknown survivor.
export function botTrace(game,g,visible){
 if(g.slot!==null||visible||!traceReady(g)||!g.trail||!(g.trail.ttl>0)||!Number.isFinite(g.trail.x)||!Number.isFinite(g.trail.z))return false;
 const q=legalRows(game).filter(row=>row.floor===g.trail.floor&&Math.hypot(row.x-g.trail.x,row.z-g.trail.z)<=4.5&&
  (row.floor!==g.floor||Math.hypot(row.x-g.x,row.z-g.z)>=8))
   .sort((a,b)=>Math.hypot(a.x-g.trail.x,a.z-g.trail.z)-Math.hypot(b.x-g.trail.x,b.z-g.trail.z))[0];
 if(!q)return false;
 commitTrace(game,g,q);return true;
}
function occupied(game,g,point){
 return [...Object.values(game.players||{}),...hunters(game)].some(p=>p!==g&&!p.eliminated&&!p.escaped&&p.hearts!==0&&!p.hidden&&p.floor===point.floor&&Math.hypot(p.x-point.x,p.z-point.z)<.85);
}
export function tickTrace(game,g,dt){
 if(!g.traceAiming&&!g.traceChannel)return false;
 if(!traceLive(g)||hunterSkillLocked(g)||game.result){cancelTrace(g);return true;}
 if(g.traceAiming){
   g.traceAimRemaining=Math.max(0,g.traceAimRemaining-dt);
   if(g.traceAimRemaining<=1e-9)cancelTrace(g);
   return true;
 }
 const channel=g.traceChannel;
 channel.remaining=Math.max(0,channel.remaining-dt);
 if(channel.remaining>1e-9)return true;
 const row=legalRows(game).find(q=>q.id===channel.id&&q.landing.x===channel.x&&q.landing.z===channel.z&&q.landing.floor===channel.floor);
 delete g.traceChannel;
 if(!row||!safe(game,channel)||occupied(game,g,channel))return true;
 // Real arrival, no automatic hit or tracking. Remove old positional clues.
 Object.assign(g,{x:channel.x,z:channel.z,floor:channel.floor,motion:0,motionX:0,motionZ:0,
   routeTo:null,destination:null,trail:null,search:null,roam:null,roamClock:0,cloakTravel:0,
   traceArrivalSeq:(g.traceArrivalSeq||0)+1});
 clearBeamCharge(game);
 return true;
}
