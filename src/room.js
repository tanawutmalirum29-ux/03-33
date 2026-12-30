import {normalizeMinorPerks,validMinorPerks,recommendedMinorPerks} from "./minor-perks.js";
import {botRandomPerk} from "./bot-loadout.js";
import {resolveScope} from "./map-scope.js";
import {botLevels} from "./bot-level.js";
import {V2_PLAYERS,liveMap} from "./lobby-session.js";
import { eligibleHumanPerks, resolveHumanPerk } from "./survivor-perks.js";
import { eligiblePerks, resolvePerk } from "./ghost-perks.js";
import { displayName } from "./player-name.js";
import { jobs, ghosts } from "./abilities.js";
export const MAX_HUMANS = 4;
export const MAX_PLAYERS = MAX_HUMANS + 1;
export const GHOST_SEAT=MAX_HUMANS;
export {V2_PLAYERS,liveMap};
export const V2_ACTORS=10,V2_HUMANS=8;
const expanded=room=>room.map==="hospital"||room.dormV2===true;
export const capacity=room=>expanded(room)?V2_PLAYERS:MAX_PLAYERS;
export const actorCapacity=room=>expanded(room)?V2_ACTORS:MAX_PLAYERS;
export const survivorSeats=room=>expanded(room)?V2_HUMANS:MAX_HUMANS;
export const seatCount=room=>survivorSeats(room)+(room.second?2:1);
export function ghostCard(room,index){
  const first=survivorSeats(room);
  return index===first?room:index===first+1?room.second:undefined;
}
const ghostCards=room=>room.second?[room,room.second]:[room];
export const hunterCard=(room,slot)=>ghostCards(room).find(card=>slot!=null&&card.ghostSlot===slot);
export const SEAT_REQUEST_MS=15000;
const ROOM_DIFFICULTIES=Object.keys(botLevels);
const LEGACY_DIFFICULTIES=ROOM_DIFFICULTIES.filter(key=>key!=="expert");
export const difficultyLabels=Object.freeze(Object.fromEntries(Object.entries(botLevels).map(([key,value])=>[key,value.name])));
// The host can choose before adding any opponent, and the selection survives roster edits.
export function cycleRoomDifficulty(room,slot){
 if(slot!==0||!room?.slots?.includes(0))return false;
 const levels=expanded(room)?ROOM_DIFFICULTIES:LEGACY_DIFFICULTIES;
 room.difficulty=levels[(levels.indexOf(room.difficulty)+1)%levels.length];
 return true;
}


// Actor/connection IDs must not change when a player moves between cards.
// Human seats are ordered explicitly; null means empty. The ghost is an
// independent seat, with an explicit enabled flag to distinguish AI/vacant.
const bots = room => room.botSlots ?? [];
export const isBotSeat = (room, slot) => bots(room).includes(slot);
export const realSlots = room => room.slots.filter(slot => !isBotSeat(room,slot));
export const ghostPresent=room=>room.ghostSlot!=null||room.ghostEnabled!==false;
const validIndex=(room,index)=>Number.isInteger(index)&&index>=0&&index<seatCount(room);
const humans=room=>room.humanSeats??[
  ...room.slots.filter(id=>!hunterCard(room,id)),
  ...Array(survivorSeats(room)).fill(null)
].slice(0,survivorSeats(room));
export function seatAt(room,index){
  if(!validIndex(room,index))return undefined;
  const card=ghostCard(room,index);
  if(card)return ghostPresent(card)?card.ghostSlot:undefined;
  return humans(room)[index]??undefined;
}
// Wire tokens explicitly distinguish an empty seat from the anonymous AI ghost.
export const seatToken=(room,index)=>{
  const id=seatAt(room,index);
  return id===undefined?"empty":id===null?"ghost-bot":id;
};
export const seatIndex=(room,slot)=>slot!=null&&room.ghostSlot===slot?survivorSeats(room):
  slot!=null&&room.second?.ghostSlot===slot?survivorSeats(room)+1:humans(room).indexOf(slot);
