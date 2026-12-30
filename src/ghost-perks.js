import {FLICKER,flickerReady,activateFlicker} from "./flicker-perk.js";
import {hasMinor} from "./minor-perks.js";
import { hunterSkillLocked } from "./hunter-skill-lock.js";
import { traceReady } from "./trace-state.js";
import { remainingListens, listening, startListen, cancelListen } from "./listen-perk.js";
// Authoritative perk definitions shared by lobby, host simulation and HUD.
export const PERKS=Object.freeze({
 lightborn:{name:"พลังจากแสง",detail:"ลดเวลาสตั้น 10% ต่อระบบไฟหลักที่เปิดสำเร็จ สูงสุด 30% (คูณกับสกิลติดตัว)"},
 golden:{name:"ร่างทอง",detail:"ต้านสตั้นทุกชนิด 5 วิ ต้องกดก่อนถูกหยุด · คูลดาวน์ 45 วิ",active:true},
 bloodlust:{name:"กระหายการล่า",detail:"โจมตีพลาด ลดช่วงพักหลังโจมตี 25%"},
 silent:{name:"ฝีเท้าไร้เสียง",detail:"ระยะได้ยินฝีเท้าผีลดลง 50%"},
 hearing:{name:"ประสาทหลอน",detail:"ระยะได้ยินเสียงคนเพิ่ม 30% ไม่เห็นพิกัดผ่านกำแพง"},
 revenge:{name:"ความแค้น",detail:"หลังฟื้นจากสตั้น เดินเร็วขึ้น 15% นาน 3 วิ · คูลดาวน์ 20 วิ"},
 shadowEcho:{name:"เสียงลอดเงา",detail:"เฉพาะเวสเปอร์: ได้ยินเสียงทำภารกิจจริงไกลขึ้นจาก 5 เป็น 6.5 ม. และเป็น 8 ม. ขณะอยู่ในเงา · เสียงเบาลงตามระยะและผนัง ไม่ได้เห็นตำแหน่งผู้รอดชีวิต"},
 restless:{name:"วิญญาณไม่สงบ",detail:"คูลดาวน์สกิลประจำตัวลด 15% เฉพาะสกิลกดใช้"},
 drain:{name:"กลืนกินแสง",detail:"เมื่อถูกไฟฉายหยุด แบตไฟฉายลดเร็วขึ้นอีก 30%"},
 trace:{name:"สะกดรอยอาถรรพ์",detail:"กดค้างแล้วลากเล็ง ปล่อยที่เป้าสีทองเพื่อวาร์ป ยกเลิกด้วย ✕ หรือ Esc · เตือนคนในรัศมี 3 ม. ล่วงหน้า 1.5 วิ · คูลดาวน์ 150 วิ",active:true},
 listen:{name:"เงี่ยหูฟัง",detail:"ยืนฟัง 5 วิ กดซ้ำเพื่อยกเลิก · สแกนกิจกรรมจริงทั่วพื้นที่ด่าน · คูลดาวน์ 35 วิ",active:true},
 fear:{name:"กลิ่นความกลัว",detail:"เพิ่มระยะได้ยินเสียงหัวใจและหายใจหวาดกลัว 50% · หัวใจสูงสุด 18 ม. หายใจ 13.5 ม. ผนังลดระยะ"},
 flicker:{name:"พริบตา",detail:"พุ่งตรงไปข้างหน้าสูงสุด 4 ม. ใช้ระหว่างง้างตีได้ ข้ามช่องหน้าต่างหรือไม้พับได้ ไม่ทะลุกำแพงทึบ · คูลดาวน์ 120 วิ",active:true},
 hopeExtinguished:{name:"ความหวังดับสูญ",detail:"เมื่อภารกิจหลักครบและเข้าสู่ช่วงเตรียมเปิดทางหนี ดวงตาแดง การโจมตีจริงเสีย 2 หัวใจจนจบรอบ · ยังช่วยเหลือและสตั้นได้ตามปกติ"},
});
export const eligiblePerks=(type,rescue=true)=>Object.keys(PERKS).filter(id=>(id!=="restless"||["warden","blackout","shadow"].includes(type))&&(id!=="shadowEcho"||type==="shadow"));
export function resolvePerk(id,type,rescue,random=Math.random){
 const allowed=eligiblePerks(type,rescue);
 return id==="random"?allowed[Math.min(allowed.length-1,Math.floor(random()*allowed.length))]:allowed.includes(id)?id:"lightborn";
}
export const GOLD_COOLDOWN=45;
export const goldProtected=g=>g?.goldTime>0||g?.golden===true;
export const perkReady=g=>!!PERKS[g?.perk]?.active&&g.active&&!hunterSkillLocked(g)&&!g.traceAiming&&!g.traceChannel&&!g.velcrossDash&&!g.velcrossRecovery&&!g.delay&&!g.stun&&!g.frozen&&!g.goldTime&&!g.perkRecharge&&!(g.attack?.phase==="recovery"&&g.attack.outcome==="hit")&&!listening(g)&&!g.wardrobeSearch&&!g.doorPush&&
 (g.perk!=="flicker"||flickerReady(g))&&(g.perk!=="listen"||remainingListens(g)>0&&!g.attack&&!g.dash&&!g.shadowActive&&!g.shadowReform)&&(g.perk!=="trace"||traceReady(g));
