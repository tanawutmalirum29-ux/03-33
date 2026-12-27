import {characterName} from "./character-names.js";
import { MAGICIAN,castMagician } from "./magician.js";
import {useShadow,endShadow} from "./shadow-skill.js";
import { PSYCHOLOGIST } from "./psychologist-rules.js";
import { castTherapy } from "./psychologist.js";
import { JOURNALIST } from "./journalist-rules.js";
import {hospitalStairStep,hospitalLiftDoorBlocks} from "./hospital-plan.js";
import { animate } from "./actor-motion.js";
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
  runner: { name:characterName("runner"), skill: "ย่องไว", cooldown: 24, duration: 5,
    detail: "เดินและวิ่งเร็วขึ้น 20% 5 วินาที เดินเงียบ แต่การวิ่งยังมีเสียง" },
  medic: { name:characterName("medic"), skill: "ปฐมพยาบาล", cooldown: 0, duration: 0,
    detail: "ใช้กล่องพยาบาล 1 กล่อง ฟื้น 1 หัวใจ สะสมเวลา 60 วินาทีให้ตนเองหรือเพื่อนใกล้ตัว จับจังหวะไม่ให้ผีรู้ตำแหน่ง" },
  blind: { name:characterName("blind"), skill: "เคาะไม้เท้า", cooldown: 30, duration: ECHO.duration,
    detail: "มองเห็นระยะสั้น เคาะไม้เท้าเพื่อหาตำแหน่ง เห็นผี 9 วิ เพื่อนเห็น4 วิ ผีในระยะอาจได้ยิน" },
  guard: { name:characterName("guard"), skill: "พุ่งชน", cooldown: 28, duration: 5/9,
    detail: "พุ่งตรง5 เมตร ชนผีจะทำให้สตั้น 2.2 วิ ไม่ทะลุสิ่งกีดขวาง" },
  novice: { name:characterName("novice"), skill:"วงศักดิ์สิทธิ์", cooldown:NOVICE_FIELD.cooldown, duration:NOVICE_FIELD.duration,
    detail:"สร้างวงรัศมี 5 ม. อยู่กับที่ 8 วิ ผีในเขตและไม่ถูกกำแพงกั้นจะเคลื่อนที่ช้าลง 30% และเสีย 1.5 หัวใจหนึ่งครั้งต่อวง" },
  electrician: { name:characterName("electrician"), skill:"ช่างเปิดทาง", passive:true, cooldown:0, duration:0,
    detail:"ติดตัว · ทำงานเปิดทางหนีขั้นสุดท้ายเร็วขึ้น 25% ทุกทาง (จาก 50 เหลือ 40 วินาทีเมื่อทำคนเดียวจนเสร็จ) ไม่เพิ่มความเร็วภารกิจหรือมินิเกมอื่น" },
  journalist: {name:characterName("journalist"),skill:"แสงแฟลชหลักฐาน",cooldown:JOURNALIST.cooldown,duration:0,
    detail:"กดค้างแล้วเล็งกล้องไปที่ผีในระยะ 15 ม. 3.5 วิ ต่อเนื่อง ถ่ายสำเร็จเผยตำแหน่งแก่ทีม 10 วิ หากถ่ายด้านหน้าผีจะสตั้น 1.5 วิ" },
  psychologist: {name:characterName("psychologist"),skill:"บำบัด",icon:"psychologist",cooldown:PSYCHOLOGIST.cooldown,duration:PSYCHOLOGIST.duration,
    detail:"ติดตัว: สูญเสียสติน้อยลง 25% · กดใช้: ฟื้นสติ 50 จุดให้ตนเองและเพื่อนร่วมชั้นในรัศมี 12 ม. พร้อมซ่อนเสียงการกระทำจากผี 4.5 วิ" },
  engineer:{name:characterName("engineer"),skill:"เชื่อมประสาน",cooldown:20,duration:0,detail:"เลือกภารกิจปลายทางได้จากทุกตำแหน่ง แตะครั้งเดียวแล้วเชื่อมกับเครื่องต้นทางที่ยังไม่เริ่มหรือเครื่องถัดไปที่ลงมือทำ ทำต้นทางเองครบ 50% และ 100% ช่วยปลายทางครั้งละ 1 ขั้น ผีตัดสายได้ในระยะ 1.5 ม."},
  magician:{name:characterName("magician"),skill:"ภาพลวงตา",cooldown:MAGICIAN.cooldown,duration:MAGICIAN.duration,
    detail:"สร้างร่างลวงเดินเองและซ่อนร่างจริงจากผู้ล่า 5 วิ ร่างลวงไม่มีเสียงฝีเท้า ถูกตีแล้วหายไปและผีตั้งหลักแบบตีพลาด ร่างจริงยังโดนตีได้และทิ้งเสียงกับรอยเลือดตามจริง" },
  roman: { name:characterName("roman"), skill:"ตั้งกำแพง", cooldown:75, duration:0, detail:"กดสกิลเล็งพรีวิว กดใช้เพื่อสร้างกำแพงจากขอบซ้ายถึงขวาของทางที่เล็ง วางได้ 3 ครั้ง กำแพงไม่หมดเวลา ทุกคนข้ามได้ ผู้ล่าข้ามช้ากว่า หากถูกตีขณะข้ามจะล้มเมื่อถึงฝั่ง ผู้ล่าทำลายได้หลังวาง 60 วิ ใช้เวลา 2.5 วิ" },
};
export const ghosts = {
  warden: { name:characterName("warden"), skill: "พุ่งกระชาก", cooldown: 18, duration: DASH.windup+DASH.distance/DASH.speed,
    detail: "เตรียม 0.35 วิ พุ่งล็อกทิศ 7 เมตร ต้านสตั้นระหว่างพุ่ง ชนเสียจังหวะ 0.8 วิ ง้างพร้อมพุ่ง ฟาดอัตโนมัติเมื่อเข้าเขตโจมตีหรือสุดระยะ" },
  doll: { name:characterName("doll"), skill: "ฟื้นคืนสภาพ", cooldown: 0, duration: 0, passive:true,
    detail: "ติดตัว ระยะสตั้นลดลง 60% เช่น ยันต์ 3.5 วิ เหลือ 1.4 วิ" },
  cursedDoll: {name:characterName("cursedDoll"),skill:"สลับร่างตุ๊กตา",cooldown:10,duration:0,custom:true,detail:"วางตุ๊กตาตัวแรกหลังเริ่มเกม 20 วิ ตัวที่สองหลังโจมตีมนุษย์สำเร็จ กดซ้ำเพื่อสลับร่างใน 1 วิ ปุ่มสว่างเมื่อมีมนุษย์ที่ยังไม่ล้มในชั้นเดียวกันใกล้ตุ๊กตาภายใน 12 ม."},
  blackout: { name:characterName("blackout"), skill: "หายในความมืด", cooldown: 25, duration: 6,
    detail: "ล่องหน 6 วิ ไฟฉายและ "+characterName("guard")+" หยุดไม่ได้ เหลือเสียงฝีเท้าเบา ยันต์เล็งโดนเท่านั้น กดตีเปิดเผยตัว" },
  shadow: {name:characterName("shadow"),skill:"เลื้อยตามเงา",cooldown:20,duration:0,detail:"เข้าร่างโดยพุ่งหากำแพงใกล้สุดใน 1.5 ม. หากไกลเกินจะเสียสกิล · เดินเลียบเขตเงากว้าง 0.3 ม. มีตัวช่วยเกาะขอบ · กดเดินออกตรง ๆ ต่อเนื่องหรือพุ่งพลาดจึงหลุด · พุ่งได้สูงสุด 2 ม. ใน 0.15 วิ หยุดก่อนแต่ลงในเงาได้ เว้น 0.10 วิ ไม่จำกัดครั้งจนพลาดหรือยกเลิก · พัก 20 วิ · คืนร่างก่อนโจมตี 0.25 วิ"},
};
// Always derive the final cooldown label from the actual base skill.
for(const ability of [...Object.values(jobs),...Object.values(ghosts)]){
  if(ability.cooldown>0)ability.detail+=` · คูลดาวน์${ability.custom?"ร่วม":""} ${ability.cooldown} วิ`;
}
export const skillOf = (actor) => actor.job ? jobs[actor.job] : ghosts[actor.type];
export function boost(actor,running=true) {
  const slow=actor.beamResisting||1;
  return slow*(actor.injuryTime>0?HIT_ESCAPE.multiplier:1)*(actor.rageTime>0?1.15:1)*(actor.job==="runner"&&actor.power>0?1.2:1)*humanSpeedMultiplier(actor,running);
}
export function tickPower(actor, dt) {
  actor.recharge = Math.max(0, actor.recharge - dt);
  actor.power = Math.max(0, actor.power - dt);
  if(actor.job==="magician"){if(actor.power<1e-8)actor.power=0;if(actor.recharge<1e-8)actor.recharge=0;}
}
export const GUARD_DASH=Object.freeze({distance:5,speed:9,contact:.65,stun:2.2,daze:.2,uses:3});
export const GUARD_STUN_RANGE=GUARD_DASH.distance+GUARD_DASH.contact;
export const guardUsesLeft=p=>Math.max(0,GUARD_DASH.uses-(p?.guardUses||0));
export function guardDashReady(game,p){
 return !!game?.ghost&&hunters(game).some(g=>g.active&&!g.delay)&&!game.result&&p?.job==="guard"&&!p.eliminated&&!p.downed&&!p.hidden&&p.camera==null&&!p.recharge&&!p.guardDash&&!p.guardDaze&&guardUsesLeft(p)>0&&(game.hospital|| (game.dorm?[1,2,3,4]:[2,3]).includes(p.floor))&&Number.isFinite(p.yaw);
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
// The self-daze is a real host clock, not an animation wait or a miss penalty.
export function tickGuardDaze(p,dt){
 if(!(p?.guardDaze>0)||!Number.isFinite(dt)||dt<=0)return false;
 p.guardDaze=Math.max(0,p.guardDaze-dt);
 if(p.guardDaze<=1e-9)delete p.guardDaze;
 return true;
}
export function tickGuardDash(game,p,dt){
 const d=p.guardDash;if(!d)return false;
 const end=(hit,collision=false)=>{
   delete p.guardDash;p.power=0;p.guardHit=!!hit;
   if(collision){p.guardDaze=GUARD_DASH.daze;animate(p,"guardDaze");}
 };
 if(p.eliminated||p.downed||p.hidden||game.result){end(false);return true;}
 // Contact with a tangible hunter stops the dash even if the hunter's
 // protection prevents stun/damage. Invisible or respawning ghosts are intangible.
 const contact=()=>hunters(game).find(g=>g.active&&!hunterDead(g)&&(!g.delay||g.rescueRecovery)&&!g.transit&&!isCloaked(g)&&
   p.floor===g.floor&&distance(p,g)<=GUARD_DASH.contact&&sight(p,g,game));
 const collide=()=>{
   const g=contact();
   if(!g)return false;
   const hit=asHunter(game,g,()=>guardTarget(game,p)&&stunGhost(game,GUARD_DASH.stun)&&damageHunter(game,g,.5));
   end(hit,true);return true;
 };
 if(collide())return true;
 let remaining=Math.min(d.remaining,GUARD_DASH.speed*dt);
 while(remaining>1e-9){
   const step=Math.min(.08,remaining),x=p.x-Math.sin(d.yaw)*step,z=p.z-Math.cos(d.yaw)*step;
   const dest=game.hospital?hospitalStairStep(p,x,z):{x,z,floor:p.floor};
   if(!clear(x,z,dest.floor,game.stage!=="search",cctvUnlocked(game),game)||(game.hospital&&hospitalLiftDoorBlocks(game,p,dest))){end(false,true);return true;}
   const floor=p.floor,oldZ=p.z;p.x=x;p.z=z;p.floor=dest.floor;p.yaw=d.yaw;updateFloor(p,oldZ);d.remaining-=step;remaining-=step;
   if(p.floor!==floor){end(false);return true;}
   if(collide())return true;
 }
 p.power=d.remaining/GUARD_DASH.speed;
 // Open-air full distance: finish normally, no self-daze.
 if(d.remaining<=1e-8)end(false);
 return true;
}
export function stunGhost(game, seconds) {
  const g = game.ghost;
  if(hunterDead(g)||g.stunRest>0||dashProtected(g)||goldProtected(g))return false;
  const beamRest=g.frozen?Math.max(g.beamRest||0,LIGHT_RESIST_SECONDS):g.beamRest||0;
  // Multiply per-ghost passive; a shorter stun cannot erase a stronger one.
  g.stun = Math.max(g.stun || 0, seconds*stunMultiplier(g,game));
  endShadow(g,"stun");
  clearBeamCharge(game);
  cancelDash(g);
  cancelListen(g);cancelTrace(g,"stunned",true);
  cancelAttack(g);
  Object.assign(g,{power:0, victim:null, windup:0, trail:null, search:null, noises:[], heard:null, frozen:false, beamHold:0, beamRest, beamResisting:false});
  return true;
}
export const canBreakLight = g => g.type==="blackout" && g.active && !hunterSkillLocked(g) && !g.traceAiming && !g.traceChannel && !g.delay && !g.stun && !g.recharge && g.frozen&&!hitRecovery(g);
export function activate(game, actor) {
  const g = game.ghost;
  if (actor.eliminated || actor.downed || actor.recharge || actor.hidden) return;
  if (actor === g && (!g.active || hunterSkillLocked(g) || g.traceAiming || g.traceChannel || g.delay || g.stun || listening(g) || dashing(g) || swinging(g) || (recoveringAttack(g)&&!canBreakLight(g)) || (g.frozen&&!canBreakLight(g)))) return;
  if(actor===g&&actor.type==="shadow"){useShadow(game,actor);return;}
  if(actor.job==="psychologist"&&!castTherapy(game,actor))return;
  if(actor.job==="magician"&&!castMagician(game,actor))return;
  if(actor.job==="medic"||actor.job==="journalist"||actor.job==="engineer"||actor.job==="roman")return; // continuous host-owned action paths
  if (actor.job === "guard" && !guardDashReady(game,actor)) return;
  if(actor.job==="novice"&&(!noviceReady(game,actor)||!castNoviceField(game,actor)))return;
  const skill = skillOf(actor);
  if(skill.passive||skill.custom)return;
  if(actor===g&&g.type==="warden"){if(!startDash(g))return;beginDashAttack(g);}
  if(actor!==g)cancelRescueShield(actor);
  actor.recharge = skillCooldown(actor,skill.cooldown)*humanCooldownMultiplier(actor);
  actor.power = skill.duration;
  if(actor===g&&g.type==="blackout") { g.cloakSeq=(g.cloakSeq||0)+1;if(g.frozen)g.beamRest=Math.max(g.beamRest||0,LIGHT_RESIST_SECONDS);g.frozen=false; g.beamHold=0; g.beamResisting=false;clearBeamCharge(game); }
  if (actor.job === "blind") tap(game, actor);
  if (actor.job === "guard"){actor.guardUses=(actor.guardUses||0)+1;actor.guardDash={yaw:actor.yaw,remaining:GUARD_DASH.distance};actor.guardHit=false;}
}
