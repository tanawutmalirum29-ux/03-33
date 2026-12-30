import {cancelMalphasCharge} from "./malphas.js";
import {MALPHAS} from "./malphas-rules.js";
import {RAVEN} from "./raven-rules.js";
import {VELCROSS} from "./velcross-rift-rules.js";
import {interruptVelcrossDash} from "./velcross-rift.js";
import {HUMAN_SCALE,HUMAN_WALK} from "./movement-speeds.js";
import {scoreEvent,beginScoreSkill,scoreActiveSkill} from "./score-system.js";
import {KAIROS} from "./kairos-rules.js";
import {characterName} from "./character-names.js";
import { MAGICIAN } from "./magician-rules.js";
import { castMagician } from "./magician.js";
import {useShadow,endShadow} from "./shadow-skill.js";
import { PSYCHOLOGIST } from "./psychologist-rules.js";
import { castTherapy } from "./psychologist.js";
import { JOURNALIST } from "./journalist-rules.js";
import {hospitalStairStep,hospitalLiftDoorBlocks} from "./hospital-plan.js";
import { animate } from "./actor-motion.js";
import { hunterSkillLocked,shadowSkillLocked } from "./hunter-skill-lock.js";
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
import { DASH } from "./ghost-powers-rules.js";
import { isCloaked, dashProtected, dashing, startDash, cancelDash } from "./ghost-powers.js";
import { cancelAttack, recoveringAttack, swinging, hitRecovery, beginDashAttack } from "./ghost-combat.js";
import { ECHO, tap } from "./echo.js";
import { distance, sight, clear } from "./floor.js";
import { cctvUnlocked } from "./power.js";
import { updateFloor } from "./stairs.js";

