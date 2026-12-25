import { distance, north, south, sight, walkingDistance } from "./floor.js";

export const stairs = [
  { id: "main", name: "บันไดหลัก", x: 0, z: 5.16, landing: south, seconds: 2.8 },
  { id: "fire", name: "บันไดหนีไฟ", x: 14.2, z: -23.16, landing: north, seconds: 2 },
];
const open = (game, stair) => stair.id === "main" || game.stage !== "search";

export function stairAction(game, actor) {
  const stair = stairs.find((s) => distance(s, actor) < 2 && sight(s, actor));
  if (!stair || actor.hidden) return null;
  if (!open(game, stair)) return { kind: "locked", text: "บันไดหนีไฟล็อกอยู่ · คืนไฟที่ชั้น 3" };
  if (actor.stairWait > 0) return { kind: "locked", text: "ใช้บันไดอีกครั้งใน " + Math.ceil(actor.stairWait) + " วิ" };
  return { kind: "stair", stair, text: stair.name + (actor.floor === 3 ? " · ลงชั้น 2" : " · ขึ้นชั้น 3") };
}

export function takeStair(actor, stair) {
  actor.trip = { id: stair.id, time: 0, duration: stair.seconds };
  if (actor.job) actor.running = actor.light = false;
  else Object.assign(actor, { trail: null, search: null, windup: 0, victim: null, frozen: false });
}

export function travel(actor, input, dt) {
  actor.stairWait = Math.max(0, actor.stairWait - dt);
  const trip = actor.trip;
  if (!trip) return false;
  if (input) input.use = input.ward = input.skill = false;
  trip.time += dt;
  if (trip.time >= trip.duration) {
    const s = stairs.find((item) => item.id === trip.id);
    actor.floor = 5 - actor.floor;
    actor.trip = null;
    actor.stairWait = 4;
    actor.x = s.x;
    actor.z = s.landing;
    actor.pitch = 0;
    actor.yaw = (s.id === "main" ? 0 : Math.PI) + (actor.job ? 0 : Math.PI);
    if (actor.job) actor.shield = Math.max(actor.shield, 1.5);
  }
  return true;
}

// Pick a real landing via the ordinary navigation graph, never warp to a player.
export function nearestStair(game) {
  const g = game.ghost;
  let best = Infinity, chosen;
  for (const s of stairs) {
    if (!open(game, s)) continue;
    const d = walkingDistance(g, { x: s.x, z: s.landing });
    if (d < best) {
      best = d;
      chosen = s;
    }
  }
  return chosen;
}
