import { remainingListens, listening, startListen, cancelListen } from "./listen-perk.js";
// Authoritative perk definitions shared by lobby, host simulation and HUD.
export const PERKS=Object.freeze({
 lightborn:{name:"พลังจากแสง",detail:"เมื่อระบบไฟของด่านทำงานครบ ลดเวลาสตั้น 20% (คูณกับสกิลติดตัว)"},
 golden:{name:"ร่างทอง",detail:"ต้านสตั้นทุกชนิด 5 วิ ต้องกดก่อนถูกหยุด · คูลดาวน์ 45 วิ",active:true},
 bloodlust:{name:"กระหายการล่า",detail:"โจมตีพลาด ลดช่วงพักหลังโจมตี 25%"},
 silent:{name:"ฝีเท้าไร้เสียง",detail:"ระยะได้ยินฝีเท้าผีลดลง 50%"},
 hearing:{name:"ประสาทหลอน",detail:"ระยะได้ยินเสียงคนเพิ่ม 30% ไม่เห็นพิกัดผ่านกำแพง"},
 revenge:{name:"ความแค้น",detail:"หลังฟื้นจากสตั้น เดินเร็วขึ้น 15% นาน 3 วิ · พัก 20 วิ"},
 restless:{name:"วิญญาณไม่สงบ",detail:"คูลดาวน์สกิลประจำตัวลด 15% เฉพาะสกิลกดใช้"},
 drain:{name:"กลืนกินแสง",detail:"เมื่อถูกไฟฉายหยุด แบตไฟฉายลดเร็วขึ้นอีก 30%"},
 doom:{name:"เร่งอวสาน",detail:"ลดเวลารอเพื่อนช่วยคนล้ม 25%"},
 listen:{name:"เงี่ยหูฟัง",detail:"ยืนฟัง 5 วิ กดซ้ำเพื่อยกเลิก · สแกนกิจกรรมจริงทั่วพื้นที่ด่าน · ใช้ 3 ครั้ง/รอบ · พัก 35 วิ",active:true},
 fear:{name:"กลิ่นความกลัว",detail:"ได้ยินเสียงหายใจหวาดกลัวจากคนที่ความกลัวสูงในระยะ 9 ม. ผนังลดระยะ"},
});
export const eligiblePerks=(type,rescue=true)=>Object.keys(PERKS).filter(id=>(id!=="restless"||["warden","blackout"].includes(type))&&(id!=="doom"||rescue));
export function resolvePerk(id,type,rescue,random=Math.random){
 const allowed=eligiblePerks(type,rescue);
 return id==="random"?allowed[Math.min(allowed.length-1,Math.floor(random()*allowed.length))]:allowed.includes(id)?id:"lightborn";
}
export const goldProtected=g=>g?.goldTime>0||g?.golden===true;
export const perkReady=g=>!!PERKS[g?.perk]?.active&&g.active&&!g.delay&&!g.stun&&!g.frozen&&!g.goldTime&&!g.perkRecharge&&!(g.attack?.phase==="recovery"&&g.attack.outcome==="hit")&&!listening(g)&&!g.wardrobeSearch&&!g.doorPush&&
 (g.perk!=="listen"||remainingListens(g)>0&&!g.attack&&!g.dash);
// A second explicit tap is allowed during a listen even when the last charge is spent.
export const perkActionReady=g=>listening(g)||perkReady(g);
export function activatePerk(g,game){
 if(listening(g)){cancelListen(g);return true;}
 if(!perkReady(g))return false;
 if(g.perk==="listen")return startListen(game);
 g.goldTime=5;g.perkRecharge=45;return true;
}
export function tickPerks(g,dt){
 for(const key of ["goldTime","perkRecharge","rageTime","rageRecharge"])if(g[key]>0)g[key]=Math.max(0,g[key]-dt);
}
export function triggerRevenge(g){
 if(g.perk==="revenge"&&!g.rageRecharge){g.rageTime=3;g.rageRecharge=20;}
}
export const skillCooldown=(actor,base)=>base*(actor.perk==="restless"?.85:1);
export const hearingMultiplier=g=>g?.perk==="hearing"?1.3:1;
export const footstepMultiplier=g=>g?.perk==="silent"?.5:1;
export const stunMultiplier=(g,fuses)=>(g.type==="doll"?.4:1)*(g.perk==="lightborn"&&fuses>=2?.8:1);
export function publicGhost(g){
 const {perk,goldTime,perkRecharge,rageTime,rageRecharge,listenTime,listenUses,listenStart,listenNext,listenMarks,listenOrigin,listenLead,wardrobeSearch,wardrobeCooldown,doorPush,...visible}=g;
 return {...visible,golden:goldProtected(g)};
}