export const waitingSlots=room=>realSlots(room).filter(slot=>seatIndex(room,slot)<0);
export const hasBots = room => ghostCards(room).some(c=>ghostPresent(c)&&c.ghostSlot===null) || bots(room).length > 0;
export const hasRealSurvivor = room => realSlots(room).some(slot=>humans(room).includes(slot));
export const effectiveBotMode = () => "free";
function refreshBotMode(room){room.botMode="free";room.botModePreference="free";}
export function chooseBotMode(room){refreshBotMode(room);return false;}
export const humanCount = room => humans(room).filter(id=>id!==null).length;
export const canAddBot = room => humanCount(room) < survivorSeats(room) && room.slots.length < actorCapacity(room) && !waitingSlots(room).length;
function normalizeSeats(room){
  if(!Array.isArray(room.humanSeats))room.humanSeats=humans(room);
  if(expanded(room)){room.second??=secondCard();while(room.humanSeats.length<V2_HUMANS)room.humanSeats.push(null);}
  room.ghostEnabled=ghostPresent(room);
  room.seatRequests??=[];
  room.seatRequestSerial??=0;
}
const secondCard=()=>({ghostEnabled:false,ghostSlot:null,ghostType:"doll",ghostRandom:false,ghostPerk:"lightborn"});
export function createRoom(difficulty = "normal", name = "", mode = false) {
  // Boolean remains available for the isolated legacy engine tests. Live
  // callers pass a canonical map; there is no playable V1 selection.
  const map=typeof mode==="string"?liveMap(mode):undefined;
  const dormV2=map?map==="dorm":mode===true;
  const extra={...(map?{map,mapScope:"auto"}:{}),dormV2,...(map||dormV2?{second:secondCard()}:{})};
  return { ...extra,slots:[0], humanSeats:[0,...Array(survivorSeats(extra)-1).fill(null)], botSlots:[], ghostSlot:null, ghostEnabled:false, seatRequests:[], seatRequestSerial:0,
    rescuePilot:true, archiveMode:false, botMode:"free", botModePreference:"free", difficulty,
    careers:{0:"runner"}, names:{0:displayName(name,0)}, ghostType:"warden", ghostRandom:false, ghostPerk:"lightborn", humanPerks:{0:"composure"} };
}

function clearSeat(room, slot) {
  delete room.careers[slot];
  if(room.humanPerks)delete room.humanPerks[slot];
  if(room.humanMinorPerks)delete room.humanMinorPerks[slot];
  if(room.ghostChoices)delete room.ghostChoices[slot];
  if (room.names) delete room.names[slot];
}
// Seated configuration describes the actual occupant, not the card number.
const ghostChoice=card=>({ghostType:card.ghostType,ghostRandom:card.ghostRandom===true,ghostPerk:card.ghostPerk,...(card.ghostMinorPerks?.length?{ghostMinorPerks:[...card.ghostMinorPerks]}:{})});
function rememberGhostChoice(room,card){
  if(card.ghostSlot==null)return;
  (room.ghostChoices??={})[card.ghostSlot]=ghostChoice(card);
}
function restoreGhostChoice(room,card,slot){
  const choice=room.ghostChoices?.[slot];
  if(choice&&Object.hasOwn(ghosts,choice.ghostType))Object.assign(card,ghostChoice(choice));
}
function setGhost(room,slot,enabled){
  if(room.ghostSlot!==slot||room.ghostEnabled!==enabled){room.ghostPerk="lightborn";delete room.ghostMinorPerks;}
  room.ghostSlot=slot;
  room.ghostEnabled=enabled;
}
export function addGhostBot(room,requester=0,index=survivorSeats(room)){
  normalizeSeats(room);
  const card=ghostCard(room,index);
  if(requester!==0||!card||ghostPresent(card))return false;
  setGhost(card,null,true);
  return true;
}
export function removeGhostBot(room,requester=0,index=survivorSeats(room)){
  normalizeSeats(room);
  const card=ghostCard(room,index);
  if(requester!==0||!card||!ghostPresent(card)||card.ghostSlot!==null)return false;
  setGhost(card,null,false);
  return true;
}

export function addBot(room,index=humans(room).indexOf(null)) {
  normalizeSeats(room);
  if(!canAddBot(room)||!Number.isInteger(index)||index<0||index>=survivorSeats(room)||seatAt(room,index)!==undefined)return false;
  // IDs remain independent from visual placement. A real connection always
  // takes precedence over a bot in its actor ID.
  const slot = Array.from({length: actorCapacity(room) - 1}, (_,i)=>actorCapacity(room)-1-i).find(id=>!room.slots.includes(id));
  if (slot === undefined) return false;
  room.botSlots ??= [];
  room.botSlots.push(slot);
  room.humanSeats[index]=slot;
  room.slots = [...room.slots,slot].sort((a,b)=>a-b);
  room.names ??= {};
  room.names[slot] = "บอท " + (slot + 1);
  room.careers[slot] = Object.keys(jobs).find(job =>
    !room.slots.some(id => id !== slot && !hunterCard(room,id) && room.careers[id] === job)
  ) ?? Object.keys(jobs)[slot % Object.keys(jobs).length];
  refreshBotMode(room);
  return true;
}

