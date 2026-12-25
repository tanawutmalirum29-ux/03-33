import { ECHO, tap } from "./echo.js";
import { distance, sight } from "./floor.js";
import { cctvDoor, cctvUnlocked } from "./power.js";

export const jobs = {
  runner: { name: "นักวิ่ง", skill: "ย่องไว", cooldown: 24, duration: 5,
    detail: "เดินและวิ่งเร็วขึ้น 20% 5 วินาที เดินเงียบ แต่การวิ่งยังมีเสียง" },
  medic: { name: "พยาบาล", skill: "คุ้มกัน", cooldown: 38, duration: 4,
    detail: "ป้องกันตัวเองและเพื่อนที่มองเห็นในระยะ 6 เมตรจากการถูกจับ 4 วินาที" },
  blind: { name: "คนตาบอด", skill: "เคาะไม้เท้า", cooldown: 26, duration: ECHO.duration,
    detail: "มองใกล้เป็นเงาสีเทา เคาะส่งคลื่นทะลุพื้น รู้พื้นที่คร่าว ๆ ของผีทั้ง 2 ชั้น 9 วินาที เพื่อนรู้ 4 วินาที ผีใกล้ ๆ อาจได้ยิน" },
  guard: { name: "รปภ.", skill: "สตันผี", cooldown: 28, duration: 3,
    detail: "เล็งผีที่มองเห็นบนชั้นเดียวกันในระยะ 6 เมตรหยุดนิ่ง 3 วินาที" },
};
export const ghosts = {
  warden: { name: "ผู้เฝ้าชั้น", skill: "เร่งล่า", cooldown: 23, duration: 3,
    detail: "เร่งความเร็ว 35% นาน 3 วินาที ไฟฉายที่มีแบตหยุดผีได้ การมองเฉย ๆ ไม่หยุด" },
  doll: { name: "หุ่นพยาบาล", skill: "พุ่ง", cooldown: 19, duration: 1.45,
    detail: "เตือนก่อนพุ่ง 0.25 วิ แล้วพุ่งเร็วสองเท่า 1.2 วิ หยุดหรือเปลี่ยนทิศได้" },
  blackout: { name: "เงาไฟดับ", skill: "ดับไฟ", cooldown: 30, duration: 3,
    detail: "ดับไฟฉายผู้เล่นที่มองเห็นในระยะ 9 เมตรนาน 3 วินาที ใช้ฝ่าไฟฉายได้ แต่ไม่ฝ่ายันต์หรือสตัน" },
};
export const skillOf = (actor) => actor.job ? jobs[actor.job] : ghosts[actor.type];
export const dark = (g, p) => g.type === "blackout" && g.power > 0 && distance(g, p) <= 9 && sight(g, p);
export function boost(actor) {
  const slow=actor.beamResisting||1;
  if (!actor.power) return slow;
  if (actor.job) return actor.job === "runner" ? 1.2 : 1;
  return slow*(actor.type === "doll" ? (actor.power>1.2?1:2) : actor.type === "warden" ? 1.35 : 1);
}
export function tickPower(actor, dt) {
  actor.recharge = Math.max(0, actor.recharge - dt);
  actor.power = Math.max(0, actor.power - dt);
}
export const GUARD_STUN_RANGE = 6;
export function guardCanStun(game, actor) {
  const g = game?.ghost;
  if (!g?.active || g.delay || game.result || !actor || actor.job !== "guard" || actor.eliminated ||
      actor.hidden || actor.camera != null || actor.recharge > 0 ||
      ![2,3].includes(actor.floor) || actor.floor !== g.floor) return false;
  const range=distance(actor,g);
  if(!Number.isFinite(range)||range>GUARD_STUN_RANGE||!sight(actor,g))return false;
  const horizontal=Math.hypot(actor.x-g.x,actor.z-g.z);
  // Aim within a generous 100 degree cone; vertical stairs retain sight checks.
  if(horizontal>.05&&(!Number.isFinite(actor.yaw)||((actor.x-g.x)*Math.sin(actor.yaw)+(actor.z-g.z)*Math.cos(actor.yaw))/horizontal < Math.cos(50*Math.PI/180)))return false;
  // The closed CCTV shutter is a physical obstruction as well as a wall.
  if (!cctvUnlocked(game) && actor.floor === 2 && (actor.x-cctvDoor.x)*(g.x-cctvDoor.x)<0) {
    const t = (cctvDoor.x-actor.x)/(g.x-actor.x);
    if (Math.abs(actor.z+t*(g.z-actor.z)-cctvDoor.z)<cctvDoor.d/2) return false;
  }
  return true;
}
export function stunGhost(game, seconds) {
  const g = game.ghost;
  // A shorter guard stun must never erase time from a stronger talisman.
  g.stun = Math.max(g.stun || 0, seconds);
  Object.assign(g,{power:0, victim:null, windup:0, trail:null, search:null, noises:[], heard:null, frozen:false, beamHold:0, beamRest:0, beamResisting:false});
}
export const canBreakLight = g => g.type==="blackout" && g.active && !g.delay && !g.stun && !g.recharge && g.frozen;
export function activate(game, actor) {
  const g = game.ghost;
  if (actor.eliminated || actor.recharge || actor.hidden) return;
  if (actor === g && (!g.active || g.delay || g.stun || (g.frozen&&!canBreakLight(g)))) return;
  if (actor.job === "guard" && !guardCanStun(game,actor)) return;
  const skill = skillOf(actor);
  actor.recharge = skill.cooldown;
  actor.power = skill.duration;
  if(actor===g&&canBreakLight({...g,recharge:0})) { g.frozen=false; g.beamHold=0; g.beamRest=1.5; g.beamResisting=false; }
  if (actor.job === "blind") tap(game, actor);
  if (actor.job === "medic") {
    for (const p of Object.values(game.players))
      if (!p.eliminated && !p.hidden && distance(actor, p) <= 6 && sight(actor, p)) p.shield = p.shield || skill.duration;
  }
  if (actor.job === "guard") stunGhost(game,skill.duration);
}
