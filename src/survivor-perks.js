import {hasMinor} from "./minor-perks.js";
import { height } from "./stairs.js";
import { hunters } from "./hunters.js";
// Tactical survivor perks. Exactly one per survivor, resolved by the host
// at round start. Selection and timers never leave to the opposing ghost.
export const HIT_ESCAPE=Object.freeze({seconds:3,multiplier:1.6,shieldSeconds:2});
export const ADRENALINE=Object.freeze({seconds:4,multiplier:1.5,cooldown:60});
export const TEAMSPIRIT=Object.freeze({seconds:4,multiplier:1.15});
export const INSTINCT_RANGE=15, INSTINCT_RELEASE=15.15;
export const HUMAN_PERKS=Object.freeze({
 adrenaline:{name:"อะดรีนาลีน",detail:"เมื่อถูกโจมตีที่จะทำให้ล้ม เคลื่อนที่เร็วขึ้น 50% 4 วิ แล้วล้ม · ถูกตีซ้ำจะล้มทันที · ครั้งที่ 4 หมดชีวิต · คูลดาวน์ 60 วิ"},
 teamspirit:{name:"แรงใจเพื่อน",detail:"เมื่อตัวเองล้ม เพื่อนผู้รอดชีวิตทุกคนเคลื่อนที่เร็วขึ้น 15% นาน 4 วิ · ผลซ้ำต่อเวลา ไม่ทบความเร็ว"},
 secondWind:{name:"เฮือกสุดท้าย",detail:"ถ้าคุณล้มอยู่ตอนทีมทำภารกิจหลักครบและเริ่มขั้นเปิดทางหนี จะลุกทันทีพร้อมหัวใจ 1 ดวง เคลื่อนที่เร็วขึ้น 60% นาน 3 วิ · ครั้งเดียวต่อรอบ"},
 solidarity:{name:"ไม่ทิ้งใคร",detail:"ช่วยเพื่อนที่ล้มเร็วขึ้น 30%"},
 economy:{name:"ประหยัดพลังงาน",detail:"ไฟฉายใช้แบตลดลง 25%"},
 quiet:{name:"ย่องเบา",detail:"ระยะได้ยินฝีเท้าของคุณลดลง 40%"},
 keen:{name:"หูไว",detail:"ระยะได้ยินฝีเท้าผีเพิ่มขึ้น 30%"},
 composure:{name:"ตั้งสติ",detail:"ลดความเข้มขอบมืดจากความกลัว 50% ไม่ลดเสียง"},
 instinct:{name:"สัญชาตญาณ",detail:"เตือนต่อเนื่องเมื่อผู้ล่าอยู่ชั้นเดียวกันในระยะ 15 ม. แม้หลังผนังหรือล่องหน · ไม่บอกทิศหรือตำแหน่ง · ไม่มีคูลดาวน์"},
 devotion:{name:"ศรัทธา",detail:"ระยะยันต์เพิ่ม 25% ต้องเล็งให้โดนจริง"},
 hope:{name:"ความหวัง",detail:"เมื่อระบบไฟของด่านทำงานครบ เคลื่อนที่เร็วขึ้น 5% ตราบใดที่ไฟยังครบ"},
 mastery:{name:"ผู้ชำนาญ",detail:"คูลดาวน์สกิลประจำอาชีพกดใช้ลด 15%"},
});
export const eligibleHumanPerks=({passive=false}={})=>Object.keys(HUMAN_PERKS).filter(id=>id!=="mastery"||!passive);
export function resolveHumanPerk(id,skill={},random=Math.random){
 const allowed=eligibleHumanPerks(skill);
 if(id==="random")return allowed[Math.min(allowed.length-1,Math.max(0,Math.floor(random()*allowed.length)))];
 return allowed.includes(id)?id:null;
}
export const downSeconds=(p,base)=>base;
export const helpSeconds=(p,base)=>base/((p?.perk==="solidarity"?1.3:1)*(hasMinor(p,"steadyHands")?1.05:1));
export const batteryMultiplier=p=>(p?.perk==="economy"?.75:1)*(hasMinor(p,"spareCharge")?.94:1);
export const playerFootstepMultiplier=p=>(p?.perk==="quiet"?.60:1)*(hasMinor(p,"softStep")?.94:1);
export const ghostListeningMultiplier=p=>(p?.perk==="keen"?1.30:1)*(hasMinor(p,"sharpEar")?1.06:1);
export const fearShadeMultiplier=p=>(p?.perk==="composure"?.50:1)*(hasMinor(p,"calmMind")?.92:1);
export const wardReachMultiplier=p=>p?.perk==="devotion"?1.25:1;
export const humanCooldownMultiplier=p=>p?.perk==="mastery"?.85:1;
export function tickHumanPerk(p,dt,allFuses=false){
 if(!p?.perk)return;
 for(const k of ["adrenalineWait"])
  if(p[k]>0){p[k]=Math.max(0,p[k]-dt);if(p[k]<1e-9)p[k]=0;}
 if(p.perk==="hope")p.hopeActive=!!allFuses;
}
export function humanSpeedMultiplier(p){
 if(!p||p.eliminated||p.downed)return 1;
 const escapeBoost=Math.max(
  p.adrenalinePending&&p.adrenalineTime>0&&p.perk==="adrenaline"?ADRENALINE.multiplier:1,
  p.teamspiritTime>0?TEAMSPIRIT.multiplier:1);
 return (p.hopeActive&&p.perk==="hope"?1.05:1)*escapeBoost;
}
// Host calls this only for the actual final-heart impact, not a blocked hit,
// first wound, or fourth-down permanent elimination.
export function adrenalineImpact(p){
 if(p?.perk!=="adrenaline"||p.adrenalinePending||p.adrenalineWait>0)return false;
 p.adrenalinePending=true;p.adrenalineTime=ADRENALINE.seconds;p.adrenalineWait=ADRENALINE.cooldown;return true;
}
export function clearAdrenaline(p){
 if(!p||(!p.adrenalinePending&&p.adrenalineTime==null))return;
 delete p.adrenalinePending;p.adrenalineTime=0;
}
export function triggerTeamSpirit(game,owner){
 if(owner?.perk!=="teamspirit"||!owner.downed)return;
 for(const p of Object.values(game.players)){
  if(p===owner||p.eliminated||p.escaped)continue;
  // One non-stacking boost; a second genuine down refreshes the four-second clock.
  p.teamspiritTime=TEAMSPIRIT.seconds;p.teamspiritSeq=(p.teamspiritSeq||0)+1;
 }
}
// Same floor only; actual world-space distance, no line-of-sight requirement.
// Continuous recipient-only warning, no bearing, cooldown or cloak bypass data.
export function updateInstinct(game){
 for(const p of Object.values(game.players)){
  if(p.perk!=="instinct"||p.eliminated||p.escaped||p.downed||game.result){delete p.instinctTime;continue;}
  const threshold=p.instinctTime>0?INSTINCT_RELEASE:INSTINCT_RANGE;
  const danger=hunters(game).some(g=>g?.active&&g.hearts!==0&&g.floor===p.floor&&[g.x,g.z,p.x,p.z].every(Number.isFinite)&&
    Math.hypot(g.x-p.x,g.z-p.z,height(g)-height(p))<=threshold+1e-9);
  p.instinctTime=danger?1:0;
 }
}
export function publicHuman(p){
 const {perk,minorPerks,secondWind,rescuing,rescueCompleteUntil,selfRevives,therapyRemaining,adrenalinePending,adrenalineTime,adrenalineWait,teamspiritTime,teamspiritSeq,lastChanceSpent,lastChanceTime,recoveryTime,instinctTime,instinctWait,hopeActive,repair,work,impactCue,downCount,romanResult,lightStunsLeft,lightStunsTotal,...visible}=p;
 return visible;
}
export function revealedRoundPerks(game){
 if(!game?.result)return undefined;
 if(game.roundPerkRoster)return game.roundPerkRoster;
 return {ghost:(game.ghost.secondary?game.partner:game.ghost).perk||null,...(game.partner?{partner:(game.ghost.secondary?game.ghost:game.partner).perk||null}:{}),survivors:Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,p.perk||null])),names:Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,p.name||""]))};
}
