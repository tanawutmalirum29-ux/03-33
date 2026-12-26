import { eligibleHumanPerks, resolveHumanPerk } from "./survivor-perks.js";
import { eligiblePerks, resolvePerk } from "./ghost-perks.js";
import { displayName } from "./player-name.js";
import { jobs, ghosts } from "./abilities.js";
export const MAX_HUMANS = 4;
export const MAX_PLAYERS = MAX_HUMANS + 1;
export const GHOST_SEAT=MAX_HUMANS;
export const SEAT_REQUEST_MS=15000;
const ROOM_DIFFICULTIES=Object.freeze(["easy","normal","hard"]);
export const difficultyLabels=Object.freeze({easy:"ง่าย",normal:"ปกติ",hard:"ยาก"});
// The host can choose before adding any opponent, and the selection survives roster edits.
export function cycleRoomDifficulty(room,slot){
 if(slot!==0||!room?.slots?.includes(0))return false;
 const i=ROOM_DIFFICULTIES.indexOf(room.difficulty);
 room.difficulty=ROOM_DIFFICULTIES[(i+1)%ROOM_DIFFICULTIES.length];
 return true;
}


// Actor/connection IDs must not change when a player moves between cards.
// Human seats are ordered explicitly; null means empty. The ghost is an
// independent seat, with an explicit enabled flag to distinguish AI/vacant.
const bots = room => room.botSlots ?? [];
export const isBotSeat = (room, slot) => bots(room).includes(slot);
export const realSlots = room => room.slots.filter(slot => !isBotSeat(room,slot));
export const ghostPresent=room=>room.ghostSlot!=null||room.ghostEnabled!==false;
const validIndex=index=>Number.isInteger(index)&&index>=0&&index<MAX_PLAYERS;
const humans=room=>room.humanSeats??[
  ...room.slots.filter(id=>id!==room.ghostSlot),
  ...Array(MAX_HUMANS).fill(null)
].slice(0,MAX_HUMANS);
export function seatAt(room,index){
  if(!validIndex(index))return undefined;
  if(index===GHOST_SEAT)return ghostPresent(room)?room.ghostSlot:undefined;
  return humans(room)[index]??undefined;
}
// Wire tokens explicitly distinguish an empty seat from the anonymous AI ghost.
export const seatToken=(room,index)=>{
  const id=seatAt(room,index);
  return id===undefined?"empty":id===null?"ghost-bot":id;
};
export const seatIndex=(room,slot)=>room.ghostSlot===slot&&slot!==null?GHOST_SEAT:humans(room).indexOf(slot);
export const waitingSlots=room=>realSlots(room).filter(slot=>seatIndex(room,slot)<0);
export const hasBots = room => (ghostPresent(room)&&room.ghostSlot === null) || bots(room).length > 0;
export const hasRealSurvivor = room => realSlots(room).some(slot=>humans(room).includes(slot));
export const effectiveBotMode = () => "free";
function refreshBotMode(room){room.botMode="free";room.botModePreference="free";}
export function chooseBotMode(room){refreshBotMode(room);return false;}
const humanCount = room => humans(room).filter(id=>id!==null).length;
export const canAddBot = room => humanCount(room) < MAX_HUMANS && room.slots.length < MAX_PLAYERS && !waitingSlots(room).length;
function normalizeSeats(room){
  if(!Array.isArray(room.humanSeats))room.humanSeats=humans(room);
  room.ghostEnabled=ghostPresent(room);
  room.seatRequests??=[];
  room.seatRequestSerial??=0;
}
export function createRoom(difficulty = "normal", name = "") {
  return { slots:[0], humanSeats:[0,null,null,null], botSlots:[], ghostSlot:null, ghostEnabled:false, seatRequests:[], seatRequestSerial:0,
    rescuePilot:true, archiveMode:false, botMode:"free", botModePreference:"free", difficulty,
    careers:{0:"runner"}, names:{0:displayName(name,0)}, ghostType:"warden", ghostRandom:false, ghostPerk:"lightborn", humanPerks:{0:"composure"} };
}

