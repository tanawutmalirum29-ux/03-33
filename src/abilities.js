import { JOURNALIST } from "./journalist-rules.js";
import {hospitalStairStep} from "./hospital-plan.js";
import { hunterSkillLocked } from "./hunter-skill-lock.js";
import { cancelTrace } from "./trace-state.js";
import { noviceReady, castNoviceField, noviceUsesLeft } from "./novice-field.js";
import { NOVICE_FIELD } from "./novice-rules.js";
export { noviceUsesLeft } from "./novice-field.js";
import { hunters,asHunter } from "./hunters.js";
import { cancelRescueShield } from "./rescue.js";
import { damageHunter,hunterDead } from "./ghost-health.js";
import { LIGHT_RESIST_SECONDS, clearBeamCharge } from "./light-rules.js";
import { cancelListen, listening } from "./listen-perk.js";
import { humanSpeedMultiplier, humanCooldownMultiplier, HIT_ESCAPE } from "./survivor-perks.js";
import { goldProtected, skillCooldown, stunMultiplier } from "./ghost-perks.js";
import { DASH, isCloaked, dashProtected, dashing, startDash, cancelDash } from "./ghost-powers.js";
import { cancelAttack, recoveringAttack, swinging, hitRecovery, beginDashAttack } from "./ghost-combat.js";
import { ECHO, tap } from "./echo.js";
import { distance, sight, clear } from "./floor.js";
import { cctvUnlocked } from "./power.js";
import { updateFloor } from "./stairs.js";