const roomPerks=(room,card=room)=>eligiblePerks(card.ghostRandom?"random":card.ghostType,humanCount(room)>=2);
export {roomPerks};
function normalizeRoomPerk(room){
  for(const slot of humans(room))if(slot!==null&&room.humanPerks?.[slot]&&!eligibleHumanPerks(jobs[room.careers[slot]]).includes(room.humanPerks[slot]))room.humanPerks[slot]="composure";
  for(const c of ghostCards(room))if(!roomPerks(room,c).includes(c.ghostPerk))c.ghostPerk="lightborn";
}
export function chooseGhostPerk(room,slot,id){
  const card=hunterCard(room,slot);
  if(!card||!room.slots.includes(slot)||!roomPerks(room,card).includes(id))return false;
  card.ghostPerk=id;return true;
}
export function chooseHumanPerk(room,slot,id){
  if(!realSlots(room).includes(slot)||seatIndex(room,slot)<0||hunterCard(room,slot)||
      !eligibleHumanPerks(jobs[room.careers[slot]]).includes(id))return false;
  room.humanPerks??={};room.humanPerks[slot]=id;return true;
}
export function chooseMinorPerks(room,slot,ids){
  if(!realSlots(room).includes(slot)||seatIndex(room,slot)<0)return false;
  const card=hunterCard(room,slot),side=card?"hunters":"survivors";
  if(!validMinorPerks(side,ids))return false;
  if(card){card.ghostMinorPerks=[...ids];}
  else{(room.humanMinorPerks??={})[slot]=[...ids];}
  return true;
}
export function resolveHumanMinorPerks(room){
  return Object.fromEntries(humans(room).filter(id=>id!==null).map(id=>[id,isBotSeat(room,id)?recommendedMinorPerks("survivors",room.careers[id]):normalizeMinorPerks("survivors",room.humanMinorPerks?.[id])]));
}
export function resolveHumanPerks(room,random=Math.random){
  const choices={},count=humanCount(room),map=room.map??(room.dormV2?"dorm":null);
  const context={map,scope:map?resolveScope(room.mapScope??"auto",count):null,survivors:count,hunters:ghostCards(room).filter(ghostPresent).length};
  for(const slot of humans(room))if(slot!==null)
    choices[slot]=resolveHumanPerk(isBotSeat(room,slot)?botRandomPerk("survivors",room.careers[slot],room.difficulty,context):room.humanPerks?.[slot]||"composure",jobs[room.careers[slot]],random)||"composure";
  return choices;
}
export function roomFor(room,slot){
  normalizeRoomPerk(room);
  const {ghostPerk,ghostMinorPerks,ghostChoices,humanPerks={},humanMinorPerks={},seatRequests=[],seatRequestSerial,...rest}=room;
  if(room.second&&slot!==room.second.ghostSlot){
    const {ghostPerk,ghostMinorPerks,...publicCard}=room.second;
    rest.second=publicCard;
  }
  const sameSide=Object.fromEntries(humans(room).filter(id=>id!==null&&!isBotSeat(room,id)).map(id=>[id,humanPerks[id]||"composure"]));
  return {...rest,seatRequests:seatRequests.filter(r=>r.from===slot||r.to===slot),...(slot===room.ghostSlot?{ghostPerk,...(ghostMinorPerks?{ghostMinorPerks}:{})}:humans(room).includes(slot)?{humanPerks:sameSide,...(Object.keys(humanMinorPerks).length?{humanMinorPerks:Object.fromEntries(Object.keys(sameSide).filter(id=>humanMinorPerks[id]).map(id=>[id,humanMinorPerks[id]]))}:{})}:{})};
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
  const oldCard=ghostCard(room,old),newCard=ghostCard(room,index);
  if(oldCard&&newCard){
    // Capture both choices before setGhost resets a replaced owner's perk.
    // Move the character, random-selection flag and perk with each occupant.
    // This also preserves a displaced AI's type and an empty card's template.
    const fromChoice=ghostChoice(oldCard),otherChoice=ghostChoice(newCard);
    setGhost(oldCard,typeof other==="number"?other:null,other!==undefined);
    setGhost(newCard,from,true);
    Object.assign(oldCard,otherChoice);Object.assign(newCard,fromChoice);
    normalizeRoomPerk(room);
    return true;
  }
  if(oldCard)rememberGhostChoice(room,oldCard);
  if(newCard)rememberGhostChoice(room,newCard);
  if(oldCard){
    // A human replacing a real ghost keeps their own actor/identity. A
    // survivor AI can take over the ghost role without an extra actor ID.
    if(typeof other==="number"&&isBotSeat(room,other)){
      removeBot(room,other);setGhost(oldCard,null,true);
    }else setGhost(oldCard,typeof other==="number"?other:null,typeof other==="number"||other===null);
    if(typeof other==="number"&&!isBotSeat(room,other)&&oldCard.ghostSlot===other)restoreGhostChoice(room,oldCard,other);
  }else if(old>=0){
    room.humanSeats[old]=typeof other==="number"?other:null;
  }else if(typeof other==="number"&&isBotSeat(room,other)){
    removeBot(room,other);
  }
  if(newCard){setGhost(newCard,from,true);restoreGhostChoice(room,newCard,from);}
  else room.humanSeats[index]=from;
  normalizeRoomPerk(room);
  return true;
}

