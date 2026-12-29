// Optional secondary perks. Two distinct choices, no movement-speed,
// heart, attack-range or resource-quota changes. Numbers are multiplicative
// with the existing major perk; no hidden position or timer is added.
export const MINOR_LIMIT=2;
export const SURVIVOR_MINOR_PERKS=Object.freeze({
 nightEyes:{name:"ชินความมืด",detail:"เพิ่มความสว่างของภาพคุณ 7% ไม่เพิ่มระยะมองหรือมองทะลุผนัง"},
 calmMind:{name:"ใจมั่น",detail:"ลดความเข้มขอบมืดจากความกลัวอีก 8% ไม่ปิดเสียงหัวใจ"},
 spareCharge:{name:"ถ่านคุ้มค่า",detail:"ไฟฉายกินแบตลดลง 6% ไม่เพิ่มจำนวนสิทธิ์หยุดผู้ล่า"},
 steadyHands:{name:"มือมั่นคง",detail:"ช่วยเพื่อนที่ล้มเร็วขึ้น 5% ขั้นต่ำ 1 วินาที · ไม่เร่งชุบตัวเอง"},
 softStep:{name:"ก้าวเบา",detail:"ลดระยะที่ผู้ล่าได้ยินฝีเท้าของคุณ 6%"},
 sharpEar:{name:"หูละเอียด",detail:"เพิ่มระยะได้ยินฝีเท้าผู้ล่า 6% ไม่บอกพิกัด"},
});
export const HUNTER_MINOR_PERKS=Object.freeze({
 nightSight:{name:"ตาในเงา",detail:"เพิ่มความสว่างของภาพคุณ 6% ไม่เพิ่มระยะมองหรือมองทะลุผนัง"},
 alertEar:{name:"ฟังละเอียด",detail:"เพิ่มระยะได้ยินกิจกรรมของผู้รอดชีวิต 5% ไม่บอกพิกัด"},
 silentStep:{name:"ฝีเท้าแผ่ว",detail:"ลดระยะที่ผู้รอดชีวิตได้ยินฝีเท้าคุณ 6%"},
 steadyStrike:{name:"ตั้งหลัก",detail:"ลดเวลาพักเมื่อตีพลาด 5% · ไม่ลดเวลาเช็ดเลือด"},
 resilient:{name:"ทนแรงกระแทก",detail:"ลดเวลาสตั้น 5% ไม่เพิ่มภูมิคุ้มกัน"},
});
export const minorRegistry=side=>side==="hunters"?HUNTER_MINOR_PERKS:SURVIVOR_MINOR_PERKS;
export function normalizeMinorPerks(side,ids){
 if(!Array.isArray(ids))return [];
 const registry=minorRegistry(side);
 return [...new Set(ids.filter(id=>typeof id==="string"&&Object.hasOwn(registry,id)))].slice(0,MINOR_LIMIT);
}
export function validMinorPerks(side,ids){
 return Array.isArray(ids)&&ids.length<=MINOR_LIMIT&&normalizeMinorPerks(side,ids).length===ids.length;
}
export const hasMinor=(actor,id)=>Array.isArray(actor?.minorPerks)&&actor.minorPerks.includes(id)&&
 Object.hasOwn(minorRegistry(actor.type?"hunters":"survivors"),id);
export function applyMinorPerks(actor,ids){
 const perks=normalizeMinorPerks(actor.type?"hunters":"survivors",ids);
 if(perks.length)actor.minorPerks=perks;else delete actor.minorPerks;
 return perks;
}
export const minorExposure=p=>hasMinor(p,"nightEyes")?1.07:hasMinor(p,"nightSight")?1.06:1;
export const minorNames=(side,ids)=>normalizeMinorPerks(side,ids).map(id=>minorRegistry(side)[id].name);
export function recommendedMinorPerks(side,role){
 if(side==="hunters")return role==="doll"?["alertEar","steadyStrike"]:["alertEar","resilient"];
 if(role==="medic"||role==="psychologist")return ["steadyHands","softStep"];
 if(role==="blind")return ["sharpEar","softStep"];
 if(role==="guard"||role==="runner")return ["spareCharge","softStep"];
 return ["softStep","steadyHands"];
}
