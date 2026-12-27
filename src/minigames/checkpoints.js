// Map-neutral checkpoint recipes. No game/map state, coordinates, callbacks or session ownership.
export const QUEST_TYPES=Object.freeze(["fuse","wires","bell","cctv","documents","safe","generator","radio","valve","computer","move","mechanism","flare","pickup"]);
const choice=(value,label)=>({value,label});
const choices=(...pairs)=>pairs.map(([value,label])=>choice(value,label));
const randomItem=a=>a[Math.min(a.length-1,Math.floor(Math.random()*a.length))];
function shuffled(a){
  const result=a.slice();
  for(let i=result.length-1;i>0;i--){const j=Math.min(i,Math.floor(Math.random()*(i+1)));[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
const colors=choices(["red","แดง ●"],["blue","น้ำเงิน ■"],["yellow","เหลือง ▲"],["green","เขียว ◆"]);
const numbers=Array.from({length:10},(_,n)=>choice("digit-"+n,String(n)));
const angles=choices(["north","↑ ขึ้น"],["east","→ ขวา"],["south","↓ ลง"],["west","← ซ้าย"]);
const bells=choices(["left","กริ่งซ้าย"],["middle","กริ่งกลาง"],["right","กริ่งขวา"]);
const switches=choices(["switch-a","A · ●"],["switch-b","B · ■"],["switch-c","C · ▲"],["switch-d","D · ◆"]);
const frequencies=choices(["freq-11","11.1 MHz"],["freq-22","22.2 MHz"],["freq-33","33.3 MHz"],["freq-44","44.4 MHz"]);
const pressure=choices(["low","แรงดันต่ำ"],["medium","แรงดันกลาง"],["high","แรงดันสูง"]);
const levers=choices(["lever-left","คันซ้าย"],["lever-middle","คันกลาง"],["lever-right","คันขวา"]);
const drawers=choices(["drawer-a","ลิ้นชัก A"],["drawer-b","ลิ้นชัก B"],["drawer-c","ลิ้นชัก C"]);
const files=choices(["file-a","แฟ้ม A · ●"],["file-b","แฟ้ม B · ■"],["file-c","แฟ้ม C · ▲"],["file-d","แฟ้ม D · ◆"]);
const seals=choices(["seal-o","ตราประทับ ●"],["seal-s","ตราประทับ ■"],["seal-t","ตราประทับ ▲"]);
const confirm=choices(["lock","ล็อกเข้าที่"],["release","คลายออก"],["reverse","กลับด้าน"]);
const checks=choices(["ok","ผ่าน · ✓"],["fault","ผิดปกติ · !"],["off","ปิด · ×"]);
const covers=choices(["cover-a","ฝาปิด A"],["cover-b","ฝาปิด B"],["cover-c","ฝาปิด C"]);
const channels=choices(["channel-a","ช่อง A"],["channel-b","ช่อง B"],["channel-c","ช่อง C"]);
const levels=choices(["level-1","ระดับ 1"],["level-2","ระดับ 2"],["level-3","ระดับ 3"]);
const report=choices(["send","ส่งรายงาน"],["discard","ยกเลิก"],["retry","ตรวจใหม่"]);
const recordIds=choices(["id-17","เลข 17"],["id-24","เลข 24"],["id-33","เลข 33"],["id-48","เลข 48"]);
const pages=choices(["page-1","หน้า 1"],["page-2","หน้า 2"],["page-3","หน้า 3"],["page-4","หน้า 4"]);
const voltage=choices(["volt-12","12 V"],["volt-24","24 V"],["volt-48","48 V"]);
const focus=choices(["focus-near","ระยะใกล้"],["focus-mid","ระยะกลาง"],["focus-far","ระยะไกล"]);
const stamps=choices(["time-1","03:31"],["time-2","03:32"],["time-3","03:33"],["time-4","03:34"]);
const longTask=s=>(s.baseSeconds??s.seconds)>=17;
const mediumTask=s=>(s.baseSeconds??s.seconds)>=12;
const extra=(enabled,...rows)=>enabled?rows:[];
function checkpoint(prompt,prefix,options,expected=randomItem(options),visual="select",extra={}){
  return {prompt,clue:prefix+expected.label,clueKey:expected.label,expected:expected.value,options:shuffled(options),visual,...extra};
}
function sequenceOf(pool,n){
  let last=null;
  return Array.from({length:n},()=>{const next=randomItem(pool.filter(x=>x!==last));last=next;return next;});
}
function codeFor(spec){return /^\d{2,6}$/.test(spec.code??"")?String(spec.code):sequenceOf(numbers,3).map(x=>x.label).join("");}
function keypad(code,action){
  return [...code].map((digit,i)=>checkpoint(action,"รหัสจากบันทึก "+[...code].join(" ")+" · หลักที่ "+(i+1)+": ",numbers,numbers[Number(digit)],"keypad"));
}
// Roster-tier extras add independent checks of the same physical device;
// total authored active duration still comes from spec.seconds.
function tierChecks(s){
 const tier=Number.isInteger(s.verificationTier)?Math.max(0,Math.min(2,s.verificationTier)):0;
 if(!tier)return [];
 const rows={
  fuse:[["ตรวจขั้ววงจรสำรอง","ป้ายแรงดันวงจรสำรอง: ",voltage,"pressure"],["ยืนยันฝาป้องกันไฟลัดวงจร","ป้ายฝาครอบสำรอง: ",covers,"drawer"]],
  wires:[["ตรวจสายดินแยกจากสายจ่ายไฟ","เครื่องหมายสายดิน: ",colors,"wire"],["ทดสอบฉนวนก่อนจ่ายไฟ","ค่าฉนวนตามใบตรวจ: ",levels,"pressure"]],
  bell:[["ตรวจช่องสัญญาณสำรองของจุดเรียก","ป้ายวงจรเรียกสำรอง: ",channels,"switch"],["ยืนยันทะเบียนอุปกรณ์จากจอ","หมายเลขทะเบียนอุปกรณ์: ",recordIds,"file"]],
  cctv:[["ตรวจเวลาเฟรมสำรองกับใบบันทึก","เวลาภาพสำรอง: ",stamps,"stamp"],["บันทึกหมายเลขหลักฐานแยกชุด","หมายเลขภาพจากทะเบียน: ",recordIds,"file"]],
  documents:[["เปิดแฟ้มอ้างอิงชุดที่สอง","รหัสแฟ้มอ้างอิง: ",files,"file"],["ตรวจหมายเลขรายการชุดอ้างอิง","เลขทะเบียนอ้างอิง: ",recordIds,"keypad"]],
  safe:[["ตรวจตราประจำตู้กับทะเบียนกุญแจ","ตราประจำตู้: ",seals,"stamp"],["ทดสอบคันล็อกสำรองก่อนหยิบ","คันล็อกสำรอง: ",levers,"lever"]],
  generator:[["ทดสอบแรงดันโหลดสำรอง","แรงดันตามป้ายโหลด: ",voltage,"pressure"],["สับวงจรจ่ายไฟสำรองแยกชุด","วงจรสำรอง: ",switches,"switch"]],
  radio:[["ทดสอบคลื่นสำรองก่อนส่งข้อมูล","คลื่นสำรองที่ระบุ: ",frequencies,"frequency"],["ตรวจช่องรายงานสำรอง","เลขช่องรายงานสำรอง: ",channels,"switch"]],
  valve:[["ตรวจแรงดันหลังวาล์วอีกจุด","ค่าลงทะเบียนปลายท่อ: ",pressure,"pressure"],["ทดสอบคันล็อกทางน้ำสำรอง","คันล็อกปลายท่อ: ",levers,"lever"]],
  computer:[["ตรวจทะเบียนผลลัพธ์ชุดสำรอง","เลขรายการสำรอง: ",recordIds,"keypad"],["ยืนยันส่งผลลัพธ์ผ่านพอร์ตสำรอง","ช่องส่งข้อมูลสำรอง: ",channels,"switch"]],
  move:[["ตรวจแนวล้ออีกด้านก่อนล็อก","แนวล้อสำรอง: ",angles,"direction"],["ล็อกสลักนิรภัยล้ออีกด้าน","สลักนิรภัย: ",levers,"lever"]],
  mechanism:[["ทดสอบแนวลูกเบี้ยวสำรอง","แนวกลไกสำรอง: ",angles,"direction"],["ล็อกคันกลไกนิรภัยชุดที่สอง","คันนิรภัย: ",levers,"lever"]],
  flare:[["ตรวจเลขล็อตลูกสัญญาณสำรอง","เลขล็อต: ",recordIds,"file"],["ยืนยันช่องสัญญาณฉุกเฉินสำรอง","ช่องสัญญาณฉุกเฉิน: ",channels,"switch"]],
  pickup:[["ตรวจทะเบียนชิ้นส่วนสำรองในช่อง","หมายเลขชิ้นส่วนตามบัญชี: ",recordIds,"file"],["ยืนยันตราประจำชิ้นส่วนที่สอง","ตราบัญชีเบิกสำรอง: ",seals,"stamp"]],
 };
 return (rows[s.type]||[]).slice(0,tier).map(([prompt,prefix,options,visual])=>checkpoint(prompt,prefix,options,undefined,visual));
}
function makeBasePuzzle(spec,device=false){
  let key,seq;
  const long=longTask(spec),medium=mediumTask(spec);
  switch(spec.type){
    case "fuse":return [
      ...extra(long,checkpoint("เปิดฝาครอบช่องวงจร","เลขฝาครอบในผัง: ",covers,undefined,"drawer"),
        checkpoint("ตรวจพิกัดแรงดันฟิวส์","พิกัดบนวงจร: ",voltage,undefined,"pressure")),
      checkpoint("หันขั้วฟิวส์ให้ตรงร่อง","ลูกศรบนช่องฟิวส์: ",angles,undefined,"direction"),
      checkpoint("เลือกช่องฟิวส์ที่มีเครื่องหมายเดียวกัน","ป้ายวงจรที่ต้องต่อ: ",colors,undefined,"fuse-slot"),
      checkpoint("กดสลักเพื่อยืนยันว่าแน่น","สลักต้องอยู่ที่: ",confirm,confirm[0],"lock"),
      ...extra(medium,checkpoint("ทดสอบวงจรแล้วปิดฝาครอบ","ตรวจไฟสถานะวงจร: ",checks,checks[0],"switch"))];
    case "wires":return [
      ...extra(long,checkpoint("เปิดฝาครอบสายและตรวจหมายเลขชุด","ฝาครอบตรงหมายเลข: ",covers,undefined,"drawer")),
      ...shuffled(colors).slice(0,long?4:3).map((wire,i)=>checkpoint("ต่อปลายสายเข้าขั้วที่ตรงกัน","สาย "+(i+1)+" · สีและรูป: ",colors,wire,"wire")),
      ...extra(long,checkpoint("ตรวจวงจรครบและปิดฝาครอบ","สถานะทดสอบความต่อเนื่อง: ",checks,checks[0],"switch"))];
    case "bell":
      seq=Array.isArray(spec.sequence)&&spec.sequence.length>=2&&spec.sequence.length<=5&&spec.sequence.every(v=>bells.some(c=>v===c.label))?spec.sequence.map(v=>bells.find(c=>c.label===v)):sequenceOf(bells,3);
      return [
        ...extra(long,checkpoint("เปิดช่องวงจรกริ่งที่ระบุ","ป้ายช่องสัญญาณ: ",channels,undefined,"switch")),
        ...seq.map((v,i)=>checkpoint("แตะกริ่งตามลำดับที่บันทึก","สัญญาณ "+seq.map(c=>c.label).join(" → ")+" · ข้อ "+(i+1)+": ",bells,v,"bell")),
        ...extra(long,checkpoint("ทดสอบเสียงกริ่งแล้วรับรองสัญญาณ","สถานะจากจอแสดงผล: ",checks,checks[0],"confirm"))];
    case "cctv":{
      const secure=Array.isArray(spec.cameraIndices)?[...new Set(spec.cameraIndices.filter(n=>Number.isInteger(n)&&n>=0&&n<16))].slice(0,8):[];
      const feeds=(secure.length>=2?secure:[0,1,2,3]).map(n=>choice("camera-"+n,"กล้อง "+String(n+1).padStart(2,"0")));
      const feed=randomItem(feeds),camera=secure.length>=2?{camera:Number(feed.value.slice(7))}:{};
      const save=choices(["save-frame","บันทึกเฟรม"],["delete-frame","ลบภาพ"],["restart","เริ่มใหม่"]);
      const seal=randomItem(seals),stamp=randomItem(stamps);
      const evidence={camera:Number(feed.value.slice(7)),label:seal.label,x:randomItem([.22,.72]),y:randomItem([.25,.68])};
      // Evidence is rendered by the UI over the selected live feed;
      // the clue indicates where to inspect, not the answer to click.
      const inspect=checkpoint("ตรวจสัญลักษณ์หลักฐานจากภาพกล้อง","",seals,seal,"camera-marker",{...camera,evidence});
      inspect.clue="ตรวจตราที่ติดบนภาพ "+(evidence.x<.5?"ซ้าย":"ขวา")+(evidence.y<.5?"บน":"ล่าง")+" ของ "+feed.label;
      return [
        ...extra(long,checkpoint("เปิดช่องรับสัญญาณจอเก่า","พอร์ตจากแผนผังจอ: ",channels,undefined,"switch")),
        checkpoint("เลือกภาพจากกล้องที่ระบุ","หมายเลขบนใบบันทึก: ",feeds,feed,"camera",device&&secure.length>=2?{cameraIndices:secure}:{}),
        ...extra(long,checkpoint("ปรับระยะโฟกัสกล้องตามค่าที่ระบุ","ตำแหน่งภาพ: ",focus,undefined,"direction",camera)),
        inspect,
        ...extra(long,checkpoint("กำหนดเวลาของเฟรมหลักฐาน","เวลาบนเฟรมที่ตรวจสอบ: ",stamps,stamp,"stamp",camera)),
        checkpoint("ยืนยันเฟรมหลักฐาน","เลือกบันทึกภาพ: ",save,save[0],"confirm",camera)];
    }
    case "documents":
      key=randomItem(files);
      return [
        checkpoint("เลือกแฟ้มที่มีรหัสตรงกัน","รหัสบนปก: ",files,key,"file"),
        ...extra(long,
          checkpoint("เปิดหน้าที่อ้างถึงในสารบัญ","เลขหน้าจากสารบัญ: ",pages,undefined,"file"),
          checkpoint("ตรวจหมายเลขรายการกับทะเบียน","เลขกำกับในทะเบียน: ",recordIds,undefined,"keypad")),
        checkpoint("ตรวจตราประทับในแฟ้ม","ตราที่ต้องตรงกับทะเบียน: ",seals,undefined,"stamp"),
        checkpoint("จัดเอกสารเข้าแฟ้มให้ถูกชุด","ปิดเอกสารเข้าชุด: ",files,key,"file")];
    case "safe":return [...keypad(codeFor(spec),"กดรหัสตู้ทีละหลัก"),
      ...extra(medium,checkpoint("หมุนมือจับตู้ไปทิศเปิด","ลูกศรบนมือจับ: ",angles,undefined,"direction")),
      ...extra(long,checkpoint("คลายสลักตามเครื่องหมายตู้","สลักที่ปลด: ",levers,undefined,"lever"),
        checkpoint("ยืนยันกลไกเปิดพร้อมหยิบของ","ตำแหน่งสลัก: ",confirm,confirm[1],"lock"))];
    case "generator":return [
      ...extra(long,
        checkpoint("ตรวจสภาพไฟและเชื้อเพลิง","ระดับจากมาตรวัดเชื้อเพลิง: ",levels,undefined,"pressure"),
        checkpoint("เสียบขั้วแบตเตอรี่ให้ตรงตำแหน่ง","ขั้วแบตเตอรี่: ",voltage,undefined,"fuse-slot")),
      checkpoint("ต่อสายเครื่องกำเนิดกับวงจร","ขั้วสายที่ระบุ: ",colors,undefined,"wire"),
      checkpoint("ปรับแรงดันให้อยู่ในช่วงป้าย","แรงดันที่ระบุ: ",pressure,undefined,"pressure"),
      checkpoint("โยกคันสตาร์ตตามป้าย","คันสตาร์ต: ",levers,undefined,"lever"),
      ...extra(long,checkpoint("ตรวจแรงดันขาออกก่อนจ่ายไฟ","สถานะเครื่อง: ",checks,checks[0],"pressure")),
      checkpoint("ล็อกสวิตช์จ่ายไฟ","ตำแหน่งสวิตช์: ",switches,undefined,"switch")];
    case "radio":return [
      checkpoint("ตั้งคลื่นวิทยุให้ตรงกับบันทึก","ความถี่ที่ระบุ: ",frequencies,frequencies.find(v=>v.label===Number(spec.frequency).toFixed(1)+" MHz"),"frequency"),
      checkpoint("หันเสารับสัญญาณตามเครื่องหมาย","ทิศสัญญาณ: ",angles,undefined,"direction"),
      ...extra(long,checkpoint("กรองสัญญาณรบกวนตามแถบวัด","ระดับสัญญาณ: ",levels,undefined,"pressure"),
        checkpoint("ล็อกความถี่ที่รับได้","ตำแหน่งล็อกการจูน: ",confirm,confirm[0],"lock")),
      checkpoint("ส่งข้อมูลผ่านช่องที่ถูกต้อง","ช่องส่ง: ",switches,undefined,"switch"),
      ...extra(long,checkpoint("ยืนยันส่งข้อความจากวิทยุ","คำสั่งหลังเสียงตอบรับ: ",report,report[0],"confirm"))];
    case "valve":return [
      ...extra(long,checkpoint("ตรวจมาตรวัดหน้าวาล์วก่อนปรับ","ค่าป้ายเดิม: ",pressure,undefined,"pressure"),
        checkpoint("ปลดคันล็อกวาล์วที่ถูกต้อง","คันล็อก: ",levers,undefined,"lever")),
      device?checkpoint("ต่อท่อน้ำจากซ้ายไปขวา","",choices(["water","ต่อครบทั้ง 9 ช่อง"]),undefined,"plumbing"):
        checkpoint("หมุนวาล์วไปตามลูกศร","ทิศลูกศร: ",angles,undefined,"valve"),
      checkpoint("ปรับแรงดันตามมาตรวัด","ค่าที่ต้องการ: ",pressure,undefined,"pressure"),
      ...extra(long,checkpoint("ตรวจว่าระบบไม่รั่วก่อนจ่ายน้ำ","ผลทดสอบ: ",checks,checks[0],"switch")),
      checkpoint("ยืนยันตำแหน่งล็อกของวาล์ว","ตำแหน่งที่ถูกต้อง: ",confirm,confirm[0],"lock")];
    case "computer":return [
      ...extra(long,checkpoint("เลือกโปรแกรมจากสัญลักษณ์หน้าจอ","สัญลักษณ์โปรแกรม: ",switches,undefined,"switch")),
      ...keypad(codeFor(spec),"ป้อนรหัสระบบทีละหลัก"),
      checkpoint("เลือกพอร์ตที่ต้องส่งข้อมูล","ช่องปลายทาง: ",switches,undefined,"switch"),
      ...extra(long,checkpoint("ตรวจผลและส่งข้อมูลที่ยืนยันแล้ว","คำสั่งผลลัพธ์: ",report,report[0],"confirm"))];
    case "move":return [
      ...extra(long,checkpoint("ตรวจทางเคลื่อนย้ายที่ไม่ติดสิ่งกีดขวาง","ช่องทางในผัง: ",channels,undefined,"switch")),
      checkpoint("ปลดตัวล็อกให้วัตถุเคลื่อนที่ได้","คันปลดล็อก: ",levers,undefined,"lever"),
      checkpoint("ดันวัตถุตามลูกศรบนพื้น","ทิศที่ระบุ: ",angles,undefined,"direction"),
      ...extra(long,checkpoint("ตรวจระดับและแนววัตถุที่จุดหมาย","ระดับที่ควรตรง: ",levels,undefined,"pressure")),
      checkpoint("ล็อกวัตถุไว้ที่จุดหมาย","ยืนยันตำแหน่ง: ",confirm,confirm[0],"lock")];
    case "mechanism":return [
      ...extra(long,checkpoint("ตรวจและเปิดฝาครอบกลไกที่ระบุ","รหัสฝาครอบ: ",covers,undefined,"drawer")),
      ...sequenceOf(levers,3).map((lever,i)=>checkpoint("โยกคันกลไกตามลำดับ","แผ่นกำกับขั้น "+(i+1)+": ",levers,lever,"lever")),
      ...extra(long,checkpoint("หมุนลูกเบี้ยวไปแนวเครื่องหมาย","แนวลูกเบี้ยว: ",angles,undefined,"direction"),checkpoint("ตรวจกลไกเข้าล็อกแล้วทดลองเปิด","ผลการทดสอบ: ",checks,checks[0],"confirm"))];
    case "flare":return [
      ...extra(long,checkpoint("ตรวจลูกสัญญาณก่อนประกอบ","เครื่องหมายล็อตอุปกรณ์: ",seals,undefined,"stamp")),
      checkpoint("วางลูกสัญญาณเข้าในช่องที่ถูกต้อง","ช่องอุปกรณ์: ",colors,undefined,"fuse-slot"),
      checkpoint("หันอุปกรณ์ไปทิศที่กำหนด","ทิศสัญญาณ: ",angles,undefined,"direction"),
      ...extra(long,checkpoint("ปลดสลักเตรียมส่งสัญญาณ","สลักก่อนส่ง: ",confirm,confirm[1],"lock")),
      checkpoint("ยืนยันการส่งสัญญาณ","สัญญาณส่ง: ",switches,undefined,"switch")];
    case "pickup":{
      const take=choices(["take","หยิบของ"],["leave","วางกลับ"],["close","ปิดช่อง"]);
      return [
        checkpoint("เลือกช่องเก็บที่มีป้ายตรงกัน","ป้ายที่ระบุ: ",drawers,undefined,"drawer"),
        ...extra(long,checkpoint("ปลดสลักช่องเก็บตามป้าย","คันปลดสลัก: ",levers,undefined,"lever")),
        checkpoint("ตรวจรหัสก่อนหยิบ","เครื่องหมายบนของ: ",seals,undefined,"stamp"),
        ...extra(long,checkpoint("เปรียบเทียบหมายเลขกับบัญชีเบิกของ","หมายเลขทะเบียน: ",recordIds,undefined,"file")),
        checkpoint("เก็บของที่ตรวจแล้ว","การยืนยัน: ",take,take[0],"confirm")];
    }
    default:return [];
  }
}

// A station may replace display text without changing option IDs, answers,
 // randomization, or timing. Content is chosen by its authored map adapter.
export function validCheckpointCopy(copy){
 if(copy==null)return true;
 if(typeof copy!=="object"||Array.isArray(copy)||Object.getPrototypeOf(copy)!==Object.prototype)return false;
 return Object.entries(copy).length<=40&&Object.entries(copy).every(([from,to])=>from.length>0&&from.length<=180&&typeof to==="string"&&to.length>0&&to.length<=180);
}
export const CHECKPOINT_PROFILES=Object.freeze(["choice","device"]);
export function makeCheckpointPuzzle(spec,profile=spec?.minigameProfile??"choice"){
 if(!QUEST_TYPES.includes(spec?.type)||!Number.isFinite(spec.seconds)||spec.seconds<=0||spec.seconds>180||!CHECKPOINT_PROFILES.includes(profile)||!validCheckpointCopy(spec.minigameCopy))return [];
 const base=makeBasePuzzle(spec,profile==="device");
 const checkpoints=profile==="device"?[...base,...tierChecks(spec)]:base;
 const copy=spec.minigameCopy;
 if(!copy)return checkpoints;
 return checkpoints.map(c=>{
  const prompt=Object.hasOwn(copy,c.prompt)?copy[c.prompt]:c.prompt;
  // Only the authored prefix is replaceable, never clueKey, options,
  // expected value or generated evidence coordinates.
  let clue=c.clue;
  for(const [from,to] of Object.entries(copy))if(clue.startsWith(from)&&from.endsWith(": ")){clue=to+clue.slice(from.length);break;}
  return {...c,prompt,clue};
 });
}

export function plannedCheckpointSteps(s){
  if(!QUEST_TYPES.includes(s?.type))return 0;
  const long=longTask(s),medium=mediumTask(s),tier=s.minigameProfile==="choice"?0:Number.isInteger(s.verificationTier)?s.verificationTier:0;
  const digits=/^\d{2,6}$/.test(s.code??"")?String(s.code).length:3;
  if(s.type==="bell"){
    const count=Array.isArray(s.sequence)&&s.sequence.length>=2&&s.sequence.length<=5&&s.sequence.every(v=>bells.some(c=>v===c.label))?s.sequence.length:3;
    return count+(long?2:0)+tier;
  }
  return ({
    fuse:3+(long?2:0)+(medium?1:0),wires:long?6:3,cctv:long?6:3,documents:long?5:3,
    safe:digits+(medium?1:0)+(long?2:0),generator:long?7:4,radio:long?6:3,valve:long?6:3,
    computer:digits+1+(long?2:0),move:long?5:3,mechanism:long?6:3,flare:long?5:3,pickup:long?5:3,
  })[s.type]+tier;
}
