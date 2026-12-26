import { cancelRescueShield } from "./rescue.js";
import { LIGHT_RESIST_SECONDS, clearBeamCharge } from "./light-rules.js";
import { cancelListen, listening } from "./listen-perk.js";
import { humanSpeedMultiplier, humanCooldownMultiplier } from "./survivor-perks.js";
import { goldProtected, skillCooldown, stunMultiplier } from "./ghost-perks.js";
import { DASH, isCloaked, dashProtected, dashing, startDash, cancelDash } from "./ghost-powers.js";
import { cancelAttack, swinging } from "./ghost-combat.js";
import { ECHO, tap } from "./echo.js";
import { distance, sight } from "./floor.js";

export const jobs = {
  runner: { name: "นักวิ่ง", skill: "ย่องไว", cooldown: 24, duration: 5,
    detail: "เดินและวิ่งเร็วขึ้น 20% 5 วินาที เดินเงียบ แต่การวิ่งยังมีเสียง" },
  medic: { name: "พยาบาล", skill: "คุ้มกัน", cooldown: 38, duration: 4,
    detail: "ป้องกันตัวเองและเพื่อนที่มองเห็นในระยะ 6 เมตรจากการถูกจับ 4 วินาที" },
  blind: { name: "คนตาบอด", skill: "เคาะไม้เท้า", cooldown: 26, duration: ECHO.duration,
    detail: "มองใกล้เป็นเงาสีเทา เคาะส่งคลื่นทะลุพื้น เห็นรูปทรงชัดของผีทั้ง 2 ชั้น 9 วินาที เพื่อนเห็น 4 วินาที ผีใกล้ ๆ อาจได้ยิน" },
  guard: { name: "รปภ.", skill: "สตันผี", cooldown: 28, duration: 3,
    detail: "เล็งผีที่มองเห็นบนชั้นเดียวกันในระยะ 6 เมตรหยุดนิ่ง 3 วินาที" },
};
export const ghosts = {
  warden: { name: "ผู้เฝ้าชั้น", skill: "พุ่งกระชาก", cooldown: 18, duration: DASH.windup+DASH.distance/DASH.speed,
    detail: "เตรียม 0.35 วิ พุ่งล็อกทิศ 7 เมตร ต้านสตั้นระหว่างพุ่ง ชนเสียจังหวะ 0.8 วิ ต้องกดตีแยก" },
  doll: { name: "หุ่นพยาบาล", skill: "ฟื้นคืนสภาพ", cooldown: 0, duration: 0, passive:true,
    detail: "ติดตัว ระยะสตั้นลดลง 60% เช่น ยันต์ 5 วิ เหลือ 2 วิ" },
  blackout: { name: "เงาไฟดับ", skill: "หายในความมืด", cooldown: 25, duration: 6,
    detail: "ล่องหน 6 วิ ไฟฉายและ รปภ. หยุดไม่ได้ เหลือเสียงฝีเท้าเบา ยันต์เล็งโดนเท่านั้น กดตีเปิดเผยตัว" },
};
export const skillOf = (actor) => actor.job ? jobs[actor.job] : ghosts[actor.type];
export function boost(actor,running=true) {
  const slow=actor.beamResisting||1;
  return slow*(actor.rageTime>0?1.15:1)*(actor.job==="runner"&&actor.power>0?1.2:1)*humanSpeedMultiplier(actor,running);
}
export function tickPower(actor, dt) {
  actor.recharge = Math.max(0, actor.recharge - dt);
  actor.power = Math.max(0, actor.power - dt);
}
export const GUARD_STUN_RANGE = 6;
export function guardCanStun(game, actor) {
  const g = game?.ghost;
  if (!g?.active || g.delay || g.stunRest || isCloaked(g) || dashProtected(g) || goldProtected(g) || game.result || !actor || actor.job !== "guard" || actor.eliminated ||
      actor.hidden || actor.camera != null || actor.recharge > 0 ||
      ![2,3].includes(actor.floor) || actor.floor !== g.floor) return false;
  const range=distance(actor,g);
  if(!Number.isFinite(range)||range>GUARD_STUN_RANGE||!sight(actor,g,game))return false;
  const horizontal=Math.hypot(actor.x-g.x,actor.z-g.z);
  // Aim within a generous 100 degree cone; vertical stairs retain sight checks.
  if(horizontal>.05&&(!Number.isFinite(actor.yaw)||((actor.x-g.x)*Math.sin(actor.yaw)+(actor.z-g.z)*Math.cos(actor.yaw))/horizontal < Math.cos(50*Math.PI/180)))return false;
  return true;
}
export function stunGhost(game, seconds) {
  const g = game.ghost;
  if(g.stunRest>0||dashProtected(g)||goldProtected(g))return false;
  const beamRest=g.frozen?Math.max(g.beamRest||0,LIGHT_RESIST_SECONDS):g.beamRest||0;
  // Multiply per-ghost passive; a shorter stun cannot erase a stronger one.
  g.stun = Math.max(g.stun || 0, seconds*stunMultiplier(g,game.installed||0));
  clearBeamCharge(game);
  cancelDash(g);
  cancelListen(g);
  cancelAttack(g);
  Object.assign(g,{power:0, victim:null, windup:0, trail:null, search:null, noises:[], heard:null, frozen:false, beamHold:0, beamRest, beamResisting:false});
  return true;
}
export const canBreakLight = g => g.type==="blackout" && g.active && !g.delay && !g.stun && !g.recharge && g.frozen;
export function activate(game, actor) {
  const g = game.ghost;
  if (actor.eliminated || actor.downed || actor.recharge || actor.hidden) return;
  if (actor === g && (!g.active || g.delay || g.stun || listening(g) || dashing(g) || swinging(g) || (g.frozen&&!canBreakLight(g)))) return;
  if (actor.job === "guard" && !guardCanStun(game,actor)) return;
  const skill = skillOf(actor);
  if(skill.passive)return;
  if(actor===g&&g.type==="warden"&&!startDash(g))return;
  if(actor!==g)cancelRescueShield(actor);
  actor.recharge = skillCooldown(actor,skill.cooldown)*humanCooldownMultiplier(actor);
  actor.power = skill.duration;
  if(actor===g&&g.type==="blackout") { g.cloakSeq=(g.cloakSeq||0)+1;if(g.frozen)g.beamRest=Math.max(g.beamRest||0,LIGHT_RESIST_SECONDS);g.frozen=false; g.beamHold=0; g.beamResisting=false;clearBeamCharge(game); }
  if (actor.job === "blind") tap(game, actor);
  if (actor.job === "medic") {
    for (const p of Object.values(game.players))
      if (!p.eliminated && !p.downed && !p.hidden && distance(actor, p) <= 6 && sight(actor, p, game)) p.shield = p.rescueShield>0 ? Math.max(p.shield,skill.duration) : p.shield || skill.duration;
  }
  if (actor.job === "guard") stunGhost(game,skill.duration);
}
