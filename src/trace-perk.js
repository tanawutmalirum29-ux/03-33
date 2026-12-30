import {dormLevelsFor} from "./dorm-scope.js";
import {hunterSkillLocked} from "./hunter-skill-lock.js";
import {dormTraceStations} from "./dorm-quests.js";
import {allRooms,panel,radio,exit,clear} from "./floor.js";
import {locker,storageFor} from "./storage.js";
import {cctvUnlocked} from "./power.js";
import {height,onStair} from "./stairs.js";
import {hunters} from "./hunters.js";
import {clearBeamCharge} from "./light-rules.js";
import {questMarkers} from "./quest-completion.js";
import {hunterLevel} from "./bot-level.js";
import {photoDimension} from "./world-dimension.js";

import {TRACE,traceReady,traceLive,cancelTrace,sanitizeTraceCommands,traceBlockReason,traceOutcome} from "./trace-state.js";
export {TRACE,traceReady,cancelTrace} from "./trace-state.js";
const validNumber=n=>Number.isFinite(n);
const providers=new Map();
// Explicit adapter keeps map geometry and authored physical stations separate.
export function registerTraceMap(map,provider){providers.set(map,provider);}
const providerFor=game=>game.hospital?providers.get("hospital"):null;
function safe(game,p){
 if(!p||![p.x,p.z,p.floor].every(validNumber))return false;
 if(game.hospital)return !!providerFor(game)?.safe(game,p);
 if(!(game.dorm?dormLevelsFor(game.dorm):[2,3]).includes(p.floor)||onStair(p))return false;
 return clear(p.x,p.z,p.floor,game.stage!=="search",cctvUnlocked(game),game);
}
const dormCatalogue={};let classicCatalogue;
function staticRows(game){
 if(game.result)return [];
 if(game.hospital)return providerFor(game)?.stations(game)||[];
 if(game.dorm)return dormCatalogue[game.dorm.profileId??"full"]??=dormTraceStations(game.dorm).map(q=>({id:"dorm:station:"+q.id,title:typeof q.id==="number"?"ห้อง "+q.id:String(q.id),x:q.x,z:q.z,floor:q.floor,v2:true,landing:q.stand}));
 if(classicCatalogue)return classicCatalogue;
 const rows=[];
 for(const q of allRooms){
  const p=storageFor(q.number)==="cupboards"?locker(q.number):q;
  const floor=Math.floor(q.number/100);
  rows.push({id:"classic:station:"+q.number,title:"ห้อง "+q.number,x:p.x,z:p.z,floor,landing:{x:q.wing+q.side*4,z:q.z,floor}});
 }
 for(const [id,title,p,floor,stand] of [["panel3","แผงไฟ",panel,3,{x:panel.x,z:-21.5}],["radio3","วิทยุ",radio,3,{x:radio.x,z:3.5}],["radio2","วิทยุ",radio,2,{x:radio.x,z:3.5}],["panel2","ปั๊ม",panel,2,{x:panel.x,z:-21.5}],["exit","ทางออก",exit,2,{x:exit.x,z:3.5}]])
  rows.push({id:"classic:station:"+id,title,x:p.x,z:p.z,floor,landing:{...stand,floor}});
 return classicCatalogue=rows;
}
const markerY=(game,row)=>game.hospital&&Number.isFinite(row.y)?row.y:height(row)+TRACE.markerY;
function markerRows(game){return staticRows(game).filter(row=>row&&typeof row.id==="string"&&[row.x,row.z,row.floor].every(validNumber)).map(row=>({...row,y:markerY(game,row)}));}
function resolveRow(game,row){const landing=game.hospital?providerFor(game)?.landing(game,row):row.landing;return safe(game,landing)?{...row,landing}:null;}
export function traceStationLanding(game,id){const r=markerRows(game).find(q=>q.id===id);return r?resolveRow(game,r)?.landing??null:null;}
export function traceTargets(game,g){
 if(!g?.traceAiming||g.perk!=="trace"||game.result)return [];
 if(Array.isArray(g.traceStations))return g.traceStations;
 // All physical machines, including completed and future alternatives, are
 // presented identically. Collision/locked furniture is checked on release.
 return markerRows(game).map(({id,title,x,z,floor,v2,y})=>({id,title,x,z,floor,...(v2?{v2:true}:{}),y}));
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
    if(c.token<=(g.traceToken||0)||g.traceAiming||g.traceChannel)continue;
    g.traceToken=c.token;
    if(!traceReady(g)){traceOutcome(g,traceBlockReason(g)||"inactive");continue;}
    g.traceAiming=true;consumed=true;
  }else if(g.traceAiming&&c.token===g.traceToken){
    consumed=true;
    if(c.action==="cancel"){cancelTrace(g);continue;}
    const ey=c.yaw??yaw,ep=c.pitch??pitch;
    const chosen=traceReady(g)&&traceAimTarget(game,g,ey,ep);
    // Before aim acknowledgement a fast release has no visible station ID.
    // The host still resolves the exact same current station/angle itself.
    const marker=chosen&&(c.id===undefined||chosen.id===c.id)&&markerRows(game).find(q=>q.id===chosen.id);
    const row=marker&&resolveRow(game,marker);
    delete g.traceAiming;
    if(!row){traceOutcome(g,marker?"unsafe-landing":chosen?"target-changed":"no-target");continue;}
    g.yaw=ey+Math.PI;g.pitch=ep;commitTrace(game,g,row);
  }
 }
 return consumed;
}
function commitTrace(game,g,row){
 const at=row.landing;
 g.traceChannel={...at,id:row.id,seq:(game.traceSequence=(game.traceSequence||0)+1),remaining:TRACE.windup,duration:TRACE.windup};
 g.motion=g.motionX=g.motionZ=0;
}
// A bot only uses static physical stations. Its own heard/seen trail still
// takes priority. Hard/expert hunters can also read the very same anonymous
// real quest marks that their human map exposes, without reading the worker
// identity, actual current coordinates, inventory or active task session.
const tracePublicChecks=new WeakMap();
export function botTrace(game,g,visible){
 if(g.slot!==null||visible||!traceReady(g)||photoDimension(g))return false;
 const near=(row,signal)=>Math.hypot(row.x-signal.x,row.z-signal.z);
 if(g.trail?.ttl>0&&Number.isFinite(g.trail.x)&&Number.isFinite(g.trail.z)){
   const q=markerRows(game).filter(row=>row.floor===g.trail.floor&&near(row,g.trail)<=4.5&&
    (row.floor!==g.floor||near(row,g)>=8))
     .sort((a,b)=>near(a,g.trail)-near(b,g.trail)).map(row=>resolveRow(game,row)).find(Boolean);
   if(q){commitTrace(game,g,q);return true;}
 }
 const rank=hunterLevel(game,g).rank;
 if(rank<2)return false;
 const now=game.team.time;
 // Completion alone tells us where work ended, not where a survivor is.
 // Require an independently corroborated recent failure before spending
 // a 150-second cooldown. Remember only public station marks, never players.
 const memory=tracePublicChecks.get(g)||{next:0,used:new Set(),seen:[]};
 if(now<memory.next)return false;
 memory.next=now+.25;tracePublicChecks.set(g,memory);
 const fresh=questMarkers(game).filter(mark=>mark.ttl>=5);
 const key=mark=>(mark.failed?"F":"C")+mark.seq;
 memory.seen=memory.seen.filter(mark=>now-mark.observed<=3);
 for(const mark of fresh)if(!memory.seen.some(q=>key(q)===key(mark))){
   memory.seen.push({...mark,observed:now});if(memory.seen.length>24)memory.seen.shift();
 }
 const marks=fresh.filter(mark=>mark.failed&&!memory.used.has(key(mark))&&
   mark.ttl>=(rank===3?6:6.25)&&mark.ttl<=(rank===3?7.75:7)&&
   memory.seen.some(other=>key(other)!==key(mark)&&other.floor===mark.floor&&near(other,mark)<=6&&
     now-other.observed<=2.5&&(other.failed||rank===3&&near(other,mark)>=.1)));
 if(!marks.length)return false;
 const candidates=[],rows=markerRows(game);
 for(const mark of marks){
   for(const row of rows){
     if(row.floor!==mark.floor||near(row,mark)>2.5)continue;
     const metres=near(row,g)+Math.abs(row.floor-g.floor)*24;
     const saving=metres/4.5-TRACE.windup;
     if(saving<(rank===3?3.5:4.5))continue;
     candidates.push({row,mark,cost:near(row,mark)+2*(8-mark.ttl)-Math.min(22,saving)*.55});
   }
 }
 candidates.sort((a,b)=>a.cost-b.cost||String(a.row.id).localeCompare(String(b.row.id)));
 const chosen=candidates.slice(0,10).map(({row,mark})=>({row:resolveRow(game,row),mark})).find(x=>x.row);
 if(!chosen)return false;
 const chosenKey=key(chosen.mark);
 memory.used.add(chosenKey);if(memory.used.size>24)memory.used.delete(memory.used.values().next().value);
 commitTrace(game,g,chosen.row);return true;
}
function occupied(game,g,point){
 return [...Object.values(game.players||{}),...hunters(game)].some(p=>p!==g&&!p.eliminated&&!p.escaped&&p.hearts!==0&&!p.hidden&&p.floor===point.floor&&Math.hypot(p.x-point.x,p.z-point.z)<TRACE.occupancy-1e-9);
}
// Deterministic nearest-first search in 5cm rings. Only genuine native
// collision-clear paths from the original stand are accepted, not through
// a jamb, locked room or another floor. Search occurs only once on arrival.
export function traceLanding(game,g,origin){
 if(!safe(game,origin))return null;
 if(!occupied(game,g,origin))return {...origin};
 for(let ring=1;ring<=Math.round(TRACE.landingRadius/.05);ring++){
  const r=ring*.05,steps=Math.max(8,Math.ceil(2*Math.PI*r/.08));
  for(let i=0;i<steps;i++){
   const a=i*2*Math.PI/steps,p={...origin,x:origin.x+r*Math.cos(a),z:origin.z+r*Math.sin(a)};
   if(!safe(game,p)||occupied(game,g,p))continue;
   const n=Math.ceil(r/.035);let clearPath=true;
   for(let j=1;j<n;j++)if(!safe(game,{...origin,x:origin.x+(p.x-origin.x)*j/n,z:origin.z+(p.z-origin.z)*j/n})){clearPath=false;break;}
   if(clearPath)return p;
  }
 }
 return null;
}
export function tickTrace(game,g,dt){
 if(!g.traceAiming&&!g.traceChannel)return false;
 if(!traceLive(g)||hunterSkillLocked(g)||game.result){
   const why=traceBlockReason(g);cancelTrace(g,why&&why!=="channel"?why:"interrupted",!game.result&&!!(g.stun||g.frozen||g.delay||g.hearts===0));return true;
 }
 if(g.traceAiming)return false;
 const channel=g.traceChannel;
 channel.remaining=Math.max(0,channel.remaining-dt);
 if(channel.remaining>1e-9)return true;
 // The destination was committed at release. A completed objective no
 // longer appears in legalRows, but must not invalidate that commitment.
 const at=traceLanding(game,g,channel);delete g.traceChannel;
 if(!at){traceOutcome(g,safe(game,channel)?"no-landing":"unsafe-landing");return true;}
 Object.assign(g,{x:at.x,z:at.z,floor:at.floor,motion:0,motionX:0,motionZ:0,
   routeTo:null,destination:null,trail:null,search:null,roam:null,roamClock:0,cloakTravel:0,
   traceArrivalSeq:(g.traceArrivalSeq||0)+1,perkRecharge:TRACE.cooldown});
 traceOutcome(g,"arrived");clearBeamCharge(game);
 return true;
}
