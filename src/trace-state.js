import {hunterSkillLocked} from "./hunter-skill-lock.js";
export const TRACE=Object.freeze({cooldown:150,windup:1.5,warningRadius:3,eyeY:1.57,markerY:1.2,coneDegrees:15,landingRadius:2,occupancy:.85});
export const TRACE_COMMAND_LIMIT=8;
export function traceBlockReason(g){
 if(!g||g.hearts===0||!g.active)return "inactive";
 if(g.stun)return "stunned";
 if(g.frozen)return "frozen";
 if(g.attack?.phase==="recovery"&&g.attack.outcome==="hit"||g.rescueRecovery)return "wipe";
 if(g.attack)return "attack";
 if(g.delay||g.velcrossRecovery)return "recovering";
 if(g.transit)return "travel";
 if(g.shadowActive||g.shadowReform||g.cursedSwapRemaining||g.dash||g.velcrossDash||g.listenTime||g.type==="blackout"&&g.power>0)return "skill";
 if(g.wardrobeSearch||g.doorPush||g.vault||g.breakWall)return "interacting";
 if(hunterSkillLocked(g))return "spawn-lock";
 if(g.traceChannel)return "channel";
 if(g.perkRecharge>1e-9)return "cooldown";
 return null;
}
export const traceLive=g=>!!g&&!["inactive","stunned","frozen","wipe","attack","recovering","travel","skill","interacting"].includes(traceBlockReason(g));
export const traceReady=g=>g?.perk==="trace"&&!traceBlockReason(g);
export const traceReasonText=reason=>({inactive:"ยังไม่เริ่มล่าหรือกำลังเกิดใหม่",stunned:"ติดสตั้น",frozen:"ถูกไฟฉายหยุด",wipe:"กำลังเช็ดเลือด",attack:"กำลังโจมตี",recovering:"กำลังตั้งหลัก",travel:"กำลังเดินทาง",skill:"กำลังใช้สกิล",interacting:"กำลังโต้ตอบ", "spawn-lock":"ช่วงล็อกสกิลหลังเกิด",channel:"กำลังวาร์ป",cooldown:"อยู่ระหว่างคูลดาวน์", "no-target":"ไม่พบเป้าหมายที่เล็ง", "target-changed":"เป้าหมายเปลี่ยนหรือไม่อยู่ในมุมเล็ง", "no-landing":"ไม่พบตำแหน่งลงปลอดภัย", "unsafe-landing":"ตำแหน่งเดิมไม่ปลอดภัย", interrupted:"ถูกขัดจังหวะ",cancelled:"ยกเลิกการเล็ง", arrived:"วาร์ปสำเร็จ"})[reason]||"ยังใช้ไม่ได้";
export function traceOutcome(g,reason){if(g&&reason){g.traceOutcome={seq:(g.traceOutcome?.seq||0)+1,reason};}}
export function cancelTrace(g,reason="cancelled",spend=false){
 if(!g)return;
 const active=g.traceAiming||g.traceChannel;
 if(spend&&g.traceChannel)g.perkRecharge=TRACE.cooldown;
 delete g.traceAiming;delete g.traceChannel;
 if(active)traceOutcome(g,reason);
}
// Strict wire intent: optional station ID is only a hint. Release angles
// are sampled at the actual release edge, even if later walk packets arrive.
// No client-provided positions, recipients, clocks or role fields.
const validCommand=c=>c&&typeof c==="object"&&!Array.isArray(c)&&["start","cancel","release"].includes(c.action)&&Number.isSafeInteger(c.token)&&c.token>0&&Number.isSafeInteger(c.life)&&c.life>=0&&Object.keys(c).every(k=>["action","token","life","id","yaw","pitch"].includes(k))&&(c.action==="release"?(c.id===undefined||typeof c.id==="string"&&c.id.length<=100)&&(c.yaw===undefined&&c.pitch===undefined||Number.isFinite(c.yaw)&&Number.isFinite(c.pitch)&&Math.abs(c.pitch)<=1.24+1e-9):c.id===undefined&&c.yaw===undefined&&c.pitch===undefined);
export function sanitizeTraceCommands(raw){
 const commands=Array.isArray(raw)?raw.length<=TRACE_COMMAND_LIMIT?raw:[]:[raw];
 return commands.filter(validCommand).map(({action,token,life,id,yaw,pitch})=>({action,token,life,...(id!==undefined?{id}:{}),...(yaw!==undefined?{yaw:yaw%(Math.PI*2),pitch}:{})}));
}
export function mergeTraceCommands(...lists){
 const seen=new Set(),out=[];
 for(const list of lists)for(const c of sanitizeTraceCommands(list)){
  const key=c.life+":"+c.token+":"+c.action;if(seen.has(key))continue;seen.add(key);out.push(c);if(out.length===TRACE_COMMAND_LIMIT)return out;
 }
 return out;
}