function clearSeat(room, slot) {
  delete room.careers[slot];
  if(room.humanPerks)delete room.humanPerks[slot];
  if (room.names) delete room.names[slot];
}
function setGhost(room,slot,enabled){
  if(room.ghostSlot!==slot||room.ghostEnabled!==enabled)room.ghostPerk="lightborn";
  room.ghostSlot=slot;
  room.ghostEnabled=enabled;
}
export function addGhostBot(room,requester=0){
  normalizeSeats(room);
  if(requester!==0||ghostPresent(room))return false;
  setGhost(room,null,true);
  return true;
}
export function removeGhostBot(room,requester=0){
  normalizeSeats(room);
  if(requester!==0||!ghostPresent(room)||room.ghostSlot!==null)return false;
  setGhost(room,null,false);
  return true;
}

export function addBot(room,index=humans(room).indexOf(null)) {
  normalizeSeats(room);
  if(!canAddBot(room)||!Number.isInteger(index)||index<0||index>=MAX_HUMANS||seatAt(room,index)!==undefined)return false;
  // IDs remain independent from visual placement. A real connection always
  // takes precedence over a bot in its actor ID.
  const slot = Array.from({length: MAX_PLAYERS - 1}, (_,i)=>MAX_PLAYERS-1-i).find(id=>!room.slots.includes(id));
  if (slot === undefined) return false;
  room.botSlots ??= [];
  room.botSlots.push(slot);
  room.humanSeats[index]=slot;
  room.slots = [...room.slots,slot].sort((a,b)=>a-b);
  room.names ??= {};
  room.names[slot] = "บอท " + (slot + 1);
  room.careers[slot] = Object.keys(jobs).find(job =>
    !room.slots.some(id => id !== slot && id !== room.ghostSlot && room.careers[id] === job)
  ) ?? Object.keys(jobs)[slot % Object.keys(jobs).length];
  refreshBotMode(room);
  return true;
}

const roomPerks=room=>eligiblePerks(room.ghostRandom?"random":room.ghostType,humanCount(room)>=2);
export {roomPerks};
function normalizeRoomPerk(room){if(!roomPerks(room).includes(room.ghostPerk))room.ghostPerk="lightborn";}
export function chooseGhostPerk(room,slot,id){if(slot!==room.ghostSlot||slot===null||!room.slots.includes(slot)||!roomPerks(room).includes(id))return false;room.ghostPerk=id;return true;}
export function chooseHumanPerk(room,slot,id){
  if(!realSlots(room).includes(slot)||seatIndex(room,slot)<0||slot===room.ghostSlot||
      !eligibleHumanPerks(jobs[room.careers[slot]]).includes(id))return false;
  room.humanPerks??={};room.humanPerks[slot]=id;return true;
}
export function resolveHumanPerks(room,random=Math.random){
  const choices={};
  for(const slot of humans(room))if(slot!==null)
    choices[slot]=resolveHumanPerk(isBotSeat(room,slot)?"random":room.humanPerks?.[slot]||"composure",jobs[room.careers[slot]],random)||"composure";
  return choices;
}
export function roomFor(room,slot){
  const {ghostPerk,humanPerks={},seatRequests=[],seatRequestSerial,...rest}=room;
  const sameSide=Object.fromEntries(humans(room).filter(id=>id!==null&&!isBotSeat(room,id)).map(id=>[id,humanPerks[id]||"composure"]));
  return {...rest,seatRequests:seatRequests.filter(r=>r.from===slot||r.to===slot),...(slot===room.ghostSlot?{ghostPerk}:humans(room).includes(slot)?{humanPerks:sameSide}:{})};
}
export function resolveGhostPerk(room,type,random=Math.random){return resolvePerk(room.ghostSlot===null?"random":room.ghostPerk,type,humanCount(room)>=2,random);}

export function removeBot(room,slot=bots(room).at(-1)) {
  normalizeSeats(room);
  if (!bots(room).includes(slot)) return false;
  room.botSlots = room.botSlots.filter(id=>id!==slot);
  room.slots = room.slots.filter(id=>id!==slot);
  room.humanSeats=room.humanSeats.map(id=>id===slot?null:id);
  clearSeat(room,slot);
  normalizeRoomPerk(room);
  return true;
}

