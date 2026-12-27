import { stairAt, crossStair, dormHeight } from "./dorm-plan.js";
import { isHospitalFloor,elevation,hospitalStairHeight,hospitalStairAt } from "./hospital-plan.js";
// Metres. Both floors share X/Z. The two flights meet at the same elevation
// across a U-shaped landing, so changing the logical floor cannot jump the eye.
export const RISE = 3.8, START = 0.32, RUN = 3.32, TURN = 4.58, END = 5.6;
export const stairs = [
  { id: "main", name: "บันไดหลัก", x: 0, z: 5.4, dir: 1, landing: 3.5 },
  { id: "fire", name: "บันไดหนีไฟ", x: 14.2, z: -23.4, dir: -1, landing: -21.5 },
];
export const depth = (s, p) => s.dir * (p.z - s.z);
export const lane = (s, p) => (p.x - s.x) * s.dir;
export const point = (s, side, d) => ({ x: s.x + s.dir * side, z: s.z + s.dir * d });
export const sideOf = (floor) => floor === 2 ? 0.91 : -0.91;
export const foot = (s, floor) => point(s, sideOf(floor), -0.85);
export const onStair = (p) => p?.v2 ? stairAt(p) : isHospitalFloor(p?.floor)?hospitalStairAt(p):p && stairs.find((s) => Math.abs(lane(s,p)) < 1.81 && depth(s,p) >= 0 && depth(s,p) <= END);
export function height(p) {
  if(isHospitalFloor(p.floor))return p.transit?.y??hospitalStairHeight(p);
  if(p.v2||p.floor===1||p.floor===4)return dormHeight(p);
  const floor = p.floor === 2 ? -RISE : 0;
  const s = onStair(p);
  if (!s) return floor;
  const t = Math.min(1, Math.max(0,(depth(s,p)-START)/RUN));
  return floor + (p.floor === 2 ? 1 : -1) * t * RISE / 2;
}
export function updateFloor(p,oldZ=p.z) {
  if(p.v2)return crossStair(p,oldZ);
  if(isHospitalFloor(p.floor))return;
  const s = onStair(p);
  if (s && depth(s,p) > START + RUN) p.floor = lane(s,p) > 0 ? 2 : 3;
}

export function stairClear(x, z, floor, powered) {
  const s = z > 0 ? stairs[0] : stairs[1];
  const d = (z - s.z) * s.dir, u = (x - s.x) * s.dir;
  if (d <= -0.34) return null;
  if (Math.abs(u) >= 1.56 || d > END - 0.24 || (s.id === "fire" && !powered)) return false;
  if (d > START + RUN + 0.24) return true;
  return floor === 2 ? u > 0.34 : u < -0.34;
}

// Stairs are ordinary walkable space. Only the closed fire gate needs a prompt.
export function stairHint(game, p) {
  if(game.dorm)return p.x>23&&!game.dorm.done.includes("fireKey")?"บันได C · กุญแจอยู่ห้องแม่บ้าน ชั้น 2":"";
  const fire = stairs[1];
  return !game.hospital && game.stage === "search" && Math.abs(lane(fire, p)) < 1.8 && depth(fire, p) > -2.4
    ? "บันไดหนีไฟล็อกอยู่ · คืนไฟที่ชั้น 3" : "";
}
export function stairLabel(p) {
  const s = isHospitalFloor(p.floor)?hospitalStairAt(p):onStair(p);
  if (!s) return "";
  if(isHospitalFloor(p.floor))return "บันได "+s.id;
  if(p.v2)return "บันได "+s.id+" · ชั้น "+p.floor;
  return s.name + (depth(s, p) >= START + RUN ? " · ชานพัก" : " · ชั้น 2–3");
}
