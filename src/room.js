import { eligiblePerks, resolvePerk } from "./ghost-perks.js";
import { displayName } from "./player-name.js";
import { jobs, ghosts } from "./abilities.js";
export const MAX_HUMANS = 4;
export const MAX_PLAYERS = MAX_HUMANS + 1;

// The host owns this snapshot. Bots occupy real actor IDs, but are never a
// WebRTC peer. A connection always takes precedence over a bot in its slot.
const bots = room => room.botSlots ?? [];
export const isBotSeat = (room, slot) => bots(room).includes(slot);
export const realSlots = room => room.slots.filter(slot => !isBotSeat(room,slot));
export const hasBots = room => room.ghostSlot === null || bots(room).length > 0;
// Legacy room snapshots are normalized: companion AI is always autonomous.
export const hasRealSurvivor = room => realSlots(room).some(slot=>slot!==room.ghostSlot);
export const effectiveBotMode = () => "free";
function refreshBotMode(room){room.botMode="free";room.botModePreference="free";}
export function chooseBotMode(room){refreshBotMode(room);return false;}
const humanCount = room => room.slots.length - Number(room.ghostSlot !== null);
export const canAddBot = room => humanCount(room) < MAX_HUMANS && room.slots.length < MAX_PLAYERS;

export function createRoom(difficulty = "normal", name = "") {
  return { slots: [0], botSlots: [], ghostSlot: null, swapRequested: false, rescuePilot:true, archiveMode:false, botMode: "free", botModePreference: "free", difficulty, careers: { 0: "runner" }, names: {0:displayName(name,0)}, ghostType: "warden", ghostRandom:false, ghostPerk:"lightborn" };
}

function clearSeat(room, slot) {
  delete room.careers[slot];
  if (room.names) delete room.names[slot];
}

export function addBot(room) {
  if (!canAddBot(room)) return false;
  // Fill from the far end, leaving the lowest IDs free for real arrivals.
  const slot = Array.from({length: MAX_PLAYERS - 1}, (_,i)=>MAX_PLAYERS-1-i).find(id=>!room.slots.includes(id));
  if (slot === undefined) return false;
  room.botSlots ??= [];
  room.botSlots.push(slot);
  room.slots = [...room.slots,slot].sort((a,b)=>a-b);
  room.names ??= {};
  room.names[slot] = "บอท " + (slot + 1);
  // Spread professions through a bot team rather than spawning identical
  // abilities. Existing real players keep their chosen jobs.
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
export function roomFor(room,slot){const {ghostPerk,...rest}=room;return slot===room.ghostSlot?room:rest;}
export function resolveGhostPerk(room,type,random=Math.random){return resolvePerk(room.ghostSlot===null?"random":room.ghostPerk,type,humanCount(room)>=2,random);}
export function removeBot(room,slot=bots(room).at(-1)) {
  if (!bots(room).includes(slot)) return false;
  room.botSlots = room.botSlots.filter(id=>id!==slot);
  room.slots = room.slots.filter(id=>id!==slot);
  clearSeat(room,slot);
  normalizeRoomPerk(room);
  return true;
}

export function syncMembers(room, guests) {
  room.rescuePilot=true;room.archiveMode=false;
  const previous = realSlots(room),previousGhost=room.ghostSlot;
  const actual = [0, ...new Set(guests.filter(slot=>Number.isInteger(slot)&&slot>0&&slot<MAX_PLAYERS))].sort((a,b)=>a-b);
  // If a real connection joins a bot's ID, reset its name and career;
  // retaining either from the bot (or a disconnected peer) is misleading.
  for (const slot of bots(room)) if (actual.includes(slot)) clearSeat(room,slot);
  room.botSlots = bots(room).filter(slot=>!actual.includes(slot));
  room.slots = [...actual,...room.botSlots].sort((a,b)=>a-b);
  if (!actual.includes(room.ghostSlot) || (room.slots.length < MAX_PLAYERS && room.swapRequested)) {
    room.ghostSlot = null;
    room.swapRequested = false;
  }
  // Five physical players still require one real ghost. When AI fills the
  // fifth seat, prefer freeing a bot rather than forcing a new human role.
  if (room.ghostSlot === null && actual.length === MAX_PLAYERS) {
    room.ghostSlot = actual.find(slot=>slot!==0&&!previous.includes(slot)) ?? actual.at(-1);
  }
  while (humanCount(room) > MAX_HUMANS && removeBot(room)) {}
  for (const key of Object.keys(room.careers)) if (!room.slots.includes(Number(key))) delete room.careers[key];
  for (const slot of room.slots) room.careers[slot] ??= "runner";
  room.names ??= {};
  for(const key of Object.keys(room.names))if(!room.slots.includes(Number(key)))delete room.names[key];
  for(const slot of room.slots)room.names[slot]??=displayName("",slot);
  if(previousGhost!==room.ghostSlot)room.ghostPerk="lightborn";
  normalizeRoomPerk(room);refreshBotMode(room);
}

export function chooseRole(room, slot, role) {
  if (!room.slots.includes(slot) || isBotSeat(room,slot)) return;
  const previousGhost=room.ghostSlot;
  if (role === "ghost" && (room.ghostSlot === null || room.swapRequested)) {
    room.ghostSlot = slot;
    room.swapRequested = false;
  }
  if (role === "human" && room.ghostSlot === slot) {
    // With AI teammates the host has no second real player to swap to.
    // Free one AI seat when needed so four humans + bot ghost is valid.
    if (room.slots.length === MAX_PLAYERS && bots(room).length) removeBot(room);
    if (room.slots.length === MAX_PLAYERS) room.swapRequested = true;
    else {
      room.ghostSlot = null;
      room.swapRequested = false;
    }
  }
  if(previousGhost!==room.ghostSlot)room.ghostPerk="lightborn";
  normalizeRoomPerk(room);refreshBotMode(room);
}

export function canStart(room) {
  const humans = humanCount(room);
  return realSlots(room).includes(0) && room.slots.length >= 2 &&
    humans > 0 && humans <= MAX_HUMANS && !room.swapRequested &&
    (room.ghostSlot === null || realSlots(room).includes(room.ghostSlot));
}

// A peer may choose only its own profession. The host sets a bot's type.
export function chooseAbilities(room, slot, job, ghostType) {
  if (!room.slots.includes(slot) || isBotSeat(room,slot)) return;
  if (Object.hasOwn(jobs, job)) room.careers[slot] = job;
  if (slot === (room.ghostSlot ?? 0)) {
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
