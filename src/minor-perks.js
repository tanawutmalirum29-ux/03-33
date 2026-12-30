// Optional secondary perks. Two distinct choices, no movement-speed,
// heart, attack-range or resource-quota changes. Numbers are multiplicative
// with the existing major perk; no hidden actor positions are exposed.
export const MINOR_LIMIT=2;
export const SURVIVOR_MINOR_PERKS=Object.freeze({
 closeCall:{name:"เฉียดความตาย",detail:"หลบการโจมตีจริงสำเร็จด้วยการเดินหรือสกิล · ฝีเท้าเงียบ 3 วิ · คูลดาวน์ 20 วิ"},
 noHesitation:{name:"ไร้ความลังเล",detail:"ปีนหน้าต่างภายใน 2 วิหลังหลบการโจมตีสำเร็จ ใช้เวลาน้อยลง 25% · คูลดาวน์ 30 วิ"},
 beyondInstinct:{name:"เหนือสัญชาตญาณ",detail:"หลบการโจมตีจริง 2 ครั้งใน 45 วิ ลดคูลดาวน์หรือเวลาฟื้นสกิลที่กำลังนับ 20% · คูลดาวน์ 60 วิ"},
 nightEyes:{name:"ชินความมืด",detail:"เพิ่มความสว่างของภาพคุณ 7% ไม่เพิ่มระยะมองหรือมองทะลุผนัง"},
 calmMind:{name:"ใจมั่น",detail:"ลดความเข้มขอบมืดจากความกลัวอีก 8% ไม่ปิดเสียงหัวใจ"},
 spareCharge:{name:"ถ่านคุ้มค่า",detail:"ไฟฉายกินแบตลดลง 6% ไม่เพิ่มจำนวนสิทธิ์หยุดผู้ล่า"},
 steadyHands:{name:"มือมั่นคง",detail:"ช่วยเพื่อนที่ล้มเร็วขึ้น 5% ขั้นต่ำ 1 วินาที · ไม่เร่งชุบตัวเอง"},
 softStep:{name:"ก้าวเบา",detail:"ลดระยะที่ผู้ล่าได้ยินฝีเท้าของคุณ 6%"},
 quickVault:{name:"คล่องตัว",detail:"ลดเวลาปีนช่องหน้าต่างและไม้ที่พับแล้ว 8% ไม่เพิ่มความเร็วเดิน"},
 sharpEar:{name:"หูละเอียด",detail:"เพิ่มระยะได้ยินฝีเท้าผู้ล่า 6% ไม่บอกพิกัด"},
});
export const HUNTER_MINOR_PERKS=Object.freeze({
 perfectDeception:{name:"คำลวงสมบูรณ์",detail:"หากเห็นผู้รอดชีวิตใช้สกิลเคลื่อนที่หรือหลบจริงภายใน 4 ม. ขณะง้าง และตีพลาดจริง ลดเวลาพัก 30% · คูลดาวน์ 20 วิ"},
 priceOfEscape:{name:"ราคาของการหลบหนี",detail:"เห็นการใช้สกิลเคลื่อนที่จริงภายใน 6 ม. แสดงเงานิ่ง ณ จุดที่เห็นล่าสุด 2.5 วิ ไม่ติดตามตัว · คูลดาวน์ 25 วิ"},
 devilsPatience:{name:"ความอดทนของปีศาจ",detail:"ไล่ผู้รอดชีวิตคนเดิมที่เห็นจริงต่อเนื่อง 20 วิ โดยตีไม่โดน ลดคูลดาวน์สกิลประจำตัวที่เหลือ 25% ครั้งเดียวต่อการไล่ · คูลดาวน์ 60 วิ"},
 predatorInstinct:{name:"อ่านเกมขาด",detail:"เมื่อคนที่กำลังไล่หลุดจากสายตา แสดงทิศที่เคลื่อนล่าสุด 1.2 วิ · คูลดาวน์ 25 วิ"},
 killingRhythm:{name:"จังหวะสังหาร",detail:"โจมตีโดนจริงภายใน 1 วิหลังจบสกิลเคลื่อนที่ ลดคูลดาวน์สกิลนั้น 25% ครั้งเดียวต่อการใช้"},
 noEscape:{name:"ทางหนีที่คาดไว้",detail:"เมื่อคนที่กำลังไล่ปีนหน้าต่างหรือพับไม้ต่อหน้า แสดงตำแหน่งสิ่งกีดขวาง 3 วิ · คูลดาวน์ 20 วิ"},
 nightSight:{name:"ตาในเงา",detail:"เพิ่มความสว่างของภาพคุณ 6% ไม่เพิ่มระยะมองหรือมองทะลุผนัง"},
 alertEar:{name:"ฟังละเอียด",detail:"เพิ่มระยะได้ยินกิจกรรมของผู้รอดชีวิต 5% ไม่บอกพิกัด"},
 silentStep:{name:"ฝีเท้าแผ่ว",detail:"ลดระยะที่ผู้รอดชีวิตได้ยินฝีเท้าคุณ 6%"},
 steadyStrike:{name:"ตั้งหลัก",detail:"ลดเวลาพักเมื่อตีพลาด 5% · ไม่ลดเวลาเช็ดเลือด"},
 hunterVault:{name:"ข้ามไว",detail:"ลดเวลาปีนหน้าต่าง 8% ไม่เพิ่มความเร็วเดิน"},
 swiftBreak:{name:"แรงทำลาย",detail:"ลดเวลาทำลายไม้พับและกำแพงโรมัน 8% ไม่ทำลายผนังถาวร"},
 windowSeal:{name:"ปิดทางหนี",detail:"หลังปีนหน้าต่างสำเร็จ ปิดช่องนั้นอัตโนมัติ 8 วินาที ทั้งสองฝั่งปีนไม่ได้ · คูลดาวน์ 45 วินาที"},
 resilient:{name:"ทนแรงกระแทก",detail:"ลดเวลาสตั้น 5% ไม่เพิ่มภูมิคุ้มกัน"},
 bloodhound:{name:"รอยโลหิต",detail:"รอยเลือดบนพื้นคงอยู่นานขึ้น 20% ไม่เพิ่มระยะรอย 10 ม. หรือเห็นผ่านผนัง"},
 gateEcho:{name:"เสียงสะท้อนประตู",detail:"ได้ยินเสียงกลไกเปิดทางหนีไกลขึ้น 12% เฉพาะเสียงจริงที่เกิดขึ้น ไม่บอกตำแหน่งคน"},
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
export const minorVaultTime=(p,wall,base)=>{
 const faster=p?.job?(wall?.window||wall?.pallet)&&hasMinor(p,"quickVault"):wall?.window&&hasMinor(p,"hunterVault");
 return base*(faster ? .92 : 1);
};
export const minorBreakTime=(p,base)=>base*(hasMinor(p,"swiftBreak")?.92:1);
export const minorExposure=p=>hasMinor(p,"nightEyes")?1.07:hasMinor(p,"nightSight")?1.06:1;
export const minorNames=(side,ids)=>normalizeMinorPerks(side,ids).map(id=>minorRegistry(side)[id].name);
export function recommendedMinorPerks(side,role,context={}){
 // Automatic advice only; the owner can still choose any legal pair.
 // A Hard Warden in Standard Hospital benefits from following the
 // real public blood trail after using its dash, rather than faster vaults.
 if(side==="hunters"&&role==="warden"&&context.map==="hospital"&&context.scope==="standard"&&
    context.survivors===4&&context.hunters===1&&["normal","hard"].includes(context.level))return ["alertEar","bloodhound"];
 // Master roles start with their intended skill-ceiling synergies.
 // Keep the pair advisory and transferable; explicit selections remain.
 if(side==="hunters"&&role==="malphas")return ["perfectDeception","devilsPatience"];
 if(side==="hunters"&&role==="velcross")return ["predatorInstinct","killingRhythm"];
 if(side==="survivors"&&role==="raven")return ["closeCall","beyondInstinct"];
 if(side==="hunters")return role==="doll"?["swiftBreak","windowSeal"]:role==="warden"?["alertEar","hunterVault"]:["alertEar","resilient"];
 if(role==="medic"||role==="psychologist")return ["steadyHands","softStep"];
 if(role==="blind")return ["sharpEar","softStep"];
 if(role==="runner"||role==="kairos")return ["quickVault","softStep"];
 if(role==="guard")return ["spareCharge","softStep"];
 return ["softStep","steadyHands"];
}