export const jobs = {
  runner: { name: "นักวิ่ง", skill: "ย่องไว", cooldown: 24, duration: 5,
    detail: "เดินและวิ่งเร็วขึ้น 20% 5 วินาที เดินเงียบ แต่การวิ่งยังมีเสียง" },
  medic: { name: "พยาบาล", skill: "คุ้มกัน", cooldown: 38, duration: 4,
    detail: "ป้องกันตัวเองและเพื่อนที่มองเห็นในระยะ 6 เมตรจากการถูกจับ 4 วินาที" },
  blind: { name: "คนตาบอด", skill: "เคาะไม้เท้า", cooldown: 30, duration: ECHO.duration,
    detail: "มองใกล้เป็นเงาสีเทา เคาะส่งคลื่นผ่านพื้นและผนังภายในระยะคลื่น เห็นรูปทรงชัดของผี 9 วินาที เพื่อนเห็น 4 วินาที ผีใกล้ ๆ อาจได้ยิน" },
  guard: { name: "รปภ.", skill: "พุ่งชน", cooldown: 28, duration: 5/9,
    detail: "พุ่งตรง 5 เมตร หากชนผีจริงจะสตั้น 2.2 วินาที ไม่ทะลุสิ่งกีดขวาง · ใช้ได้ 3 ครั้งต่อรอบ" },
  novice: { name:"สามเณร", skill:"วงศักดิ์สิทธิ์", cooldown:NOVICE_FIELD.cooldown, duration:NOVICE_FIELD.duration,
    detail:"สร้างวงรัศมี 5 ม. อยู่กับที่ 8 วิ ผีในเขตและไม่ถูกกำแพงกั้นจะเคลื่อนที่ช้าลง 30% และเสีย 1.5 หัวใจหนึ่งครั้งต่อวง · คูลดาวน์ 45 วิ · ผี 1 ตัวใช้ได้ 3 ครั้ง ผี 2 ตัวใช้ได้ 5 ครั้ง" },
  electrician: { name:"ช่างไฟ", skill:"ช่างเปิดทาง", passive:true, cooldown:0, duration:0,
    detail:"ติดตัว · ทำงานเปิดทางหนีขั้นสุดท้ายเร็วขึ้น 25% ทุกทาง (จาก 50 เหลือ 40 วินาทีเมื่อทำคนเดียวจนเสร็จ) ไม่เพิ่มความเร็วภารกิจหรือมินิเกมอื่น" },
  journalist: {name:"นักข่าว",skill:"แสงแฟลชหลักฐาน",cooldown:JOURNALIST.cooldown,duration:0,
    detail:"กดค้างแล้วเล็งกล้องไปที่ผีในระยะ 15 ม. 3.5 วิ ต่อเนื่อง ถ่ายสำเร็จเผยตำแหน่งแก่ทีม 10 วิ หากถ่ายด้านหน้าผีจะสตั้น 1.5 วิ · คูลดาวน์ 40 วิ · ใช้ได้ 2 ครั้ง" },
};
export const ghosts = {
  warden: { name: "ผู้เฝ้าชั้น", skill: "พุ่งกระชาก", cooldown: 18, duration: DASH.windup+DASH.distance/DASH.speed,
    detail: "เตรียม 0.35 วิ พุ่งล็อกทิศ 7 เมตร ต้านสตั้นระหว่างพุ่ง ชนเสียจังหวะ 0.8 วิ ง้างพร้อมพุ่ง ฟาดอัตโนมัติเมื่อเข้าเขตโจมตีหรือสุดระยะ" },
  doll: { name: "หุ่นพยาบาล", skill: "ฟื้นคืนสภาพ", cooldown: 0, duration: 0, passive:true,
    detail: "ติดตัว ระยะสตั้นลดลง 60% เช่น ยันต์ 3.5 วิ เหลือ 1.4 วิ" },
  blackout: { name: "เงาไฟดับ", skill: "หายในความมืด", cooldown: 25, duration: 6,
    detail: "ล่องหน 6 วิ ไฟฉายและ รปภ. หยุดไม่ได้ เหลือเสียงฝีเท้าเบา ยันต์เล็งโดนเท่านั้น กดตีเปิดเผยตัว" },
};
export const skillOf = (actor) => actor.job ? jobs[actor.job] : ghosts[actor.type];
export function boost(actor,running=true) {
  const slow=actor.beamResisting||1;
  return slow*(actor.injuryTime>0?HIT_ESCAPE.multiplier:1)*(actor.rageTime>0?1.15:1)*(actor.job==="runner"&&actor.power>0?1.2:1)*humanSpeedMultiplier(actor,running);
}
export function tickPower(actor, dt) {
  actor.recharge = Math.max(0, actor.recharge - dt);
  actor.power = Math.max(0, actor.power - dt);
}
export const GUARD_DASH=Object.freeze({distance:5,speed:9,contact:.65,stun:2.2,uses:3});
export const GUARD_STUN_RANGE=GUARD_DASH.distance+GUARD_DASH.contact;
export const guardUsesLeft=p=>Math.max(0,GUARD_DASH.uses-(p?.guardUses||0));
export function guardDashReady(game,p){
 return !!game?.ghost&&hunters(game).some(g=>g.active&&!g.delay)&&!game.result&&p?.job==="guard"&&!p.eliminated&&!p.downed&&!p.hidden&&p.camera==null&&!p.recharge&&!p.guardDash&&guardUsesLeft(p)>0&&(game.hospital|| (game.dorm?[1,2,3,4]:[2,3]).includes(p.floor))&&Number.isFinite(p.yaw);
}
function guardTarget(game,p){
 const g=game.ghost;
 return !!g.active&&!g.delay&&!g.stun&&!g.stunRest&&!isCloaked(g)&&!dashProtected(g)&&!goldProtected(g)&&p.floor===g.floor&&sight(p,g,game);
}
// AI can choose this prediction, but players can dash and miss. The actual
// impact is evaluated on every host movement substep, never from input.
export function guardCanStun(game,actor){
 if(!guardDashReady(game,actor))return false;
 return hunters(game).some(g=>asHunter(game,g,()=>guardPredict(game,actor)));
}
function guardPredict(game,actor){
 if(!guardTarget(game,actor))return false;
 const g=game.ghost,dx=g.x-actor.x,dz=g.z-actor.z,d=Math.hypot(dx,dz);
 if(d>GUARD_STUN_RANGE)return false;
 if(d<=GUARD_DASH.contact)return true;
 const front=-Math.sin(actor.yaw)*dx-Math.cos(actor.yaw)*dz;
 const lateral=Math.abs(Math.cos(actor.yaw)*dx-Math.sin(actor.yaw)*dz);
 return front>0&&lateral<=GUARD_DASH.contact;
}
export function tickGuardDash(game,p,dt){
 const d=p.guardDash;if(!d)return false;
 const end=hit=>{delete p.guardDash;p.power=0;p.guardHit=!!hit;};
 if(p.eliminated||p.downed||p.hidden||game.result){end(false);return true;}
 const hit=()=>hunters(game).some(g=>asHunter(game,g,()=>guardTarget(game,p)&&distance(p,g)<=GUARD_DASH.contact&&stunGhost(game,GUARD_DASH.stun)&&damageHunter(game,g,.5)));
 if(hit()){end(true);return true;}
 let remaining=Math.min(d.remaining,GUARD_DASH.speed*dt);
 while(remaining>1e-9){
   const step=Math.min(.08,remaining),x=p.x-Math.sin(d.yaw)*step,z=p.z-Math.cos(d.yaw)*step;
   const dest=game.hospital?hospitalStairStep(p,x,z):{x,z,floor:p.floor};
   if(!clear(x,z,dest.floor,game.stage!=="search",cctvUnlocked(game),game)){end(false);return true;}
   const floor=p.floor,oldZ=p.z;p.x=x;p.z=z;p.floor=dest.floor;p.yaw=d.yaw;updateFloor(p,oldZ);d.remaining-=step;remaining-=step;
   if(p.floor!==floor){end(false);return true;}
   if(hit()){end(true);return true;}
 }
 p.power=d.remaining/GUARD_DASH.speed;
 if(d.remaining<=1e-8)end(false);
 return true;
}
export function stunGhost(game, seconds) {
  const g = game.ghost;
  if(hunterDead(g)||g.stunRest>0||dashProtected(g)||goldProtected(g))return false;
  const beamRest=g.frozen?Math.max(g.beamRest||0,LIGHT_RESIST_SECONDS):g.beamRest||0;
  // Multiply per-ghost passive; a shorter stun cannot erase a stronger one.
  g.stun = Math.max(g.stun || 0, seconds*stunMultiplier(g,game));
  clearBeamCharge(game);
  cancelDash(g);
  cancelListen(g);cancelTrace(g);
  cancelAttack(g);
  Object.assign(g,{power:0, victim:null, windup:0, trail:null, search:null, noises:[], heard:null, frozen:false, beamHold:0, beamRest, beamResisting:false});
  return true;
}
export const canBreakLight = g => g.type==="blackout" && g.active && !hunterSkillLocked(g) && !g.traceAiming && !g.traceChannel && !g.delay && !g.stun && !g.recharge && g.frozen&&!hitRecovery(g);
export function activate(game, actor) {
  const g = game.ghost;
  if (actor.eliminated || actor.downed || actor.recharge || actor.hidden) return;
  if (actor === g && (!g.active || hunterSkillLocked(g) || g.traceAiming || g.traceChannel || g.delay || g.stun || listening(g) || dashing(g) || swinging(g) || (recoveringAttack(g)&&!canBreakLight(g)) || (g.frozen&&!canBreakLight(g)))) return;
  if(actor.job==="journalist")return; // the camera has a continuous host input path
  if (actor.job === "guard" && !guardDashReady(game,actor)) return;
  if(actor.job==="novice"&&(!noviceReady(game,actor)||!castNoviceField(game,actor)))return;
  const skill = skillOf(actor);
  if(skill.passive)return;
  if(actor===g&&g.type==="warden"){if(!startDash(g))return;beginDashAttack(g);}
  if(actor!==g)cancelRescueShield(actor);
  actor.recharge = skillCooldown(actor,skill.cooldown)*humanCooldownMultiplier(actor);
  actor.power = skill.duration;
  if(actor===g&&g.type==="blackout") { g.cloakSeq=(g.cloakSeq||0)+1;if(g.frozen)g.beamRest=Math.max(g.beamRest||0,LIGHT_RESIST_SECONDS);g.frozen=false; g.beamHold=0; g.beamResisting=false;clearBeamCharge(game); }
  if (actor.job === "blind") tap(game, actor);
  if (actor.job === "medic") {
    for (const p of Object.values(game.players))
      if (!p.eliminated && !p.downed && !p.hidden && distance(actor, p) <= 6 && sight(actor, p, game)) p.shield = p.rescueShield>0 ? Math.max(p.shield,skill.duration) : p.shield || skill.duration;
  }
  if (actor.job === "guard"){actor.guardUses=(actor.guardUses||0)+1;actor.guardDash={yaw:actor.yaw,remaining:GUARD_DASH.distance};actor.guardHit=false;}
}