// Only a request addressed to the actual occupant may perform a real/real
// exchange. Both endpoints are bound to their original positions, not just IDs.
function requestValid(room,r,now){
  return r.expiresAt>now&&realSlots(room).includes(r.from)&&realSlots(room).includes(r.to)&&
    seatIndex(room,r.from)===r.fromIndex&&seatAt(room,r.toIndex)===r.to;
}
export function pruneSeatRequests(room,now=Date.now()){
  const previous=room.seatRequests??[];
  room.seatRequests=previous.filter(r=>requestValid(room,r,now));
  return previous.length-room.seatRequests.length;
}
export const pendingSeatRequest=(room,slot)=>(room.seatRequests??[]).find(r=>r.from===slot||r.to===slot);
function moveSeat(room,from,index){
  const old=seatIndex(room,from),other=seatAt(room,index);
  if(old===index)return false;
  if(old===GHOST_SEAT){
    // A human replacing a real ghost keeps their own actor/identity. A
    // survivor AI can take over the ghost role without an extra actor ID.
    if(typeof other==="number"&&isBotSeat(room,other)){
      removeBot(room,other);setGhost(room,null,true);
    }else setGhost(room,typeof other==="number"?other:null,typeof other==="number");
  }else if(old>=0){
    room.humanSeats[old]=typeof other==="number"?other:null;
  }else if(typeof other==="number"&&isBotSeat(room,other)){
    removeBot(room,other);
  }
  if(index===GHOST_SEAT)setGhost(room,from,true);
  else room.humanSeats[index]=from;
  normalizeRoomPerk(room);
  return true;
}

// The wire includes the seat token the client actually saw, and the source
// position. Reject a stale click instead of targeting a replacement occupant.
export function requestSeat(room,from,index,expected,fromIndex,now=Date.now()){
  normalizeSeats(room);pruneSeatRequests(room,now);
  if(!validIndex(index)||!realSlots(room).includes(from)||seatIndex(room,from)!==fromIndex||
    seatToken(room,index)!==expected||index===fromIndex)return {ok:false,reason:"stale"};
  const other=seatAt(room,index);
  if(pendingSeatRequest(room,from))return {ok:false,reason:"pending"};
  if(typeof other==="number"&&!isBotSeat(room,other)){
    if(pendingSeatRequest(room,other))return {ok:false,reason:"busy"};
    const request={id:++room.seatRequestSerial,from,to:other,fromIndex,toIndex:index,expiresAt:now+SEAT_REQUEST_MS};
    room.seatRequests.push(request);
    return {ok:true,status:"requested",request};
  }
  moveSeat(room,from,index);
  pruneSeatRequests(room,now);
  return {ok:true,status:"moved"};
}
export function replySeatRequest(room,slot,id,decision,now=Date.now()){
  normalizeSeats(room);pruneSeatRequests(room,now);
  const r=room.seatRequests.find(request=>request.id===id);
  const authorized=r&&(slot===r.to&&["accept","decline"].includes(decision)||slot===r.from&&decision==="cancel");
  if(!authorized)return {ok:false,reason:"stale"};
  // Consume once before applying. If either endpoint disconnected or moved,
  // pruning already invalidated the original offer.
  room.seatRequests=room.seatRequests.filter(request=>request.id!==id);
  if(decision==="accept")moveSeat(room,r.from,r.toIndex);
  pruneSeatRequests(room,now);
  return {ok:true,status:decision==="accept"?"swapped":decision==="decline"?"declined":"cancelled",request:r};
}

