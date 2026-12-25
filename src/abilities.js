import { ECHO, tap } from "./echo.js";
import { distance, sight, together } from "./floor.js";

export const jobs = {
  runner: { name: "นักวิ่ง", skill: "ย่องไว", cooldown: 24, duration: 5,
    detail: "เดินและวิ่งเร็วขึ้น 20% โดยไม่ส่งเสียงให้บอทได้ยิน 5 วินาที" },
  medic: { name: "พยาบาล", skill: "คุ้มกัน", cooldown: 38, duration: 4,
    detail: "ป้องกันตัวเองและเพื่อนที่มองเห็นในระยะ 6 เมตรจากการถูกจับ 4 วินาที" },
  blind: { name: "คนตาบอด", skill: "เคาะไม้เท้า", cooldown: 26, duration: ECHO.duration,
    detail: "มองใกล้เป็นเงาสีเทา เคาะส่งคลื่นทะลุพื้น เห็นผีทั้ง 2 ชั้น 9 วินาที เพื่อนเห็น 4 วินาที ผีใกล้ ๆ อาจได้ยิน" },
  guard: { name: "รปภ.", skill: "ตรวจจับ", cooldown: 28, duration: 8,
    detail: "บอกระยะและทำเครื่องหมายผีบนแผนที่ให้เพื่อนชั้นเดียวกัน 8 วินาที" },
};
export const ghosts = {
  warden: { name: "ผู้เฝ้าชั้น", skill: "เร่งล่า", cooldown: 23, duration: 4,
    detail: "ถูกไฟฉายส่องจะหยุดนิ่ง ใช้เร่งล่าเพื่อเพิ่มความเร็ว 22% นาน 4 วินาที" },
  doll: { name: "หุ่นพยาบาล", skill: "พุ่ง", cooldown: 19, duration: 1.2,
    detail: "หยุดทันทีเมื่อคนจ้อง แม้ปิดไฟอยู่ เมื่อพ้นสายตาจึงพุ่งเร็วสองเท่าได้ 1.2 วินาที" },
  blackout: { name: "เงาไฟดับ", skill: "ดับไฟ", cooldown: 30, duration: 3,
    detail: "ถูกไฟฉายส่องจะหยุดนิ่ง ก่อนโดนส่องใช้สกิลดับไฟฉายคนในระยะ 9 เมตร 3 วินาที" },
};
export const skillOf = (actor) => actor.job ? jobs[actor.job] : ghosts[actor.type];
export const dark = (g, p) => g.type === "blackout" && g.power > 0 && distance(g, p) <= 9 && sight(g, p);
export function boost(actor) {
  if (!actor.power) return 1;
  if (actor.job) return actor.job === "runner" ? 1.2 : 1;
  return actor.type === "doll" ? 2 : actor.type === "warden" ? 1.22 : 1;
}
export function tickPower(actor, dt) {
  actor.recharge = Math.max(0, actor.recharge - dt);
  actor.power = Math.max(0, actor.power - dt);
}
export function activate(game, actor) {
  const g = game.ghost;
  if (actor.eliminated || actor.recharge || actor.hidden) return;
  if (actor === g && (!g.active || g.delay || g.frozen || g.stun)) return;
  if (actor.job === "guard" && (!g.active || g.delay || !together(g, actor))) return;
  const skill = skillOf(actor);
  actor.recharge = skill.cooldown;
  actor.power = skill.duration;
  if (actor.job === "blind") tap(game, actor);
  if (actor.job === "medic") {
    for (const p of Object.values(game.players))
      if (!p.eliminated && !p.hidden && distance(actor, p) <= 6 && sight(actor, p)) p.shield = Math.max(p.shield, skill.duration);
  }
  if (actor.job === "guard") {
    game.scanFloor = actor.floor;
    game.scan = skill.duration;
  }
}
export const detected = (game, p) => !p.eliminated && game.scan > 0 && game.scanFloor === p.floor && together(game.ghost, p) && !game.ghost.delay;
