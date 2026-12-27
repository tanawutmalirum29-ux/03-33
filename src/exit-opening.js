import {hospitalCompact,isCompact} from "./map-scope.js";
import {scoreEvent} from "./score-system.js";
import {taskLinkLocked} from "./task-link-lock.js";
// Host-authoritative, interruptible final opening. The state belongs to the
// exit, not the worker. A client can request a local interaction or cancel;
// it cannot submit elapsed seconds, completion, a worker slot or position.
import { distance, sight } from "./floor.js";
import { emitNoise } from "./hearing.js";
import { exitNoiseKind, EXIT_NOISE_INTERVAL, EXIT_FLARE_AT, EXIT_FLARE_KIND } from "./exit-opening-audio.js";
import { cancelQuestWork } from "./quest-work.js";
import { finishRound } from "./round-outcome.js";

import {exitWorkRate,EXIT_OPEN_SECONDS} from "./exit-work-rate.js";
export {exitWorkRate,EXIT_OPEN_SECONDS} from "./exit-work-rate.js";
const EPS=1e-8, REACH=1.85;
const DORM_ROUTES=["front","rear","fire"];
const HOSPITAL_NAMES=["ประตูหน้า","ฉุกเฉิน","ลานจอดรถ","เฮลิคอปเตอร์"];
const empty=Object.freeze({elapsed:0,open:false,owner:null});
const validRoute=(game,id)=>game.hospital?Number.isInteger(id)&&id>=0&&id<(isCompact(game.hospital)?hospitalCompact.routes.length:4):!!game.dorm&&DORM_ROUTES.includes(id);
const playerSlot=(game,p)=>Object.entries(game.players??{}).find(([,q])=>q===p)?.[0];
const eligible=p=>!!p?.job&&!p.eliminated&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit&&p.camera==null&&!p.adrenalinePending&&!p.guardDash;
const atPoint=(game,p,point)=>eligible(p)&&!!point&&p.floor===point.floor&&distance(p,point)<=REACH&&sight(p,point,game);
const canonical=(game,id)=>(game.hospital?"hospital:":"dorm:")+id;
const pulse=(game,record,p,id,elapsed)=>emitNoise(game,record.point,exitNoiseKind(canonical(game,id),elapsed),{slot:String(playerSlot(game,p))});
const nowElapsed=record=>Math.min(EXIT_OPEN_SECONDS,Math.max(0,record.elapsed||0));

export function initExitOpenings(game){
 if(!game.dorm&&!game.hospital)return;
 game.exitOpenings={};
 if(game.hospital){game.hospital.exitOpenings=game.exitOpenings;game.hospital.escapedSlots??=[];}
}
export function exitOpeningState(game,id){
 return game?.exitOpenings?.[id]??empty;
}
export const exitIsOpen=(game,id)=>exitOpeningState(game,id).open===true;

export function beginExitOpening(game,p,id,point){
 const slot=playerSlot(game,p);
 if(game.result||taskLinkLocked(game,p)||slot==null||!validRoute(game,id)||!atPoint(game,p,point)||p.exitPose)return false;
 if(!game.exitOpenings)initExitOpenings(game);
 const saved=game.exitOpenings[id];
 if(saved?.open||saved?.owner!=null)return false;
 // Only the map's selected authored exit point reaches this call; preserve
 // it across every later helper and never accept a new coordinate mid-work.
 if(saved&&!atPoint(game,p,saved.point))return false;
 const record=saved??(game.exitOpenings[id]={elapsed:0,open:false,owner:null,
  point:{x:point.x,z:point.z,floor:point.floor,...(game.dorm?{v2:true}:{})}});
 record.owner=Number(slot);
 record.nextSound=record.elapsed+EXIT_NOISE_INTERVAL;
 cancelQuestWork(game,p);
 delete p.work;delete p.repair;delete p.rescuing;
 // Voluntary risk: an existing rescue/respawn shield cannot protect this
 // work, and no shield is ever granted by opening an exit.
 p.shield=0;p.light=false;delete p.rescueShield;
 p.exitPose={id,elapsed:record.elapsed,total:EXIT_OPEN_SECONDS,point:{...record.point}};
 pulse(game,record,p,id,record.elapsed);
 return true;
}

export function cancelExitOpening(game,p){
 if(!p?.exitPose)return false;
 const id=p.exitPose.id,record=game.exitOpenings?.[id],slot=playerSlot(game,p);
 if(record&&slot!=null&&record.owner===Number(slot)){
  record.owner=null;delete record.nextSound;
 }
 delete p.exitPose;
 return true;
}
function markOpen(game,record,id,p){
 scoreEvent(game,p,"exitOpen");
 record.elapsed=EXIT_OPEN_SECONDS;record.open=true;record.owner=null;delete record.nextSound;delete p.exitPose;
 if(game.dorm&&!game.dorm.done.includes(id))game.dorm.done.push(id);
 if(game.hospital){
  const h=game.hospital;
  (h.routeReadyAt??={})[id]=h.liftClock;
  if(!(h.routes??=[]).includes(id))h.routes.push(id);
 }
 pulse(game,record,p,id,EXIT_OPEN_SECONDS);
}

