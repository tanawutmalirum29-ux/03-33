import { clear, distance, sight } from "./floor.js";
import { updateFloor } from "./stairs.js";
import { REACH } from "./reach.js";
import { cctvUnlocked } from "./power.js";

export const CAPACITY = 4;
// Host-owned seconds of usable illumination, tied to an individual item ID.
export const LIGHT_BATTERY_SECONDS = 180;
export function lightCharge(item) {
  return item?.type === "light" && Number.isFinite(item.battery)
    ? Math.max(0, Math.min(LIGHT_BATTERY_SECONDS, item.battery)) : 0;
}
export const lightPercent = item => lightCharge(item) * 100 / LIGHT_BATTERY_SECONDS;
export function activeLight(player) {
  const lights = player?.items?.filter(item => item.type === "light") || [];
  return lights.find(item => lightCharge(item) > 0) || lights[0] || null;
}
export const usableLight = player => lightCharge(activeLight(player)) > 0;
export function drainLight(player, seconds) {
  // There is only one illuminated source. If it expires in this tick,
  // switch to the next charged light in belt order and spend the remainder.
  if (!player.light || player.eliminated || player.hidden || player.camera != null) return;
  let remaining = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  for (const item of player.items) {
    if (remaining <= 0) break;
    const charge = lightCharge(item);
    if (charge <= 0) continue;
    const consumed = Math.min(charge, remaining);
    item.battery = Math.max(0, charge - consumed);
    remaining -= consumed;
  }
  if (!usableLight(player)) player.light = false;
}
// Definitions describe a type. Only the host creates item instances, in pickup order.
export const itemTypes = {
  light: { name: "ไฟฉาย" },
  ward: { name: "ยันต์" },
  fuse: { name: "ฟิวส์" },
  key: { name: "กุญแจ" },
  tape: { name: "เทปเสียง" },
  log: { name: "สมุดเวร" },
  film: { name: "ฟิล์ม" },
};

export const full = (player) => player.items.length >= CAPACITY;
export const carrying = (player, type) => player.items.some((item) => item.type === type);
// Hospital quest fuses are deliberately carried one at a time, including
// recovered drops and voluntary team handoffs. Dorm/legacy rules stay intact.
export const itemLimitAllows = (game, player, type) => !(game?.hospital?.questMode && type === "fuse" && carrying(player,"fuse"));

export function addItem(game, type, player) {
  if (player.eliminated || full(player) || !itemLimitAllows(game,player,type)) return null;
  const item = { id: game.nextItemId++, type, ...(type === "light" ? { battery: LIGHT_BATTERY_SECONDS } : {}) };
  player.items.push(item);
  return item;
}

// Try the space ahead, then either side. Sample the entire short path so a
// drop cannot cross a desk, wall or the middle partition of a staircase.
function placeDrop(game, player) {
  const { x, z, floor, yaw } = player;
  for (const r of [1.15, 0.64]) {
    for (const angle of [0, 0.53, -0.53, 1.1, -1.1, 1.65, -1.65, 2.3, -2.3, Math.PI]) {
      const point = { x, z, floor };
      const dx = -Math.sin(yaw + angle) * r / 6, dz = -Math.cos(yaw + angle) * r / 6;
      let valid = true;
      for (let i = 0; i < 6; i++) {
        point.x += dx;
        point.z += dz;
        if (!clear(point.x, point.z, point.floor, game.stage !== "search", cctvUnlocked(game),game)) {
          valid = false;
          break;
        }
        updateFloor(point);
      }
      if (valid && sight(player, point, game) && game.drops.every((d) => distance(d, point) > 0.44)) return point;
    }
  }
  return { x, z, floor };
}

export function dropItem(game, player, id) {
  if (player.eliminated || player.hidden) return false;
  const index = player.items.findIndex((item) => item.id === id);
  if (index < 0) return false;
  const [item] = player.items.splice(index, 1);
  game.drops.push({ ...placeDrop(game, player), item });
  if (item.type === "light" && !usableLight(player)) player.light = false;
  return true;
}

export function nearbyDrop(game, player) {
  if (player.eliminated || player.hidden) return null;
  let nearest = null, best = Infinity;
  for (const d of game.drops) {
    const range = distance(player, d);
    if (range > REACH.pickup || !sight(player, d, game)) continue;
    const ahead = (player.x - d.x) * Math.sin(player.yaw) + (player.z - d.z) * Math.cos(player.yaw);
    // Prefer what the player faces when several items are in reach.
    const score = range - 0.75 * ahead;
    if (score < best) {
      nearest = d;
      best = score;
    }
  }
  return nearest;
}

export function pickUpDrop(game, player, id) {
  if (player.eliminated || full(player)) return false;
  const d = nearbyDrop(game, player);
  if (!d || d.item.id !== id || !itemLimitAllows(game,player,d.item.type)) return false;
  game.drops.splice(game.drops.indexOf(d), 1);
  // Preserve identity, but a recovered item goes to the end of this belt.
  player.items.push(d.item);
  return true;
}

export const wardCount = (p) => p.items.filter((item) => item.type === "ward").length;

export function spendWard(player, requested) {
  if (player.eliminated) return false;
  // A quick-use command can take the oldest ward. A specific ID must still
  // belong to this player, even if another pickup moved the displayed slots.
  const index = player.items.findIndex(({ type, id }) => type === "ward" && (requested === true || requested === id));
  if (index === -1) return false;
  player.items.splice(index, 1);
  return true;
}
