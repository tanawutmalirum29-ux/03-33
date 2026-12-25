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
// An explicitly selected free mode survives role changes. With no real
// survivor to issue instructions the bots must play autonomously, even
// when the host previously selected assistant mode.
export const hasRealSurvivor = room => realSlots(room).some(slot=>slot!==room.ghostSlot);
const isBotMode = mode => mode === "assistant" || mode === "free";
export function effectiveBotMode(room) {
  if (!hasRealSurvivor(room)) return "free";
  const choice = Object.hasOwn(room,"botModePreference") ? room.botModePreference : room.botMode;
  return isBotMode(choice) ? choice : "assistant";
}
function refreshBotMode(room) {
  // A pre-preference snapshot may already contain an explicit botMode.
  // Older room snapshots have neither field and inherit assistant.
  if (!Object.hasOwn(room,"botModePreference")) room.botModePreference = isBotMode(room.botMode) ? room.botMode : null;
  room.botMode = effectiveBotMode(room);
}
export function chooseBotMode(room, mode) {
  if (!isBotMode(mode) || !bots(room).length || !hasRealSurvivor(room)) return false;
  if (room.botModePreference === mode && room.botMode === mode) return false;
  room.botModePreference = mode;
  refreshBotMode(room);
  return true;
}
const humanCount = room => room.slots.length - Number(room.ghostSlot !== null);
export const canAddBot = room => humanCount(room) < MAX_HUMANS && room.slots.length < MAX_PLAYERS;

export function createRoom(difficulty = "normal", name = "") {
  return { slots: [0], botSlots: [], ghostSlot: null, swapRequested: false, botMode: "assistant", botModePreference: null, difficulty, careers: { 0: "runner" }, names: {0:displayName(name,0)}, ghostType: "warden" };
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

export function removeBot(room) {
  const slot = bots(room).at(-1);
  if (slot === undefined) return false;
  room.botSlots = room.botSlots.filter(id=>id!==slot);
  room.slots = room.slots.filter(id=>id!==slot);
  clearSeat(room,slot);
  return true;
}

export function syncMembers(room, guests) {
  const previous = realSlots(room);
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
  refreshBotMode(room);
}

export function chooseRole(room, slot, role) {
  if (!room.slots.includes(slot) || isBotSeat(room,slot)) return;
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
  refreshBotMode(room);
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
  if (slot === (room.ghostSlot ?? 0) && Object.hasOwn(ghosts, ghostType)) room.ghostType = ghostType;
}

// A name request affects only the connection that sent it.
export function chooseName(room,slot,name){
  if(!room.slots.includes(slot)||isBotSeat(room,slot)||typeof name!=="string")return false;
  room.names??={};
  room.names[slot]=displayName(name,slot);
  return true;
}
