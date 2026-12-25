export const MAX_HUMANS = 4;
export const MAX_PLAYERS = MAX_HUMANS + 1;

// The host owns this snapshot. A role request only affects its sender's slot.
export function createRoom(difficulty = "normal") {
  return { slots: [0], ghostSlot: null, swapRequested: false, difficulty };
}

export function syncMembers(room, guests) {
  const previous = room.slots;
  room.slots = [0, ...guests].sort((a, b) => a - b);
  const full = room.slots.length === MAX_PLAYERS;
  if (!room.slots.includes(room.ghostSlot) || (!full && room.swapRequested)) {
    room.ghostSlot = null;
    room.swapRequested = false;
  }
  // When four humans are already seated, the new arrival replaces the bot.
  if (full && room.ghostSlot === null) {
    room.ghostSlot = guests.find((slot) => !previous.includes(slot)) ?? guests.at(-1);
  }
}

export function chooseRole(room, slot, role) {
  if (!room.slots.includes(slot)) return;
  if (role === "ghost" && (room.ghostSlot === null || room.swapRequested)) {
    room.ghostSlot = slot;
    room.swapRequested = false;
  }
  if (role === "human" && room.ghostSlot === slot) {
    // Keep one ghost until another player accepts the swap. Re-selecting ghost cancels it.
    if (room.slots.length === MAX_PLAYERS) room.swapRequested = true;
    else room.ghostSlot = null;
  }
}

export function canStart(room) {
  const humans = room.slots.length - Number(room.ghostSlot !== null);
  return room.slots.length >= 2 && humans <= MAX_HUMANS && !room.swapRequested;
}
