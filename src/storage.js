import {actorInMap} from "./world-dimension.js";
import { tickHospitalHide } from "./hospital.js";
import { allRooms, distance, roomsOn, sight } from "./floor.js";
import { HIDE, hideWindow } from "./hunt.js";
import { REACH } from "./reach.js";

export const hideable = (n) => [301, 304, 305, 307, 310, 312, 201, 204, 206, 207, 210, 211].includes(n);
export const lockers = allRooms.map(({ number, wing, side, z }) => ({
  number, x: wing + side * 3.4, z: z - 3.1,
}));
export const locker = (n) => lockers.find((p) => p.number === n);
export const storageFor = (n) => !hideable(n) ? "cupboards" : [304, 201, 211].includes(n) ? "lowerDrawers" : "drawers";
export const fileRooms = roomsOn(2).filter((r) => r.wing);
export const fileDrawers = fileRooms.flatMap(({ number, wing, side, z }) =>
  Array.from({ length: 12 }, (_, index) => ({
    number, index, x: wing + side * (4.68 + 0.87 * Math.floor(index / 4)),
    y: 0.26 + (index % 4) * 0.46, z: z + 1.46,
  })));

export function storageState() {
  return {
    drawers: 0, lowerDrawers: 0, cupboards: 0, storageMoves: 0,
    files: fileRooms.map(() => 0), markedFiles: fileRooms.map(() => Math.floor(Math.random() * 12)),
    fileWardTaken: false,
  };
}

// Aim at a stable slot in the cabinet, even while its tray is moving.
function fileAt(p,game) {
  const forward = -Math.cos(p.yaw);
  if (p.floor !== 2 || forward < 0.5) return;
  const dx = -Math.sin(p.yaw), dy = Math.tan(p.pitch);
  return fileDrawers.find((tray) => {
    const depth = (tray.z - p.z) / forward;
    return depth > 0 && depth < REACH.files && Math.abs(p.x + dx * depth - tray.x) <= 0.435 &&
      Math.abs((p.crouch?1.13:1.57) + dy * depth - tray.y) <= 0.23 && sight(p, {...tray,floor:2}, game);
  });
}
export const bit = (n) => 1 << (n >= 300 ? n - 301 : n - 201 + 12);
export const opened = (game, type, number, index) => type === "files"
  ? !!(game.files[number - 207] & (1 << index)) : !!(game[type] & bit(number));
export const occupied = (game, n) => Object.values(game.players).some((p) => actorInMap(game,p) && !p.eliminated && p.hidden === n);

export function containerAt(game, player) {
  if (player.eliminated || player.hidden) return null;
  const file = fileAt(player,game);
  if (file) return { type: "files", number: file.number, index: file.index };
  const floor = roomsOn(player.floor);
  // The slightly wider range can overlap a desk and wardrobe at the edges.
  // Select the nearest visible target instead of letting a distant cupboard
  // override the desk the player is already standing beside.
  let target, cabinet, nearest = REACH.storage;
  for (const room of floor) {
    for (const [p, isCabinet] of [[room, false], [locker(room.number), true]]) {
      const d = distance(p, player);
      if (d < nearest && sight(player, {...p,floor:player.floor}, game)) {
        nearest = d;
        target = p;
        cabinet = isCabinet ? p : null;
      }
    }
  }
  if (cabinet) {
    const n = cabinet.number;
    if (!hideable(n)) return { type: "cupboards", number: n };
    if (occupied(game, n)) return { kind: "locked", text: "มีคนซ่อนอยู่ในตู้นี้แล้ว" };
    const g = game.ghost;
    if (g.active && !g.delay && !g.stun && !g.frozen && distance(player, g) < 2.5 && sight(player, g, game))
      return { kind: "locked", text: "ผีมองอยู่ สลัดให้หลุดก่อน" };
    return { kind: "hide", number: n, text: "เข้าไปซ่อนในตู้" };
  }
  const room = target;
  if (!room) return;
  // Project the centre of the screen onto the divider between the trays.
  const front = { x: room.x - room.side * 0.52, z: room.z };
  const split = -Math.atan2((player.crouch?1.13:1.57) - 0.47, Math.max(0.57, distance(player, front)));
  return { type: player.pitch < split ? "lowerDrawers" : "drawers", number: room.number };
}

function leave(p) {
  p.hidden = 0;
  p.hideTime = 0;
}

export function useStorage(game, p, { kind, number, type, index }) {
  if (p.eliminated) return;
  if (kind === "toggle") {
    if (type === "files") game.files[number - 207] ^= 1 << index;
    else game[type] ^= bit(number);
    game.storageMoves++;
    return;
  }
  if (kind === "hide") {
    const at = locker(number);
    p.quiet = hideWindow(game, p, number, { x: at.x, z: at.z + 0.94 });
    // Stand directly in front of the doors when emerging, on a clear tile.
    Object.assign(p, { x: at.x, z: at.z + 0.94, hidden: number, hideTime: 0, light: false, running: false });
    p.yaw = Math.PI;
    p.pitch = 0;
  }
}

export function updateHiding(p, input, dt, game) {
  if(p.hospitalHide)return tickHospitalHide(game,p,input,dt);
  if (p.eliminated || !p.hidden) return false;
  const exit = input?.use;
  if (input) input.use = input.ward = input.skill = input.drop = false;
  if (exit) {
    leave(p);
    return true;
  }
  // A separate spirit lives inside the wardrobe. Its timer, scare and
  // eviction never create a sound clue or change the main ghost's route.
  p.hideTime += dt;
  if (p.hideTime + 1e-9 >= p.quiet + HIDE.grace) {
    p.ejections++;leave(p);
  }
  return true;
}

export function closetThreat(p) {
  if (p?.eliminated || !p?.hidden || p.hospitalHide || p.hideTime + 1e-9 < p.quiet) return 0;
  return Math.min(1, (p.hideTime - p.quiet) / HIDE.grace + 0.01);
}