// The wire includes the seat token the client actually saw, and the source
// position. Reject a stale click instead of targeting a replacement occupant.
export function requestSeat(room,from,index,expected,fromIndex,now=Date.now()){
  normalizeSeats(room);pruneSeatRequests(room,now);
  if(!validIndex(room,index)||!realSlots(room).includes(from)||seatIndex(room,from)!==fromIndex||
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
  const actual = [0, ...new Set(guests.filter(slot=>Number.isInteger(slot)&&slot>0&&slot<capacity(room)))].sort((a,b)=>a-b);
  // Preserve the position of a bot whose ID was taken by a real guest, but
  // reset its personal data. Departures cannot leave a phantom occupant.
  for (const slot of bots(room)) if (actual.includes(slot)) clearSeat(room,slot);
  room.botSlots = bots(room).filter(slot=>!actual.includes(slot));
  room.slots = [...actual,...room.botSlots].sort((a,b)=>a-b);
  room.humanSeats=room.humanSeats.map(id=>room.slots.includes(id)?id:null);
  for(const card of ghostCards(room))if(card.ghostSlot!==null&&!actual.includes(card.ghostSlot))setGhost(card,null,false);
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
  // Reset departed identities as well as names/jobs; a later connection
  // reusing the actor's numeric ID must not inherit a prior chosen perk.
  for(const key of Object.keys(room.humanMinorPerks??{}))if(!room.slots.includes(Number(key)))delete room.humanMinorPerks[key];
  for(const key of Object.keys(room.humanPerks??{}))if(!room.slots.includes(Number(key)))delete room.humanPerks[key];
  for(const key of Object.keys(room.ghostChoices??{}))if(!actual.includes(Number(key)))delete room.ghostChoices[key];
  for (const slot of room.slots) room.careers[slot] ??= "runner";
  room.names ??= {};
  for(const key of Object.keys(room.names))if(!room.slots.includes(Number(key)))delete room.names[key];
  for(const slot of room.slots)room.names[slot]=displayName(room.names[slot],slot);
  pruneSeatRequests(room,now);
  normalizeRoomPerk(room);refreshBotMode(room);
}

// Compatibility entry point for old role-only clients; no implicit takeover
// of an occupied real seat and no forcing others out to return to a human.
export function chooseRole(room, slot, role) {
  normalizeSeats(room);
  if (!realSlots(room).includes(slot)||pendingSeatRequest(room,slot)) return false;
  const from=seatIndex(room,slot);
  const index=role==="ghost"?survivorSeats(room):role==="human"?room.humanSeats.indexOf(null):-1;
  if(role==="human"&&from>=0&&from<survivorSeats(room))return true;
  if(index<0||index===from)return false;
  const other=seatAt(room,index);
  if(typeof other==="number"&&!isBotSeat(room,other))return false;
  return requestSeat(room,slot,index,seatToken(room,index),from).ok;
}

export function canStart(room) {
  const count = humanCount(room);
  return realSlots(room).includes(0)&&(room.second||room.slots.length>=2)&&ghostCards(room).some(ghostPresent)&&
    count>0&&count<=survivorSeats(room)&&!waitingSlots(room).length&&!(room.seatRequests??[]).length&&
    ghostCards(room).every(c=>c.ghostSlot===null||realSlots(room).includes(c.ghostSlot));
}

// A peer may choose only its own profession. The host sets a bot's type.
export function chooseAbilities(room, slot, job, ghostType, index) {
  if (!room.slots.includes(slot) || isBotSeat(room,slot)) return;
  if (Object.hasOwn(jobs, job)) room.careers[slot] = job;
  const card=index==null?(hunterCard(room,slot)??room):ghostCard(room,index);
  if (card&&ghostPresent(card)&&slot === (card.ghostSlot ?? 0)) {
    if(ghostType==="random")card.ghostRandom=true;
    else if(Object.hasOwn(ghosts,ghostType)){
      if(ghostType==="osman"&&ghostCards(room).some(other=>other!==card&&ghostPresent(other)&&!other.ghostRandom&&other.ghostType==="osman"))return;
      card.ghostType=ghostType;card.ghostRandom=false;}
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

// Keep the host's own ghost as the primary actor for local HUD and input.
// Every guest gets the same orientation for their own role in stateFor.
export function roundHunters(room,random=Math.random,minorBots=false){
  const cards=ghostCards(room).filter(ghostPresent).sort((a,b)=>Number(b.ghostSlot===0)-Number(a.ghostSlot===0));
  const explicitOsman=cards.find(card=>!card.ghostRandom&&card.ghostType==="osman");let osmanUsed=false;
  const [first,second]=cards.map(card=>{
    let type=resolveGhostType(card,random);
    if(type==="osman"&&(osmanUsed||explicitOsman&&card!==explicitOsman)){
      const other=Object.keys(ghosts).filter(k=>k!=="osman");type=other[Math.min(other.length-1,Math.max(0,Math.floor(random()*other.length)))];
    }
    if(type==="osman")osmanUsed=true;
    const perk=resolvePerk(card.ghostSlot===null?botRandomPerk("hunters",type,room.difficulty,{map:room.map,scope:room.map==="hospital"||room.map==="dorm"?resolveScope(room.mapScope??"auto",humanCount(room)):null,survivors:humanCount(room),hunters:cards.length}):card.ghostPerk,type,humanCount(room)>=2,random);
    const minorPerks=card.ghostSlot===null&&minorBots?recommendedMinorPerks("hunters",type,{map:room.map,scope:room.map==="hospital"?resolveScope(room.mapScope??"auto",humanCount(room)):null,survivors:humanCount(room),hunters:cards.length,level:room.difficulty}):normalizeMinorPerks("hunters",card.ghostMinorPerks);
    return {slot:card.ghostSlot,type,perk,...(minorPerks.length?{minorPerks}:{})};
  });
  return {ghostSlot:first.slot,ghostType:first.type,ghostPerk:first.perk,...(first.minorPerks?{ghostMinorPerks:first.minorPerks}:{}),secondGhost:second};
}

export function canChangeDormMode(room,dormV2){
 if(room.map)return false;
 if(typeof dormV2!=="boolean")return false;
 if(dormV2)return true;
 return room.slots.every(id=>id<MAX_PLAYERS)&&humanCount(room)<=MAX_HUMANS&&
   (!room.second||!ghostPresent(room.second))&&!(room.seatRequests??[]).length;
}
export function changeDormMode(room,dormV2){
 if(!canChangeDormMode(room,dormV2))return false;
 const seats=humans(room).filter(id=>id!==null);
 room.dormV2=dormV2;
 if(dormV2)room.second??=secondCard();else delete room.second;
 room.humanSeats=[...seats,...Array(survivorSeats(room)-seats.length).fill(null)];
 room.seatRequests=[];
 normalizeRoomPerk(room);return true;
}

// Upgrade a pre-release saved lobby without changing any existing slot IDs.
// A hospital cap8 save expands to ten; legacy dorm saves migrate to V2.
export function normalizeLiveRoom(room,map=room.map){
 room.map=liveMap(map);room.dormV2=room.map==="dorm";
 room.mapScope=room.mapScope==="full"?"full":"auto";
 normalizeSeats(room);return room;
}

// The two live maps share the same ten actor slots; changing map in the
// lobby preserves identities, selected roles, perks, bots and seat consent.
export function changeLiveMap(room,requester,map){
 if(requester!==0||!room?.slots?.includes(0)||!["dorm","hospital"].includes(map))return false;
 normalizeLiveRoom(room,map);return true;
}