export function syncMembers(room, guests, now=Date.now()) {
  normalizeSeats(room);
  room.rescuePilot=true;room.archiveMode=false;
  const previous = realSlots(room);
  const actual = [0, ...new Set(guests.filter(slot=>Number.isInteger(slot)&&slot>0&&slot<MAX_PLAYERS))].sort((a,b)=>a-b);
  // Preserve the position of a bot whose ID was taken by a real guest, but
  // reset its personal data. Departures cannot leave a phantom occupant.
  for (const slot of bots(room)) if (actual.includes(slot)) clearSeat(room,slot);
  room.botSlots = bots(room).filter(slot=>!actual.includes(slot));
  room.slots = [...actual,...room.botSlots].sort((a,b)=>a-b);
  room.humanSeats=room.humanSeats.map(id=>room.slots.includes(id)?id:null);
  if(room.ghostSlot!==null&&!actual.includes(room.ghostSlot))setGhost(room,null,false);
  // New arrivals sit in a vacant human seat when possible, displacing a
  // companion AI if necessary. A fifth real arrival waits and selects a
  // role; they must never be assigned the ghost involuntarily.
  for(const slot of actual){
    if(seatIndex(room,slot)>=0)continue;
    let index=room.humanSeats.indexOf(null);
    if(index<0&&!previous.includes(slot)){
      const bot=room.humanSeats.find(id=>isBotSeat(room,id));
      if(bot!==undefined){index=room.humanSeats.indexOf(bot);removeBot(room,bot);}
    }
    if(index>=0)room.humanSeats[index]=slot;
  }
  for (const key of Object.keys(room.careers)) if (!room.slots.includes(Number(key))) delete room.careers[key];
  for (const slot of room.slots) room.careers[slot] ??= "runner";
  room.names ??= {};
  for(const key of Object.keys(room.names))if(!room.slots.includes(Number(key)))delete room.names[key];
  for(const slot of room.slots)room.names[slot]??=displayName("",slot);
  pruneSeatRequests(room,now);
  normalizeRoomPerk(room);refreshBotMode(room);
}

// Compatibility entry point for old role-only clients; no implicit takeover
// of an occupied real seat and no forcing others out to return to a human.
export function chooseRole(room, slot, role) {
  normalizeSeats(room);
  if (!realSlots(room).includes(slot)||pendingSeatRequest(room,slot)) return false;
  const from=seatIndex(room,slot);
  const index=role==="ghost"?GHOST_SEAT:role==="human"?room.humanSeats.indexOf(null):-1;
  if(role==="human"&&from>=0&&from<GHOST_SEAT)return true;
  if(index<0||index===from)return false;
  const other=seatAt(room,index);
  if(typeof other==="number"&&!isBotSeat(room,other))return false;
  return requestSeat(room,slot,index,seatToken(room,index),from).ok;
}

export function canStart(room) {
  const count = humanCount(room);
  return realSlots(room).includes(0)&&room.slots.length>=2&&ghostPresent(room)&&
    count>0&&count<=MAX_HUMANS&&!waitingSlots(room).length&&!(room.seatRequests??[]).length&&
    (room.ghostSlot===null||realSlots(room).includes(room.ghostSlot));
}

// A peer may choose only its own profession. The host sets a bot's type.
export function chooseAbilities(room, slot, job, ghostType) {
  if (!room.slots.includes(slot) || isBotSeat(room,slot)) return;
  if (Object.hasOwn(jobs, job)) room.careers[slot] = job;
  if (ghostPresent(room)&&slot === (room.ghostSlot ?? 0)) {
    if(ghostType==="random")room.ghostRandom=true;
    else if(Object.hasOwn(ghosts,ghostType)){room.ghostType=ghostType;room.ghostRandom=false;}
    normalizeRoomPerk(room);
  }
}

// A name request affects only the connection that sent it.
export function chooseName(room,slot,name){
  if(!room.slots.includes(slot)||isBotSeat(room,slot)||typeof name!=="string")return false;
  room.names??={};
  room.names[slot]=displayName(name,slot);
  return true;
}

// Only the host may configure a real AI seat; nobody assigns another real player's job.
export function chooseBotCareer(room,requester,slot,job){
  if(requester!==0||!isBotSeat(room,slot)||!Object.hasOwn(jobs,job))return false;
  room.careers[slot]=job;return true;
}
export function resolveGhostType(room,random=Math.random){
  const types=Object.keys(ghosts);
  return room.ghostRandom?types[Math.min(types.length-1,Math.max(0,Math.floor(random()*types.length)))]:room.ghostType;
}
