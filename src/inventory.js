import {hospitalStairStep} from "./hospital-plan.js";
import { practiceSandbox } from "./practice-authority.js";
import { clear, distance, sight } from "./floor.js";
import { updateFloor } from "./stairs.js";
import { REACH } from "./reach.js";
import { cctvUnlocked } from "./power.js";

import {CAPACITY} from "./inventory-capacity.js";
export {CAPACITY} from "./inventory-capacity.js";
// Host-owned seconds of usable illumination, tied to an individual item ID.
export const LIGHT_BATTERY_SECONDS = 180;
export const LIGHT_NORMAL_RANGE=14, LIGHT_EMERGENCY_RANGE=3;
export const LIGHT_NORMAL_DRAIN=.25;
// Quota is frozen at the start of the round, not recomputed on a death,
// rescue or disconnect. It belongs to the survivor, not a client packet.
export function flashlightStunLimit(count){return count<=1?5:count===2?4:count<=4?3:2;}
export function remainingLightStuns(player){return Math.max(0,Number.isInteger(player?.lightStunsLeft)?player.lightStunsLeft:0);}
export function spendLightStun(player){if(!remainingLightStuns(player))return false;player.lightStunsLeft--;return true;}
export function lightCharge(item) {
  return item?.type === "light" && Number.isFinite(item.battery)
    ? Math.max(0, Math.min(LIGHT_BATTERY_SECONDS, item.battery)) : 0;
}
export const lightPercent = item => lightCharge(item) * 100 / LIGHT_BATTERY_SECONDS;
// The one initial flashlight is issued once by the round host. Its ID
// stays reserved even after destruction; a new item cannot replace it.
const issuedLight=new WeakMap();
export function activeLight(player) {
  const id=issuedLight.get(player);
  return player?.items?.find(item=>item.type==="light"&&(id==null||item.id===id))||null;
}
export const usableLight = player => lightCharge(activeLight(player)) > 0;
export const canIlluminate = player => !!activeLight(player);
export const lightRange = player => !canIlluminate(player)?0:usableLight(player)?LIGHT_NORMAL_RANGE:LIGHT_EMERGENCY_RANGE;
export function drainLight(player, seconds) {
  if (!player?.light || player.eliminated || player.hidden || player.camera != null) return;
  const item=activeLight(player);
  if(item){
    const elapsed=Number.isFinite(seconds)?Math.max(0,seconds):0;
    const left=lightCharge(item)-elapsed;item.battery=left>1e-9?left:0;
  }
  // At zero the same flashlight switches to a weak emergency beam.
  if (!canIlluminate(player)) player.light=false;
}
// Definitions describe a type. Only the host creates item instances, in pickup order.
export const itemTypes = {
  light: { name: "ไฟฉาย" },
  ward: { name: "ยันต์" },
  medkit: { name: "กล่องพยาบาล" },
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

export function issueInitialLight(game,player) {
  if(!player||game.roundOutcomeRoster&&!(player.bot&&practiceSandbox(game))||issuedLight.has(player)||player.eliminated||full(player)||carrying(player,"light")||
     !Object.values(game.players||{}).includes(player))return null;
  const item={id:game.nextItemId++,type:"light",battery:LIGHT_BATTERY_SECONDS};
  const limit=game.flashlightStunLimit??flashlightStunLimit(Object.keys(game.players).length);
  if(!Number.isInteger(player.lightStunsTotal)){player.lightStunsTotal=limit;player.lightStunsLeft=limit;}
  issuedLight.set(player,item.id);player.items.push(item);return item;
}
export function addItem(game, type, player) {
  // All other acquisition paths (drawers, quest rewards, bots) are barred
  // from ever creating another flashlight.
  if (type==="light"||type==="medkit"||player.eliminated || full(player) || !itemLimitAllows(game,player,type)) return null;
  const item = { id: game.nextItemId++, type };
  player.items.push(item);
  return item;
}

// Try the space ahead, then either side. Sample the entire short path so a
// drop cannot cross a desk, wall or the middle partition of a staircase.
function placeDrop(game, player) {
  const { x, z, floor, yaw } = player;
  for (const r of [1.15, 0.64]) {
    for (const angle of [0, 0.53, -0.53, 1.1, -1.1, 1.65, -1.65, 2.3, -2.3, Math.PI]) {
      const point = { x, z, floor,...(player.v2?{v2:true}:{}) };
      const dx = -Math.sin(yaw + angle) * r / 6, dz = -Math.cos(yaw + angle) * r / 6;
      let valid = true;
      for (let i = 0; i < 6; i++) {
        if(game.hospital)Object.assign(point,hospitalStairStep(point,point.x+dx,point.z+dz));
        else{point.x += dx;point.z += dz;}
        if (!clear(point.x, point.z, point.floor, game.stage !== "search", cctvUnlocked(game),game)) {
          valid = false;
          break;
        }
        updateFloor(point,point.z-dz);
      }
      if (valid && sight(player, point, game) && game.drops.every((d) => distance(d, point) > 0.44)) return point;
    }
  }
  return { x, z, floor,...(player.v2?{v2:true}:{}) };
}

export function dropItem(game, player, id) {
  if (player.eliminated || player.hidden) return false;
  const index = player.items.findIndex((item) => item.id === id);
  if (index < 0) return false;
  const [item] = player.items.splice(index, 1);
  if(item.type==="light"){
    // Destroy permanently, even for a disconnect/death inventory cleanup.
    // Invalidate old torch-on packets from this ownership/life epoch.
    player.light=false;player.lightEpoch=(player.lightEpoch??player.hits??0)+1;player.lightAwaitOff=true;
    return true;
  }
  game.drops.push({ ...placeDrop(game, player), item });
  return true;
}

export function nearbyDrop(game, player) {
  if (player.eliminated || player.hidden) return null;
  let nearest = null, best = Infinity;
  for (const d of game.drops) {
    if(d.item?.type==="light")continue; // stale/forged legacy ground item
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
  if (!d || d.item.type==="light" || d.item.id !== id || !itemLimitAllows(game,player,d.item.type)) return false;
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