export const GUARD_DASH=Object.freeze({distance:5,speed:4.5*HUMAN_SCALE,contact:.65,stun:2.2,daze:.2,uses:3});
export const jobs = {
  runner: { name:characterName("runner"), skill: "ย่องไว", cooldown: 24, duration: 5,
    detail: "เดินเร็วขึ้นและซ่อนเสียงฝีเท้าชั่วคราว" },
  medic: { name:characterName("medic"), skill: "ปฐมพยาบาล", cooldown: 0, duration: 0,
    detail: "ใช้กล่องพยาบาลรักษาตัวเองหรือเพื่อนใกล้ ๆ กดให้ตรงจังหวะเพื่อฟื้นหัวใจ" },
  blind: { name:characterName("blind"), skill: "เคาะไม้เท้า", cooldown: 30, duration: ECHO.duration,
    detail: "มองเห็นได้แค่ระยะใกล้ เคาะไม้เท้าเพื่อให้ทั้งทีมเห็นตำแหน่งผู้ล่าชั่วคราว" },
  guard: { name:characterName("guard"), skill: "พุ่งชน", cooldown: 28, duration: GUARD_DASH.distance/GUARD_DASH.speed,
    detail: "พุ่งตรงไปข้างหน้า ผู้ล่าที่ถูกชนจะบาดเจ็บและชะงักชั่วคราว" },
  novice: { name:characterName("novice"), skill:"วงศักดิ์สิทธิ์", cooldown:NOVICE_FIELD.cooldown, duration:NOVICE_FIELD.duration,
    detail: "สร้างวงศักดิ์สิทธิ์ตรงที่ยืน ผู้ล่าที่เข้ามาในวงจะบาดเจ็บและเคลื่อนที่ช้าลง" },
  electrician: { name:characterName("electrician"), skill:"ช่างเปิดทาง", passive:true, cooldown:0, duration:0,
    detail: "สกิลติดตัว เปิดทางหนีในขั้นตอนสุดท้ายได้เร็วขึ้น" },
  journalist: {name:characterName("journalist"),skill:"แสงแฟลชหลักฐาน",cooldown:JOURNALIST.cooldown,duration:0,
    detail: "กดสกิลค้างแล้วเล็งถ่ายผู้ล่าให้ทีมเห็นตำแหน่ง ถ้าถ่ายจากด้านหน้า ผู้ล่าจะชะงักด้วย" },
  psychologist: {name:characterName("psychologist"),skill:"บำบัด",icon:"psychologist",cooldown:PSYCHOLOGIST.cooldown,duration:PSYCHOLOGIST.duration,
    detail: "เสียสติช้าลง กดใช้เพื่อฟื้นสติและกลบเสียงให้ตัวเองกับเพื่อนใกล้ ๆ" },
  engineer:{name:characterName("engineer"),skill:"เชื่อมประสาน",cooldown:20,duration:0,
    detail: "เลือกภารกิจที่อยากช่วย เมื่อคุณลงมือทำภารกิจอื่น งานที่เลือกจะคืบหน้าไปด้วย" },
  magician:{name:characterName("magician"),skill:"ภาพลวงตา",cooldown:MAGICIAN.cooldown,duration:MAGICIAN.duration,
    detail: "ส่งร่างลวงเดินล่อผู้ล่า ขณะที่ร่างจริงล่องหนชั่วคราว" },
  roman: { name:characterName("roman"), skill:"ตั้งกำแพง", cooldown:75, duration:0,
    detail: "กดสกิลเพื่อเล็ง แล้วกด “วางกำแพง” ผู้ล่าจะปีนข้ามได้ช้ากว่าคุณ" },
  raven:{name:characterName("raven"),skill:"เสี้ยววินาทีแห่งความตาย",cooldown:RAVEN.recovery,duration:0,detail:"ก้าวหลบตามทิศที่บังคับ หลบการโจมตีตรงจังหวะจะลดเวลาฟื้นชาร์จ หากพลาดจะชะงักชั่วครู่"},
  kairos:{name:characterName("kairos"),skill:"พันธะกาลเวลา",cooldown:KAIROS.cooldown,duration:0,
    detail:"กดครั้งแรกบันทึกตำแหน่ง หัวใจและสติ กดอีกครั้งก่อนหมดเวลาเพื่อย้อนกลับ · ใช้ไม่ได้เมื่อล้ม · ไม่คืนไอเทมหรือคะแนน"},
};
export const ghosts = {
  warden: { name:characterName("warden"), skill: "พุ่งกระชาก", cooldown: 18, duration: DASH.windup+DASH.distance/DASH.speed,
    detail: "พุ่งไปตามทิศที่เล็ง แล้วฟาดอัตโนมัติเมื่อเข้าใกล้เป้าหมายหรือพุ่งสุดระยะ" },
  doll: { name:characterName("doll"), skill: "ฟื้นคืนสภาพ", cooldown: 0, duration: 0, passive:true,
    detail: "สกิลติดตัว ฟื้นจากอาการสตั้นได้เร็วขึ้น" },
  cursedDoll: {name:characterName("cursedDoll"),skill:"สลับร่างตุ๊กตา",cooldown:10,duration:0,custom:true,
    detail: "วางตุ๊กตาไว้แล้วกดปุ่มเดิมเพื่อสลับที่กับตุ๊กตา ปุ่มจะสว่างเมื่อมีคนเข้าใกล้" },
  blackout: { name:characterName("blackout"), skill: "หายในความมืด", cooldown: 25, duration: 6,
    detail: "พรางตัวอัตโนมัติหลังอยู่นอกระยะหัวใจชั่วครู่ ค่อยเผยร่างเมื่อเข้าใกล้ · กดสกิลเพื่อฝ่าไฟฉายและล่องหน" },
  malphas:{name:characterName("malphas"),skill:"พันธนาการวิญญาณ",cooldown:MALPHAS.bindCooldown,duration:0,custom:true,detail:"วางตราบนพื้นที่มองเห็นเพื่อชะลอผู้รอดชีวิต · มีท่าชาร์จฟาดที่กำหนดจังหวะปล่อยได้เอง"},
  velcross: {name:characterName("velcross"),skill:"รอยแยกมรณะ",cooldown:VELCROSS.cooldown,duration:0,custom:true,detail:"วางรอยแยกสองจุด · กลับจุดแรกเพื่อพุ่งไปจุดถัดไป · เล็งและโจมตีเองระหว่างพุ่ง"},
  shadow: {name:characterName("shadow"),skill:"เลื้อยตามเงา",cooldown:20,duration:0,
    detail: "กดสกิลใกล้กำแพงเพื่อเลื้อยตามผนังหรือพุ่งไปยังเงาถัดไป กดซ้ำเพื่อคืนร่าง" },
};
export const OSMAN_ABILITY=Object.freeze({name:characterName("osman"),skill:"โลกภาพถ่าย",cooldown:90,duration:0,detail:"กดสกิลใกล้กล้องไม้จากด้านไหนก็ได้ ออสมันจะเดินไปด้านหลังแล้วถ่ายภาพเพื่อเปิดโลกภาพถ่าย ภาพที่ยังล้มเมื่อโลกปิดจะทำให้ตัวจริงเสียหัวใจโดยไม่ถึงตาย ผู้รอดชีวิตชุบภาพตนเองได้ · กดสกิลในโลกภาพถ่ายเพื่อกลับ ณ จุดที่ยืน"});
ghosts.osman=OSMAN_ABILITY;
export const skillOf = (actor) => actor.job ? jobs[actor.job] : actor.type==="osman"?OSMAN_ABILITY:ghosts[actor.type];
export function boost(actor) {
  const slow=actor.beamResisting||1;
  return slow*(!actor.downed&&actor.injuryTime>0?HIT_ESCAPE.multiplier:1)*(actor.rageTime>0?1.15:1)*(actor.job==="runner"&&actor.power>0?1.2:1)*humanSpeedMultiplier(actor)*(actor.malphasSlow>0?MALPHAS.bindSlow:1);
}
// Integrate known speed changes over a route. A short post-hit burst
// cannot be spent twice or assumed to last until a distant objective.
export function walkSeconds(p,metres){
 if(!(metres>0))return 0;
 if(!p.injuryTime&&!p.teamspiritTime&&!p.power)return metres/(HUMAN_WALK*boost(p));
 const actor={...p};
 let elapsed=0;
 for(const end of [p.power,p.injuryTime,p.teamspiritTime].filter(t=>t>0).sort((a,b)=>a-b)){
   const speed=HUMAN_WALK*boost(actor),span=end-elapsed;
   if(metres<=span*speed)return elapsed+metres/speed;
   metres-=span*speed;elapsed=end;
   for(const key of ["power","injuryTime","teamspiritTime"])actor[key]=(p[key]||0)-elapsed;
 }
 return elapsed+metres/(HUMAN_WALK*boost(actor));
}
export function tickPower(actor, dt) {
  actor.recharge = Math.max(0, actor.recharge - dt);
  actor.power = Math.max(0, actor.power - dt);
  if(actor.job==="magician"){if(actor.power<1e-8)actor.power=0;if(actor.recharge<1e-8)actor.recharge=0;}
}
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
   if(hit)scoreEvent(game,p,"skill");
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
  cancelDash(g);interruptVelcrossDash(g);cancelMalphasCharge(g);
  cancelListen(g);cancelTrace(g,"stunned",true);
  cancelAttack(g);
  Object.assign(g,{power:0, victim:null, windup:0, trail:null, search:null, noises:[], heard:null, frozen:false, beamHold:0, beamRest, beamResisting:false});
  return true;
}
export const canBreakLight = g => g.type==="blackout" && g.active && !hunterSkillLocked(g) && !g.traceAiming && !g.traceChannel && !g.delay && !g.stun && !g.recharge && g.frozen&&!hitRecovery(g);
export function activate(game, actor) {
  const g = game.ghost;
  if (actor.eliminated || actor.downed || actor.recharge || actor.hidden) return;
  if (actor === g && (!g.active || (g.type==="shadow"?shadowSkillLocked(g):hunterSkillLocked(g)) || g.traceAiming || g.traceChannel || g.delay || g.stun || listening(g) || dashing(g) || swinging(g) || (recoveringAttack(g)&&!canBreakLight(g)) || (g.frozen&&!canBreakLight(g)))) return;
  if(actor===g&&(actor.type==="osman"||actor.type==="velcross"||actor.type==="malphas"))return;
  if(actor===g&&actor.type==="shadow"){useShadow(game,actor);return;}
  if(actor.job==="psychologist"&&!castTherapy(game,actor))return;
  if(actor.job==="magician"&&!castMagician(game,actor))return;
  if(actor.job==="medic"||actor.job==="journalist"||actor.job==="engineer"||actor.job==="roman"||actor.job==="kairos"||actor.job==="raven")return; // continuous host-owned action paths
  if (actor.job === "guard" && !guardDashReady(game,actor)) return;
  if(actor.job==="novice"&&(!noviceReady(game,actor)||!castNoviceField(game,actor)))return;
  const skill = skillOf(actor);
  if(skill.passive||skill.custom)return;
  if(actor===g&&g.type==="warden"){if(!startDash(g))return;beginDashAttack(g);}
  if(actor!==g)cancelRescueShield(actor);
  beginScoreSkill(game,actor);
  actor.recharge = skillCooldown(actor,skill.cooldown)*humanCooldownMultiplier(actor);
  actor.power = skill.duration;
  if(actor===g&&g.type==="blackout") { g.cloakSeq=(g.cloakSeq||0)+1;if(g.frozen){scoreActiveSkill(game,g);g.beamRest=Math.max(g.beamRest||0,LIGHT_RESIST_SECONDS);}g.frozen=false; g.beamHold=0; g.beamResisting=false;clearBeamCharge(game); }
  if (actor.job === "blind") tap(game, actor);
  if (actor.job === "guard"){actor.guardUses=(actor.guardUses||0)+1;actor.guardDash={yaw:actor.yaw,remaining:GUARD_DASH.distance};actor.guardHit=false;}
}