// Return true if this tick belonged to the opening (including completion).
// Movement, cancellation and competing actions release the lock before
// anything else is executed; the same tick may then move away immediately.
export function tickExitOpening(game,p,input,dt){
 if(!p?.exitPose)return false;
 const id=p.exitPose.id,record=game.exitOpenings?.[id],slot=playerSlot(game,p);
 const moving=!Number.isFinite(input?.forward)||!Number.isFinite(input?.right)||Math.hypot(input.forward,input.right)>.12;
 const interrupted=game.result||taskLinkLocked(game,p)||!record||record.open||slot==null||record.owner!==Number(slot)||
  !atPoint(game,p,record.point)||!input||moving||(input.use&&input.use!==true)||input.skill||input.ward||input.drop||!Number.isFinite(dt)||dt<=0;
 if(interrupted){
  cancelExitOpening(game,p);
  if(input)input.use=false;
  return false;
 }
 // No parallel work, taps for additional progress, or motion via a tiny
 // joystick value. The clock advances from the simulation's time only.
 input.use=false;input.forward=input.right=0;input.run=false;input.light=false;
 delete input.work;
 const previous=record.elapsed;
 const amount=Math.max(0,Math.min(Math.max(0,Math.min(dt,game.seconds??dt))*exitWorkRate(p),EXIT_OPEN_SECONDS-record.elapsed));
 record.elapsed=Math.min(EXIT_OPEN_SECONDS,record.elapsed+amount);
 p.exitPose.elapsed=record.elapsed;
 if(record.elapsed+EPS>=EXIT_OPEN_SECONDS){
  markOpen(game,record,id,p);
 }else if(record.elapsed+EPS>=record.nextSound){
  pulse(game,record,p,id,record.elapsed);
  record.nextSound=record.elapsed+EXIT_NOISE_INTERVAL;
 }
 if(game.hospital&&id===3&&previous<EXIT_FLARE_AT&&record.elapsed>=EXIT_FLARE_AT)
  emitNoise(game,record.point,EXIT_FLARE_KIND,{slot:String(slot)});
 return true;
}

// The physical opening is persistent and observable to survivors. Hunters
// may inspect its actual state in line of sight, but remote ownership,
// location and changing progress never identify an unseen worker.
export function exitOpeningsFor(game,viewer,isHunter=false){
 const projected={};
 if(isHunter)for(const id of game.hospital?(isCompact(game.hospital)?hospitalCompact.routes:[0,1,2,3]):DORM_ROUTES)projected[id]={open:false};
 for(const [id,r] of Object.entries(game.exitOpenings??{})){
  const open=!!r.open,visible=!isHunter||viewer?.floor===r.point.floor&&sight(viewer,r.point,game);
  projected[id]=visible?{elapsed:Math.round(nowElapsed(r)*100)/100,open,owner:r.owner??null,point:{...r.point}}:{open};
 }
 return projected;
}
export function hasEscapes(game){
 return !!(game.dorm?.escapedSlots?.length||game.hospital?.escapedSlots?.length);
}
export function finishIndividualEscape(game,p,id){
 const slot=playerSlot(game,p),record=game.exitOpenings?.[id];
 if(game.result||slot==null||!validRoute(game,id)||!record?.open||!atPoint(game,p,record.point)||p.exitPose)return false;
 const map=game.hospital??game.dorm,escaped=map.escapedSlots??=[];
 if(escaped.some(n=>Number(n)===Number(slot)))return false;
 cancelQuestWork(game,p);delete p.work;delete p.repair;delete p.rescuing;
 Object.assign(p,{escaped:true,escapeRoute:id,eliminated:true,running:false,light:false,motion:0,motionX:0,motionZ:0,power:0,recharge:0,shield:0,camera:null});
 escaped.push(game.dorm?String(slot):Number(slot));
 scoreEvent(game,p,"escaped");
 if(game.dorm)map.exit??=id;
 else if(map.escapedRoute==null){map.escapedRoute=id;map.escapedBy=Number(slot);map.escape=HOSPITAL_NAMES[id];}
 // All other survivors remain in the live game until they escape, die,
 // disconnect or the round clock runs out. Team scoring counts real exits.
 if(!Object.values(game.players).some(other=>!other.eliminated))finishRound(game,"won");
 return true;
}
