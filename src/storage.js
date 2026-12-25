import { allRooms, distance, roomsOn, sight } from "./floor.js";
import { HIDE, hideWindow } from "./hunt.js";

export const hideable = (n) => [301, 304, 305, 307, 310, 312, 201, 204, 206, 207, 210, 211].includes(n);
export const lockers = allRooms.map(({ number, wing, side, z }) => ({
  number, x: wing + side * 3.4, z: z - 3.1,
}));
export const locker = (n) => lockers.find((p) => p.number === n);
export const storageFor = (n) => hideable(n) ? "drawers" : "cupboards";
export const bit = (n) => 1 << (n >= 300 ? n - 301 : n - 201 + 12);
export const opened = (game, type, number) => !!(game[type] & bit(number));
export const occupied = (game, n) => Object.values(game.players).some((p) => p.hidden === n);

export function containerAt(game, player) {
  if (player.hidden) return null;
  const near = (p) => distance(p, player) < 2 && sight(player, p);
  const floor = roomsOn(player.floor);
  const cabinet = floor.map(({ number }) => locker(number)).find(near);
  if (cabinet) {
    const n = cabinet.number;
    if (!hideable(n)) return { type: "cupboards", number: n };
    if (occupied(game, n)) return { kind: "locked", text: "มีคนซ่อนอยู่ในตู้นี้แล้ว" };
    if (player.cooldown > 0) return {
      kind: "locked", text: "ซ่อนได้อีกใน " + Math.ceil(player.cooldown) + " วิ",
    };
    const g = game.ghost;
    if (g.active && !g.delay && !g.stun && !g.frozen && distance(player, g) < 2.5 && sight(player, g))
      return { kind: "locked", text: "ผีมองอยู่ สลัดให้หลุดก่อน" };
    return { kind: "hide", number: n, text: "เข้าไปซ่อนในตู้" };
  }
  const room = floor.find(near);
  return room && { type: "drawers", number: room.number };
}

function leave(p) {
  p.hidden = 0;
  p.hideTime = 0;
  p.cooldown = HIDE.cooldown;
}

export function useStorage(game, p, { kind, number, type }) {
  if (kind === "toggle") {
    game[type] ^= bit(number);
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

export function updateHiding(p, input, dt) {
  p.cooldown = Math.max(0, p.cooldown - dt);
  if (!p.hidden) return false;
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
    p.ejections++;
    leave(p);
  }
  return true;
}

export function closetThreat(p) {
  if (!p?.hidden || p.hideTime + 1e-9 < p.quiet) return 0;
  return Math.min(1, (p.hideTime - p.quiet) / HIDE.grace + 0.01);
}