// A second explicit tap is allowed during a listen even when the last charge is spent.
export const perkActionReady=g=>listening(g)||perkReady(g);
export function activatePerk(g,game){
 if(listening(g)){cancelListen(g);return true;}
 if(!perkReady(g))return false;
 if(g.perk==="listen")return startListen(game);
 if(g.perk==="flicker")return activateFlicker(game,g);
 if(g.perk==="trace")return false; // hold/release is a separate host protocol
 g.goldTime=5;g.perkRecharge=GOLD_COOLDOWN;return true;
}
export function tickPerks(g,dt){
 for(const key of ["goldTime","perkRecharge","rageTime","rageRecharge"])if(g[key]>0)g[key]=Math.max(0,g[key]-dt);
}
export function triggerRevenge(g){
 if(g.perk==="revenge"&&!g.rageRecharge){g.rageTime=3;g.rageRecharge=20;}
}
export const skillCooldown=(actor,base)=>base*(actor.perk==="restless"?.85:1);
export const hearingMultiplier=g=>(g?.perk==="hearing"?1.3:1)*(hasMinor(g,"alertEar")?1.05:1);
export const footstepMultiplier=g=>(g?.perk==="silent"?.5:1)*(hasMinor(g,"silentStep")?.94:1);
// Count host-confirmed electrical objectives, not room switches or picked-up fuses.
export function mainPowerCount(game){
 if(game.hospital){
   const log=game.hospital.log||[];
   return Number(game.installed>=2)+Number(log.some(([c,i])=>c===4&&i===1))+Number(log.some(([c,i])=>c===7&&i===0));
 }
 if(game.dorm){
   const zones=game.dorm.power&63;
   let count=0;for(let i=0;i<6;i++)if(zones&(1<<i))count++;
   return count;
 }
 return Number(game.installed>=2);
}
export const lightbornMultiplier=(g,game)=>g.perk==="lightborn"?1-.1*Math.min(3,mainPowerCount(game)):1;
export const stunMultiplier=(g,game)=>(g.type==="doll"?.4:1)*lightbornMultiplier(g,game)*(hasMinor(g,"resilient")?.95:1);
export function publicGhost(g){
 const {perk,minorPerks,windowSealCooldown,goldTime,perkRecharge,rageTime,rageRecharge,listenTime,listenUses,listenStart,listenNext,listenMarks,listenOrigin,listenLead,wardrobeSearch,wardrobeCooldown,doorPush,malphasChargeCooldown,malphasChargeSeq,malphasBindSeq,velcrossRift,velcrossDash,velcrossNotice,traceAiming,traceToken,traceChannel,traceStations,traceOutcome,skillLock,...visible}=g;
 // Fear/heart events are host-internal tracking information. Survivors
 // need only their shared meter, never another actor's directional cues.
 const privateCue=q=>q?.kind==="heartbeat"||q?.kind==="fear"||q?.kind==="questWork";
 if(visible.noises?.some(privateCue))visible.noises=visible.noises.filter(q=>!privateCue(q));
 if(privateCue(visible.heard))visible.heard=visible.noises?.at(-1)||null;
 if(privateCue(visible.trail))visible.trail=null;
 return {...visible,golden:goldProtected(g)};
}
