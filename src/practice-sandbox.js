import {cancelKairos,resetKairos} from "./kairos.js";
import {dormPlan,dormLevelsFor} from "./dorm-scope.js";
import {cameraControl,cameraPortal,osmanState,initOsmanWorld,removeOsmanWorld,resetOsmanCooldown} from "./osman-world.js";
import {osmanCameras,cameraPlacementValid} from "./osman-cameras.js";
import {characterName} from "./character-names.js";
import {clearShadow} from "./shadow-skill.js";
import {interruptFirstAid} from "./first-aid.js";
import {resetCursedDollCooldown} from "./cursed-doll.js";
import {applyTaskLinkPracticeCommand} from "./task-link-practice.js";
import { practiceSandbox } from './practice-authority.js';
import {resetRomanPracticeWalls} from "./roman-wall.js";
import { createSurvivorRecord,createHunterRecord,removePlayer,RULES,clearVaultActivity } from './game.js';
import { jobs,ghosts } from './abilities.js';
import { hunters } from './hunters.js';
import { clear,sight,distance } from './floor.js';
import { plans,levels as dormLevels,levelName as dormLevelName,stairAt } from './dorm-plan.js';
import { hospitalPlan,hospitalLevelsFor,levelName as hospitalLevelName,hospitalStairAt } from './hospital-plan.js';
import { hospitalLiftLanding,leaveHospitalHide,hospitalAction } from './hospital.js';
import {dormAction} from './dorm-play.js';
import { cancelExitOpening } from './exit-opening.js';
import { cancelQuestWork } from './quest-work.js';
import { clearRescue,lightEpoch } from './rescue.js';
import { clearArchive } from './archive.js';
import { clearMagician } from './magician.js';
import { cancelPhotoAim } from './journalist.js';
import { cancelDash } from './ghost-powers.js';
import { cancelListen } from './listen-perk.js';
import { cancelTrace } from './trace-state.js';
import { cancelGhostInteraction } from './ghost-interact.js';
import { clearAdrenaline,resolveHumanPerk } from './survivor-perks.js';
import { resolvePerk } from './ghost-perks.js';
import { HUNTER_HEARTS } from './ghost-health.js';
import { initRoundOutcome } from './round-outcome.js';
import { NOVICE_FIELD } from './novice-rules.js';
import { addItem,issueInitialLight,activeLight,LIGHT_BATTERY_SECONDS,full,itemLimitAllows,itemTypes } from './inventory.js';

