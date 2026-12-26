// Tactical survivor perks. Exactly one per survivor, resolved by the host
// at round start. Selection and timers never leave to the opposing ghost.
export const HIT_ESCAPE=Object.freeze({seconds:2,multiplier:1.15});
export const HUMAN_PERKS=Object.freeze({
 adrenaline:{name:"อะดรีนาลีน",detail:"เมื่อรอดการโจมตีโดยไม่ล้ม วิ่งเร็วขึ้น 20% 3 วิ · พัก 30 วิ"},
 endurance:{name:"ยื้อชีวิต",detail:"เวลารอช่วยครั้งแรก 16 วิ แทน 12 วิ (ลดลงเมื่อชุบซ้ำ)"},
 solidarity:{name:"ไม่ทิ้งใคร",detail:"ช่วยเพื่อนที่ล้มเร็วขึ้น 30%"},
 economy:{name:"ประหยัดพลังงาน",detail:"ไฟฉายใช้แบตลดลง 25%"},
 quiet:{name:"ย่องเบา",detail:"ระยะได้ยินฝีเท้าของคุณลดลง 40%"},
 mechanic:{name:"มือช่าง",detail:"ซ่อมระบบไฟเร็วขึ้น 20% ไม่ข้ามขั้นตอน"},
 keen:{name:"หูไว",detail:"ระยะได้ยินฝีเท้าผีเพิ่มขึ้น 30%"},
 composure:{name:"ตั้งสติ",detail:"ลดความเข้มขอบมืดจากความกลัว 50% ไม่ลดเสียง"},
 lastchance:{name:"โอกาสสุดท้าย",detail:"รอดการโจมตีที่จะทำให้ล้มหนึ่งครั้งต่อรอบ · วิ่งเร็วขึ้น 20% 2 วิ"},
 instinct:{name:"สัญชาตญาณ",detail:"เตือนภัยจากผีบนชั้นเดียวกันในระยะ 5 ม. · พัก 30 วิ"},
 recovery:{name:"ฟื้นกำลัง",detail:"เมื่อเพื่อนช่วยลุก วิ่งเร็วขึ้น 15% 4 วิ"},
 bond:{name:"สายสัมพันธ์",detail:"เห็นตำแหน่งเพื่อนที่ล้มผ่านกำแพง"},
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
export const downSeconds=(p,base)=>p?.perk==="endurance"?16:base;
export const helpSeconds=(p,base)=>p?.perk==="solidarity"?base/1.3:base;
export const repairSeconds=(p,base)=>p?.perk==="mechanic"?base/1.2:base;
export const batteryMultiplier=p=>p?.perk==="economy"?.75:1;
export const playerFootstepMultiplier=p=>p?.perk==="quiet"?.60:1;
export const ghostListeningMultiplier=p=>p?.perk==="keen"?1.30:1;
export const fearShadeMultiplier=p=>p?.perk==="composure"?.50:1;
export const wardReachMultiplier=p=>p?.perk==="devotion"?1.25:1;
export const humanCooldownMultiplier=p=>p?.perk==="mastery"?.85:1;
export function tickHumanPerk(p,dt,allFuses=false){
 if(!p?.perk)return;
 for(const k of ["adrenalineTime","adrenalineWait","lastChanceTime","recoveryTime","instinctTime","instinctWait"])
  if(p[k]>0)p[k]=Math.max(0,p[k]-dt);
 if(p.perk==="hope")p.hopeActive=!!allFuses;
}
export function humanSpeedMultiplier(p,running=true){
 if(!p?.perk)return 1;
 return (p.hopeActive&&p.perk==="hope"?1.05:1)*(running?(p.adrenalineTime>0&&p.perk==="adrenaline"?1.20:1)*(p.lastChanceTime>0&&p.perk==="lastchance"?1.20:1)*(p.recoveryTime>0&&p.perk==="recovery"?1.15:1):1);
}
export function surviveImpact(p){
 if(p?.perk!=="lastchance"||p.lastChanceSpent)return false;
 p.lastChanceSpent=true;p.lastChanceTime=2;return true;
}
export function adrenalineImpact(p){
 if(p?.perk!=="adrenaline"||p.adrenalineWait>0)return false;
 p.adrenalineTime=3;p.adrenalineWait=30;return true;
}
export function rescuedPerk(p){if(p.perk==="recovery")p.recoveryTime=4;}
export function instinctAlert(p){
 if(p?.perk!=="instinct"||p.instinctWait>0)return false;
 p.instinctTime=2;p.instinctWait=30;return true;
}
export function publicHuman(p){
 const {perk,adrenalineTime,adrenalineWait,lastChanceSpent,lastChanceTime,recoveryTime,instinctTime,instinctWait,hopeActive,repair,work,impactCue,downCount,...visible}=p;
 return visible;
}
export function revealedRoundPerks(game){
 if(!game?.result)return undefined;
 if(game.roundPerkRoster)return game.roundPerkRoster;
 return {ghost:(game.ghost.secondary?game.partner:game.ghost).perk||null,...(game.partner?{partner:(game.ghost.secondary?game.ghost:game.partner).perk||null}:{}),survivors:Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,p.perk||null])),names:Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,p.name||""]))};
}

export function bondTarget(viewer,target){return viewer?.perk==="bond"&&!viewer.eliminated&&!viewer.downed&&!viewer.hidden&&viewer.camera==null&&target&&target!==viewer&&!target.eliminated&&!!target.downed&&target.floor===viewer.floor&&Number.isFinite(target.x)&&Number.isFinite(target.z);}