export const PRACTICE_LIMITS=Object.freeze({humans:8,hunters:2});
const ok=(text,extra={})=>({ok:true,text,...extra}),bad=text=>({ok:false,text});
const actualHunters=game=>hunters(game).filter(g=>g&&!g.practiceAbsent);
const activeActors=game=>[...Object.values(game.players),...actualHunters(game)].filter(p=>!p.eliminated&&p.hearts!==0);
const own=game=>actualHunters(game).find(g=>g.slot===0)||game.players[0];
const coords=(game,p)=>({x:p.x,z:p.z,floor:p.floor,...(game.dorm?{v2:true}:{})});
const legal=(game,p)=>p&&[p.x,p.z,p.floor].every(Number.isFinite)&&clear(p.x,p.z,p.floor,game.stage!=='search',true,game)&&!(game.dorm?stairAt(p):hospitalStairAt(p));
const separated=(game,p,except,range=.58)=>activeActors(game).every(a=>a===except||distance(a,p)>=range);
const safe=(game,p,except)=>legal(game,p)&&separated(game,p,except);
function nearby(game,base,except,{min=.72,max=2.1,visible=true,avoidDrops=false,accept=null}={}){
 if(!base||![base.x,base.z,base.floor].every(Number.isFinite))return null;
 for(const r of [min,(min+max)/2,max])for(let i=0;i<16;i++){
  const a=i*Math.PI/8,p=coords(game,{x:base.x+Math.sin(a)*r,z:base.z+Math.cos(a)*r,floor:base.floor});
  if(safe(game,p,except)&&(!visible||sight(base,p,game))&&(!avoidDrops||game.drops.every(d=>distance(p,d)>.43))&&(!accept||accept(p)))return p;
 }
 return null;
}
function roomPoint(game,room,except){
 if(!room||!game.hospital&&room.id===312&&!game.dorm.done.includes('unlock'))return null;
 const choices=game.hospital?[room.station,room.spawn,room.warp,room.entry]:[];
 const center={x:room.x,z:room.z,floor:room.floor};
 choices.push(center);
 for(const z of [0,-.25,.25,-.38,.38])for(const x of [0,-.25,.25,-.38,.38])choices.push({...center,x:center.x+room.w*x,z:center.z+room.d*z});
 return choices.filter(Boolean).map(p=>coords(game,{...p,floor:p.floor??room.floor})).find(p=>safe(game,p,except))??null;
}
function mapRooms(game,floor){return (game.hospital?hospitalPlan(game.hospital,floor):dormPlan(game.dorm,floor))?.rooms||[];}
function floorSpot(game,floor,except){
 const anchors=game.dorm?[[0,14],[-8,-9.8],[8,-9.8],[-8,9.8],[8,9.8],[-18,0],[18,0]]:[[0,.4],[-12,0],[12,0],[0,3.9],[-4,1],[4,1]];
 for(const [x,z] of anchors){const p=coords(game,{x,z,floor});if(safe(game,p,except))return p;}
 for(const r of mapRooms(game,floor)){const p=roomPoint(game,r,except);if(p)return p;}
 return null;
}
function destinationPoint(game,id,except){
 if(typeof id!=='string'||id.length>100)return null;
 const [kind,rawFloor,rawId]=id.split(':');const floor=Number(rawFloor),floors=game.hospital?hospitalLevelsFor(game.hospital):dormLevelsFor(game.dorm);
 if(kind==='actor'){
  const p=game.players[rawFloor];return p&&!p.eliminated&&!p.hidden&&!p.transit?nearby(game,p,except):null;
 }
 if(kind==='hunter'){
  const p=actualHunters(game)[Number(rawFloor)];return p&&p.hearts!==0&&!p.transit?nearby(game,p,except):null;
 }
 if(!floors.includes(floor))return null;
 if(kind==='photoControl'||kind==='photoPortal'){
  const camera=osmanState(game)?.cameras.find(c=>c.floor===floor&&c.id===rawId);
  if(!camera)return null;
  const q=kind==='photoControl'?cameraControl(camera):cameraPortal(camera);
  const point=coords(game,q);return safe(game,point,except)?point:nearby(game,point,except);
 }
 if(kind==='floor')return floorSpot(game,floor,except);
 if(kind==='room')return roomPoint(game,mapRooms(game,floor).find((r,i)=>String(r.code??r.id??i)===rawId),except);
 return null;
}
export function practiceFloors(game){
 if(!practiceSandbox(game))return [];
 return (game.hospital?hospitalLevelsFor(game.hospital):dormLevelsFor(game.dorm)).map(floor=>({floor,name:(game.hospital?hospitalLevelName:dormLevelName)(floor)}));
}
export function practiceDestinations(game,floor){
 if(!practiceSandbox(game))return [];
 const self=own(game);
 if(floor==='actors')return [
  ...Object.entries(game.players).filter(([,p])=>p!==self&&!p.eliminated).map(([id,p])=>({id:'actor:'+id,name:p.name||(jobs[p.job]?.name??'คน')})),
  ...actualHunters(game).map((p,i)=>({p,id:'hunter:'+i,name:ghosts[p.type]?.name??'ผี'})).filter(({p})=>p!==self&&p.hearts!==0).map(({id,name})=>({id,name})),
 ];
 const f=Number(floor);if(!practiceFloors(game).some(q=>q.floor===f))return [];
 return [{id:'floor:'+f,name:'จุดกลางชั้น'},...(osmanState(game)?.cameras||[]).filter(c=>c.floor===f).flatMap((c,i)=>[{id:'photoControl:'+f+':'+c.id,name:'หลังกล้อง '+(i+1)},{id:'photoPortal:'+f+':'+c.id,name:'หน้าเลนส์ '+(i+1)}]),...mapRooms(game,f).map((r,i)=>({id:'room:'+f+':'+String(r.code??r.id??i),name:(r.code?r.code+' · ':typeof r.id==='number'?r.id+' · ':'')+r.name}))];
}
function stopActivity(game,p){
 if(p?.job)interruptFirstAid(game,p);
 if(!p)return;
 clearVaultActivity(p);
 if(p.transit){const at=p.transit.kind==='lift'?hospitalLiftLanding(p.transit):p.transit.origin??p.transit.start??p.transit.end;delete p.transit;
   if(legal(game,at))Object.assign(p,coords(game,at));else{const spot=floorSpot(game,p.floor,p);if(spot)Object.assign(p,spot);}}
 if(p.job){
  cancelKairos(game,p);clearMagician(game,p);cancelPhotoAim(p,true);cancelExitOpening(game,p);cancelQuestWork(game,p);clearRescue(game,p);clearArchive(p);
  if(p.hospitalHide)leaveHospitalHide(game,p,true);
  delete p.hospitalHide;delete p.work;delete p.repair;delete p.guardDash;delete p.guardDaze;delete p.rescuing;
  if(p.downed){p.downed.helper=null;p.downed.progress=0;}
  p.camera=null;p.hidden=0;p.hideTime=p.quiet=0;p.light=false;p.lightAwaitOff=true;p.lightEpoch=lightEpoch(p)+1;
 }else{
  clearShadow(p);cancelDash(p);cancelListen(p);cancelTrace(p);cancelGhostInteraction(p);
  p.attack=null;p.victim=null;p.windup=0;p.frozen=false;p.beamCharge=p.beamHold=p.beamRest=0;p.beamResisting=false;
  p.routeTo=p.destination=p.trail=p.search=null;p.noises=[];p.heard=null;p.roam=null;
 }
 p.motion=p.motionX=p.motionZ=0;p.running=false;p.crouch=false;p.animation=null;p.power=0;
 if(!legal(game,p)){const at=floorSpot(game,p.floor,p);if(at)Object.assign(p,at);}
}
function roster(game){
 game.humanPerksEnabled=Object.values(game.players).some(p=>!!p.perk);
 game.roundPerkRoster={ghost:game.ghost.perk??null,survivors:Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,p.perk??null])),names:Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,p.name]))};
 if(game.partner)game.roundPerkRoster.partner=game.partner.perk??null;
 initRoundOutcome(game);if(game.ghost.practiceAbsent)game.roundOutcomeRoster.hunters=[];
 for(const p of Object.values(game.players))if(p.job==='novice')p.noviceCharges=actualHunters(game).length===2?NOVICE_FIELD.dualCharges:NOVICE_FIELD.soloCharges;
}
function addHuman(game,requestedType){
 if(Object.keys(game.players).length>=PRACTICE_LIMITS.humans)return bad('คนเต็ม 8 ตัว');
 const self=own(game),slot=Array.from({length:9},(_,i)=>i).find(i=>i!==0&&!game.players[i]);if(slot==null)return bad('ไม่มีที่นั่งว่าง');
 const type=Object.hasOwn(jobs,requestedType)?requestedType:Object.keys(jobs).find(job=>!Object.values(game.players).some(p=>p.job===job))||Object.keys(jobs)[slot%Object.keys(jobs).length];
 const at=nearby(game,self,null,{min:1.45,max:2.8})||floorSpot(game,self?.floor??(game.hospital?11:1),null)||floorSpot(game,game.hospital?11:1,null);if(!at)return bad('ไม่มีจุดเกิดปลอดภัย');
 const p=createSurvivorRecord(slot,{job:type,bot:true,name:'บอทฝึก '+slot});Object.assign(p,at,{yaw:self?.yaw??0});
 const choice=game.practice.side==='ghost'?game.practice.opponentPerk:'random';if(choice!=='none')p.perk=resolveHumanPerk(choice,jobs[type])||resolveHumanPerk('random',jobs[type]);
 game.players[slot]=p;game.teamSanity??={};game.teamSanity[slot]=100;issueInitialLight(game,p);addItem(game,'ward',p);roster(game);return ok('เพิ่มบอทคนแล้ว',{slot});
}
function removeHuman(game,slot){
 const bots=Object.entries(game.players).filter(([,p])=>p.bot).sort(([a],[b])=>Number(b)-Number(a));
 const row=slot==null?bots[0]:bots.find(([id])=>Number(id)===slot);if(!row)return bad('ไม่มีบอทคนให้ลบ');
 const [id,p]=row;stopActivity(game,p);removePlayer(game,Number(id));
 for(const h of [game.dorm,game.hospital])if(h?.escapedSlots)h.escapedSlots=h.escapedSlots.filter(x=>Number(x)!==Number(id));
 roster(game);return ok('ลบบอทคนแล้ว');
}
function addHunter(game,type){
 const current=actualHunters(game);if(current.length>=PRACTICE_LIMITS.hunters)return bad('ผีเต็ม 2 ตัว');
 const self=own(game),at=nearby(game,self,null,{min:2,max:4})||floorSpot(game,self?.floor??(game.hospital?11:1),null);if(!at)return bad('ไม่มีจุดเกิดปลอดภัย');
 const selected=Object.hasOwn(ghosts,type)?type:current.length?Object.keys(ghosts).find(k=>k!==current[0].type):game.practice.ghostType;
 if(selected==="osman"&&current.some(g=>g.type==="osman"))return bad("ออสมันมีได้หนึ่งตัวต่อรอบ");
 const g=createHunterRecord({type:selected,difficulty:game.practice.difficulty});Object.assign(g,at,{active:true,wakeRemaining:0,delay:0,skillLock:0});
 const perk=game.practice.side==='human'?game.practice.opponentPerk:'random';if(perk!=='none')g.perk=resolvePerk(perk,selected,Object.keys(game.players).length>=2);
 if(game.ghost.practiceAbsent){game.ghost=g;}else{g.secondary=true;game.partner=g;}
 if(selected==="osman"){const cameras=osmanCameras(game);if(cameras.every(c=>cameraPlacementValid(game,c)))initOsmanWorld(game,cameras);}
 for(const z of game.noviceZones||[])z.hit=(z.hit||[]).filter(i=>i!==Number(!!g.secondary));
 roster(game);return ok('เพิ่มบอทผีแล้ว');
}
function removeHunter(game){
 const candidates=actualHunters(game).filter(g=>g.slot==null);const g=candidates.at(-1);if(!g)return bad('ไม่มีบอทผีให้ลบ');
 stopActivity(game,g);
 if(g.type==="osman")removeOsmanWorld(game);
 if(g===game.partner)delete game.partner;
 else if(game.partner){game.ghost=game.partner;delete game.partner;delete game.ghost.secondary;}
 else Object.assign(g,{practiceAbsent:true,eliminated:true,active:false,wakeRemaining:0,hearts:0,respawnRemaining:0,delay:0,stun:0,stunRest:0,cloaked:false,cloakStepAge:0,goldTime:0,golden:false,stepCue:null});
 roster(game);return ok('ลบบอทผีแล้ว');
}
export const practiceSpawnItems=Object.entries(itemTypes).map(([id,item])=>({id,name:item.name}));
function spawnItem(game,id,where){
 const p=own(game);if(!p||p.eliminated||p.transit||p.hidden||p.downed||!Object.hasOwn(itemTypes,id))return bad('ยังเสกของไม่ได้');
 if(id==='light'){
  const light=p.job&&activeLight(p);if(!light)return bad('ไม่มีไฟฉายเดิม · ไม่สร้างซ้ำ');
  light.battery=LIGHT_BATTERY_SECONDS;return ok('เติมแบตไฟฉายเดิมแล้ว');
 }
 const toInventory=where==='inventory';if(toInventory&&(!p.job||full(p)||!itemLimitAllows(game,p,id)))return bad('ถือไม่ได้หรือช่องเต็ม');
 const target=toInventory?null:nearby(game,p,p,{min:.75,max:1.6,avoidDrops:true});if(!toInventory&&!target)return bad('ไม่มีพื้นที่วางใกล้ตัว');
 if(id==='ward'){
  if(toInventory){if(!addItem(game,id,p))return bad('ถือไม่ได้');}
  else{if(game.drops.length>=160)return bad('ของบนพื้นเต็ม');game.drops.push({...target,item:{id:game.nextItemId++,type:id}});}
 }else{
  // Authored evidence/fuses are never fabricated. Move an existing ground
  // item with its original ID only; no duplicate quest token or stolen belt.
  const index=game.drops.findIndex(d=>d.item?.type===id);if(index<0)return bad('ยังไม่มีของภารกิจบนพื้น');
  const [drop]=game.drops.splice(index,1);if(toInventory)p.items.push(drop.item);else game.drops.push({...target,item:drop.item});
 }
 return ok((toInventory?'เข้ากระเป๋า ':'วางแล้ว ')+itemTypes[id].name);
}
function restoreActor(game,p){
 if(!p)return false;stopActivity(game,p);
 if(!legal(game,p)){const at=floorSpot(game,p.floor,p)||floorSpot(game,game.hospital?11:1,p);if(!at)return false;Object.assign(p,at);}
 if(p.job){
  resetRomanPracticeWalls(game,p);resetKairos(game,p);
  clearAdrenaline(p);Object.assign(p,{lives:RULES.lives,hits:0,downCount:0,rescuesReceived:0,eliminated:false,escaped:false,downed:null,shield:0,recharge:0,guardUses:0,noviceUses:0,photoUses:0,lightStunsLeft:p.lightStunsTotal??game.flashlightStunLimit});
  delete p.therapyRemaining;delete p.impactCue;delete p.escapeRoute;delete p.injuryTime;delete p.rescueShield;delete p.teamspiritTime;delete p.adrenalineWait;delete p.instinctWait;delete p.instinctTime;
  const slot=Object.keys(game.players).find(id=>game.players[id]===p);if(slot!=null){for(const h of [game.dorm,game.hospital])if(h?.escapedSlots)h.escapedSlots=h.escapedSlots.filter(id=>Number(id)!==Number(slot));}
 }else {if(p.type==="osman")resetOsmanCooldown(game,p);resetCursedDollCooldown(game,p);Object.assign(p,{hearts:HUNTER_HEARTS,active:true,wakeRemaining:0,respawnRemaining:0,delay:0,stun:0,stunRest:0,recharge:0,skillLock:0,perkRecharge:0,listenUses:0,warpWait:0,goldTime:0,rageTime:0,rageRecharge:0,wardrobeCooldown:0});}
 return true;
}
export function practiceSandboxView(game){
 const s=practiceSandbox(game);if(!s)return null;
 return {...s,humans:Object.keys(game.players).length,humanBots:Object.values(game.players).filter(p=>p.bot).length,hunters:actualHunters(game).length,hunterBots:actualHunters(game).filter(g=>g.slot==null).length,actorHuman:!!own(game)?.job};
}
export function applyPracticeCommand(game,command,{localHost=false,slot=0}={}){
 const s=practiceSandbox(game);if(!s||localHost!==true||slot!==0||game.result||!command||typeof command!=='object')return bad('ใช้ได้เฉพาะห้องฝึกในเครื่อง');
 switch(command.action){
  case 'taskLink':return applyTaskLinkPracticeCommand(game,command,{localHost,slot,addEngineer:()=>Object.hasOwn(jobs,'engineer')?addHuman(game,'engineer'):bad("ยังไม่มี "+characterName("engineer")),moveActor:(p,station,range)=>{
   const aim=q=>Math.atan2(q.x-station.x,q.z-station.z);
   const accept=p.job?q=>{const trial={...p,...q,yaw:aim(q),pitch:0,motion:0,running:false,work:null,questPose:null};const action=game.hospital?hospitalAction(game,trial):dormAction(game,trial);return (action?.taskId??action?.idTask)===station.id;}:null;
   const radius=Math.min(1.29,range,station.reach||range),min=Math.min(.72,radius*.66);
   // Prefer a safe position where the ordinary action really selects this
   // terminal. Some catalogue stations share a room with a door or lift.
   const at=nearby(game,station,p,{min,max:radius,visible:true,accept})||(!p.job?null:nearby(game,station,p,{min,max:radius,visible:true}));if(!at)return false;stopActivity(game,p);Object.assign(p,at,{yaw:aim(at),pitch:0});return true;
  }});
  case 'addHuman':return addHuman(game);
  case 'removeHuman':return removeHuman(game,command.slot);
  case 'addHunter':return addHunter(game,command.type);
  case 'removeHunter':return removeHunter(game);
  case 'ai':{
   if(!['human','hunter','all'].includes(command.side)||typeof command.enabled!=='boolean')return bad('คำสั่งไม่ถูกต้อง');
   if(command.side!=='hunter'){s.humansAI=command.enabled;if(!command.enabled)for(const p of Object.values(game.players))if(p.bot)stopActivity(game,p);}
   if(command.side!=='human'){s.huntersAI=command.enabled;if(!command.enabled)for(const g of actualHunters(game))if(g.slot==null)stopActivity(game,g);}
   return ok(command.enabled?'เปิด AI แล้ว':'ปิด AI แล้ว');
  }
  case 'timer':if(typeof command.paused!=='boolean')return bad('คำสั่งไม่ถูกต้อง');s.timerPaused=command.paused;return ok(s.timerPaused?'หยุดเวลาแล้ว':'เวลาเดินต่อแล้ว');
  case 'warp':{
   const p=own(game),at=p&&destinationPoint(game,command.target,p);if(!at)return bad('จุดนี้ยังไม่ปลอดภัย');
   stopActivity(game,p);Object.assign(p,at,{pitch:0});return ok('วาร์ปแล้ว',{selfChanged:true});
  }
  case 'spawn':if(!['ground','inventory'].includes(command.where))return bad('คำสั่งไม่ถูกต้อง');return spawnItem(game,command.type,command.where);
  case 'restore':{
   const batch=command.target==='all'?[...Object.values(game.players),...actualHunters(game)]:[own(game)];let n=0;
   for(const p of batch)if(restoreActor(game,p))n++;return n?ok('คืนพลังและคูลดาวน์แล้ว',{selfChanged:true}):bad('ไม่มีตัวละคร');
  }
  default:return bad('คำสั่งไม่ถูกต้อง');
 }
}
