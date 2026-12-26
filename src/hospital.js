import {hunterSkillLocked} from "./hunter-skill-lock.js";
import { finishRound } from "./round-outcome.js";
import { B,F1,F2,ROOF,hospitalPlans,hospitalStationLabel,levels,levelName,levelCode,pad,elevation,hospitalClear,devicePose,closedDoors } from "./hospital-plan.js";
import { distance,sight,hospitalPassable } from "./floor.js";
import { addItem,full } from "./inventory.js";
import { animate } from "./actor-motion.js";
import { hideDuration } from "./hospital-hide-motion.js";
import {hunters} from "./hunters.js";
import { questAttempt,questOverview,questView } from "./quest-work.js";

export const hospitalScenario={
  map:"โรงพยาบาลร้าง",episode:"เวรสุดท้ายของสายฝน",mode:"เนื้อเรื่อง",seconds:1593,
  intro:"สิบเจ็ดปีหลังโรงพยาบาลปิด วิทยุกู้ภัยรับเสียงพยาบาลสายฝนอีกครั้ง “รถคันที่สามยังไม่ได้ออกจากตึก ช่วยดูรายชื่อให้ที”",
};
const station=(floor,id)=>{
  const r=hospitalPlans[floor].rooms[id];
  return {...r.station,name:r.name,id};
};
const panel=station(B,0);
// Independent objectives within a chapter can be split between teammates.
// Keep narrative text and coordinates out of network snapshots.
export const chapters=[
  [
    [F1,8,"เปิดใบคัดกรอง","กู้ภัยส่งผู้ป่วยมา 8 คน แต่ในใบรับตัวมีเพียง 5 ชื่อ ขอบกระดาษเขียนว่า “ตรวจกล้องรถคันที่สาม”"],
    [B,3,"เปิดกล้องรถกู้ชีพ","ภาพสุดท้ายเป็นเปลว่างสามเตียง สายฝนกำลังถอดฟิวส์ออกจากลิฟต์เพื่อหยุดมันที่ชั้นใต้ดิน"],
  ],[
    [F1,3,"เก็บฟิวส์ตู้ยา","ใต้กล่องยามีป้ายติดฟิวส์ “ห้องไฟ B1”", "fuse"],
    [B,2,"เก็บฟิวส์ช่าง","สมุดซ่อมระบุว่าลิฟต์รับคำสั่งจากดาดฟ้าเองทุกคืน เวลา 03:33","fuse"],
  ],[
    [B,0,"ต่อไฟลิฟต์","ลิฟต์ใช้ได้แล้ว เสียงเคาะดังมาจากชั้นสอง สามครั้ง แล้วเงียบไป","panel"],
  ],[
    [F1,5,"ค้นป้ายข้อมือ","มีรอยตัดบนป้ายข้อมือสามเส้น เลขเตียงยังอ่านได้"],
    [F1,1,"กู้ทะเบียนที่ถูกลบ","ชื่อที่หายไปคือ ดาว จันทร์ และแสง พวกเขาถูกย้ายขึ้นวอร์ดหลังโรงพยาบาลประกาศปิด"],
    [F1,0,"ส่องฟิล์มปอด","ฟิล์มทั้งสามใบประทับเวลาเดียวกัน แต่มีลายมือแพทย์เขียนทับว่า “ไม่เคยรับตัว”"],
    [F1,7,"เทียบรหัสตัวอย่าง","รหัสจากห้องแล็บตรงกับเตียง 201 ถึง 203 สายฝนยังตามหาญาติของทั้งสาม"],
  ],[
    [F2,0,"ต่อสายออกซิเจน","สายออกซิเจนถูกถอดจากผนังในคืนที่ไฟดับ"],
    [F2,1,"ปลดล็อกระบบฉุกเฉิน","ประตูห้องผ่าตัดเปิดได้แล้ว ใต้รถเข็นมีเทปบันทึกการส่งเวร"],
    [F2,7,"ฟังเทปส่งเวร","สายฝนฝากไว้ว่า “เรียกชื่อพวกเขาตามคิวไฟหัวเตียง อย่าให้ใครถูกลืมอีก”"],
  ],[
    [F2,4,"ตอบรับเตียง 201","ดาวตอบกลับทางอินเตอร์คอม “ฝากบอกแม่ว่าฉันมาถึงแล้ว”"],
    [F2,5,"ตอบรับเตียง 202","จันทร์บอกว่า “สายฝนไม่ได้ทิ้งเรา เธอติดอยู่ในลิฟต์”"],
    [F2,6,"ตอบรับเตียง 203","แสงกระซิบว่า “ส่งรายชื่อขึ้นเสาวิทยุบนดาดฟ้านะ”"],
  ],[
    [F2,2,"บันทึกเสียงผู้ป่วย","เสียงทั้งสามถูกรวมเป็นไฟล์เดียว มีเสียงหายใจของคนที่สี่แทรกอยู่ท้ายเทป"],
    [B,4,"เปิดสมุดยาม","ยามลงชื่อคนติดในลิฟต์เพียงคนเดียว สายฝนยังอยู่ในนั้นตอนช่างเชื่อมประตูปิด"],
    [F1,6,"ลงชื่อเวรสุดท้าย","คุณเติมชื่อสายฝนลงช่องที่ว่าง เสียงเครื่องพิมพ์ทำงานทั้งที่ไม่มีกระดาษ"],
  ],[
    [ROOF,3,"สตาร์ตเครื่องสำรอง","เครื่องส่งสัญญาณของโรงพยาบาลกลับมาทำงาน ไฟสถานะบนเสาวิทยุติดขึ้น"],
    [ROOF,1,"ปรับเสารับสัญญาณ","ความถี่ 33.3 เปิดแล้ว ปลายสายรอรายชื่อผู้สูญหาย"],
  ],[
    [ROOF,0,"ส่งรายชื่อทั้งสี่","ศูนย์รับแจ้งเหตุตอบรับข้อมูลครบสี่ชื่อ “รับทราบ ปิดเวรได้” ไฟลิฟต์ดับลงทีละชั้น"],
  ],[
    [F2,2,"ยืนยันปิดเวรสุดท้าย","ที่ห้องควบคุม รายชื่อทั้งสี่ได้รับการยืนยันในบันทึกเวรแล้ว สายฝนวางสาย คุณเลือกทางออกได้แล้ว"],
  ],
].map(group=>group.map(([floor,id,title,line,kind="task"])=>({
  ...station(floor,id),title,line,kind,
})));
export const taskTotal=chapters.flat().length;
// Preserve the 22 authored narrative entries. Each physical station gets a
// mechanic associated with its object; work is completed only by the host
// checkpoint engine, never by sending a story index.
const storyMechanics=[
  [["documents",22],["cctv",25]],
  [["pickup",12],["pickup",12]],
  [["fuse",27]],
  [["documents",18],["computer",24],["documents",18],["safe",25]],
  [["wires",26],["mechanism",28],["radio",22]],
  [["bell",17],["bell",17],["bell",17]],
  [["computer",25],["documents",20],["documents",20]],
  [["generator",29],["radio",24]],
  [["computer",25]],
  [["documents",22]],
];
for(const [c,chapter] of chapters.entries())for(const [i,task] of chapter.entries())
  {
    Object.assign(task,{questType:storyMechanics[c][i][0],workSeconds:storyMechanics[c][i][1]});
    if(task.questType==="bell"){
      const bell=hospitalPlans[task.floor].rooms[task.id]?.bedsideBell;
      if(bell)Object.assign(task,bell.station);
    }
  }
// More survivors can investigate extra wings in parallel. Keep this choice
// for the whole round so a disconnect cannot invalidate an active task.
const additional=[
  [3,F1,"ธนาคารเลือด","ตรวจเลือดสำรอง","สามถุงที่เบิกคืนนั้นยังอยู่ครบ ไม่มีใครมารับ"],
  [4,F2,"ห้องแยก","ปลดล็อกห้องแยก","เสียงเคาะในห้องว่างดังตามคิวไฟเรียกพยาบาล"],
  [6,B,"ห้องเก็บศพ","ตรวจป้ายชื่อในห้องศพ","ในลิ้นชักที่สี่มีป้ายชื่อสายฝนและบัตรพนักงานที่ยังไม่ถูกเจาะคืน"],
  [7,ROOF,"เครื่องลิฟต์","สับสวิตช์สื่อสารฉุกเฉิน","เสียงในช่องลิฟต์เงียบลง ไฟรับส่งสัญญาณกลับมาแล้ว"],
].map(([chapter,floor,name,title,line])=>({chapter,...station(floor,hospitalPlans[floor].rooms.find(r=>r.name===name).id),title,line,kind:"task",questType:({3:"documents",4:"mechanism",6:"documents",7:"wires"})[chapter],workSeconds:20}));
// Each additional initial survivor contributes exactly six authored tasks.
// The groups are cumulative and distributed across the investigation, with
// distinct physical rooms and evidence/mechanics rather than repeated clicks.
const questAdditional=[
  // Initial extra survivor 1: six different narrative chapters.
  [0,F1,"รอตรวจ 1","ตรวจคิวรถกู้ภัย","คิวสำรองยืนยันเวลาที่รถคันที่สามเข้ามา","documents"],
  [2,ROOF,"ถังน้ำ","ตรวจวาล์วแรงดันระบบอาคาร","มาตรวัดยืนยันวงจรปั๊มน้ำแยกจากวงจรสื่อสาร","valve"],
  [5,F2,"พักแพทย์ 1","ตรวจบันทึกรับรองแพทย์","ลายเซ็นแพทย์ยืนยันว่ารายชื่อทั้งสี่ไม่ได้ถูกส่งออกจากตึก","documents"],
  [7,B,"อุปกรณ์ 1","ค้นเทปสำรองจากห้องยาม","เสียงวิทยุบอกว่ามีคนติดอยู่ขณะปิดประตูลิฟต์","radio"],
  [8,F1,"แล็บ 2","ปลดสลักตู้ตัวอย่างสำรองเพื่อเทียบเลข","เลขตัวอย่างตรงกับผลตรวจที่ถูกลบออกจากระบบ","mechanism"],
  [9,F1,"ห้องพักเวร","ลงสำเนารายงานไว้ที่แผนก","รายงานถูกพิมพ์ครบและเก็บสำเนาไว้ในอาคาร","computer"],
  // Initial extra survivor 2: six different narrative chapters.
  [1,F1,"เจาะเลือด 1","ตรวจฉลากและหยิบหลอดเลือดสำรอง","เลขหลอดเลือดตรงกับรหัสป้ายข้อมือ","pickup"],
  [2,ROOF,"เครื่องลิฟต์","เตรียมวงจรสื่อสารฉุกเฉิน","ป้ายวงจรยืนยันว่าระบบรับส่งข้อมูลในช่องลิฟต์เคยถูกตัด","wires"],
  [4,F2,"ห้องแยก","ปลดล็อกห้องแยก","เสียงเคาะในห้องว่างดังตามคิวไฟเรียกพยาบาล","mechanism"],
  [6,B,"ห้องเก็บศพ","เปิดลิ้นชักเก็บป้ายชื่อในห้องศพ","ในลิ้นชักที่สี่มีป้ายชื่อสายฝนและบัตรพนักงานที่ยังไม่ถูกเจาะคืน","pickup"],
  [8,F1,"ตรวจ 6","เปรียบเทียบรายชื่อผลวินิจฉัย","รายชื่อผู้ป่วยทั้งสามตรงกับเลขเตียงที่พบ","documents"],
  [9,F1,"ตรวจ 4","เก็บแฟ้มสรุปคำให้การ","สำเนาคำให้การยืนยันข้อมูลจากหลายแผนกตรงกัน","safe"],
  // Initial extra survivor 3: six different narrative chapters.
  [0,F1,"รอตรวจ 2","ค้นและหยิบใบนัดผู้ป่วยที่ถูกทิ้ง","ใบนัดสามใบระบุหมายเลขรถเดียวกัน","pickup"],
  [2,F2,"ผ่าตัด 3","ตรวจสายเครื่องบันทึกชีพจรขาด","รหัสบนสายชี้ว่ามีการตัดวงจรบันทึกชีพจรพร้อมกันสามชุด","wires"],
  [3,F1,"CCTV","ค้นกล้องทางเดินรับตัว","กล้องสำรองบันทึกเพียงเงาเปลสามคัน","cctv"],
  [5,F2,"พักพยาบาล 1","เปิดตารางเจ้าหน้าที่เวร","รายชื่อเวรยืนยันเวลาที่สายฝนยังปฏิบัติงาน","safe"],
  [7,F2,"พักแพทย์ 2","อ่านการแก้ไขเวลาในใบสรุป","ใบสรุปยืนยันว่าเวลาออกจากตึกถูกแก้ย้อนหลัง","documents"],
  [9,F1,"ตรวจ 7","ตรวจสรุปเหตุการณ์ตามเวลา","รายงานเรียงเหตุการณ์ตรงกันตั้งแต่รถมาถึงจนตึกถูกปิด","computer"],
  // Initial extra survivor 4: six different narrative chapters.
  [1,F1,"ธนาคารเลือด","ตรวจและหยิบป้ายถุงเลือดสำรอง","สามถุงที่เบิกคืนนั้นยังอยู่ครบ ไม่มีใครมารับ","pickup"],
  [2,F2,"พักฟื้น 2","ต่อวงจรสำรองสายเรียกเจ้าหน้าที่","ป้ายขั้วสายระบุจุดที่วงจรเรียกเจ้าหน้าที่เคยหยุดทำงาน","wires"],
  [3,F1,"เจาะเลือด 2","จับคู่รหัสผลตรวจเลือด","ผลตรวจหยุดลงพร้อมกันเวลา 03:33","computer"],
  [4,F2,"ICU 2","ตรวจวาล์วแรงดันเครื่องช่วยหายใจ","มาตรวัดบันทึกเวลาสุดท้ายก่อนสายออกซิเจนถูกถอด","valve"],
  [6,B,"ชันสูตร","ตรวจทะเบียนการชันสูตร","ทะเบียนว่างทั้งที่เคยสั่งให้บันทึกผลสามราย","documents"],
  [8,F2,"พักฟื้น 1","ฟังบันทึกสายเรียกผู้ป่วยพักฟื้น","สามเตียงถูกจองไว้แต่ไม่มีบันทึกย้ายผู้ป่วยออก","radio"],
  // Initial extra survivor 5: six different narrative chapters.
  [0,F1,"รอตรวจ 3","ตรวจเลขคิวท้ายสุด","คิวท้ายสุดยังไม่ได้รับการเรียกเข้าห้องตรวจ","documents"],
  [2,ROOF,"ระบบปรับอากาศ 1","ปรับวาล์วระบายอากาศห้องเครื่อง","ป้ายระบบยืนยันว่าการระบายอากาศแยกจากวงจรส่งข้อมูล","valve"],
  [4,F2,"ผ่าตัด 2","ตรวจตู้บันทึกเครื่องมือผ่าตัด","ในตู้มีเลขเคสที่ไม่ลงทะเบียนไว้","safe"],
  [5,F2,"จุดพยาบาล 2","ฟังบันทึกการแจ้งคนสูญหายผ่านเครื่องรับสาย","เครื่องรับสายยืนยันว่าข้อมูลช่วงเวรสายฝนไม่ถูกบันทึกไว้","radio"],
  [7,F2,"พักพยาบาล 2","ยืนยันเวรที่ไม่มีผู้รับช่วง","ตารางเวรฉบับสำรองไม่มีลายเซ็นผู้รับเวร","documents"],
  [9,B,"อุปกรณ์ 3","ค้นกล่องเก็บบัตรพนักงานเก่า","พบสำเนาบัตรประจำตัวสายฝนพร้อมเวลาเข้าตึก","safe"],
  // Initial extra survivor 6: six different narrative chapters.
  [1,F1,"ตรวจ 1","เปิดแฟ้มตรวจเบื้องต้น","บันทึกยืนยันว่ามีผู้ป่วยกลุ่มหนึ่งไม่ถูกส่งเข้าห้อง","documents"],
  [3,F1,"MRI","เปิดบันทึกการสแกนสำรอง","ระบบค้นพบหมายเลขเคสที่เคยถูกลบ","computer"],
  [4,F2,"ผ่าตัด 4","กู้สัญญาณเครื่องเสียงในห้องผ่าตัด","เสียงประกาศขอความช่วยเหลือถูกบันทึกอีกหนึ่งจุด","radio"],
  [6,B,"ซักรีด","ค้นและหยิบป้ายผ้าห่มที่ส่งกลับ","ผ้าห่มทั้งสามปักชื่อผู้ป่วยที่สูญหาย","pickup"],
  [8,F1,"ตรวจ 5","ตรวจเครื่องบันทึกหมายเลขคนไข้","เครื่องยังเก็บลำดับผู้ป่วยที่ไม่ถูกลงทะเบียน","computer"],
  [9,F2,"คลังผ้า","ค้นป้ายชุดพนักงานที่ไม่ถูกคืน","ชื่อสายฝนยังอยู่ในรายการชุดรอคืน","pickup"],
  // Initial extra survivor 7: six different narrative chapters.
  [0,F1,"ตรวจ 3","ค้นรายการผู้ป่วยไม่ครบชื่อ","ใบรายการมีช่องชื่อว่างสามรายการ","documents"],
  [1,B,"อุปกรณ์ 4","ค้นทะเบียนเครื่องมือช่าง","ทะเบียนระบุวันที่ปิดระบบลิฟต์แบบผิดปกติ","documents"],
  [3,F1,"CT Scan","จับคู่เวลาภาพสแกน","เวลาภาพตรงกับเวลาที่บันทึกรถกู้ภัยหายไป","computer"],
  [5,F2,"แยกโรค 2","ตรวจบันทึกห้องที่ถูกปิด","บันทึกการปิดห้องระบุเวลาตรงกับกะเวร","documents"],
  [7,F2,"แยกโรค 3","เปิดกล่องรายงานเวรก่อนปิดตึก","กล่องเก็บสำเนาใบส่งเวรฉบับสุดท้าย","safe"],
  [8,F1,"ตรวจ 2","ตรวจตราประทับสำเนารายงาน","ตราประทับยืนยันเอกสารไม่ได้ถูกแก้ไขในภายหลัง","mechanism"],
].map(([chapter,floor,name,title,line,questType])=>({chapter,...station(floor,hospitalPlans[floor].rooms.find(r=>r.name===name).id),title,line,kind:"task",questType,workSeconds:20,...(chapter===2&&questType==="computer"?{requiresPower:true}:{})}));
// Stable per-round fuse room choices, each from genuine accessible
// storage rooms appropriate to the original story. Static objects preserve
// identity across all host checks without regenerating a station on a tap.
const fuseLocations=[
  [F1,["ห้องยา","คลังยา"]],
  [B,["คลังช่าง","อุปกรณ์ 1","อุปกรณ์ 2","อุปกรณ์ 3","อุปกรณ์ 4"]],
].map(([floor,names],i)=>names.map(name=>{
  const r=hospitalPlans[floor].rooms.find(q=>q.name===name);
  return {...chapters[1][i],...station(floor,r.id),title:"เก็บฟิวส์"+(i===0?"ยา":"ช่าง")+" · "+name};
}));
const storyChapter=(h,c)=>c===1&&h.questMode&&h.fuseRooms?
  h.fuseRooms.map((id,i)=>fuseLocations[i].find(q=>q.id===id)??chapters[1][i]):(chapters[c]||[]);
// Larger initial teams corroborate each supplemental record/device with
// additional real checkpoints (quest-work verificationTier), not padding
// the escape clock. Scope/count stays fixed after disconnect or downing.
const questAdditionalByTier=[questAdditional,...[1,2].map(verificationTier=>
  questAdditional.map(t=>({...t,verificationTier,workSeconds:t.workSeconds+7*verificationTier})))];
export const hospitalVerificationTier=h=>h.initialHumans>=7?2:h.initialHumans>=6?1:0;
const extrasFor=h=>h.questMode?questAdditionalByTier[hospitalVerificationTier(h)]:additional;
export const caseChapter=(h,id)=>[...storyChapter(h,id),...extrasFor(h).slice(0,h.extra||0).filter(q=>q.chapter===id)];
export const caseTotal=h=>taskTotal+(h.extra||0);
// Quest rounds express individual evidence/physical prerequisites as a DAG.
// Chapter numbers remain stable labels for story log, but do not schedule work.
const callStage=5;
const caseId=(chapter,index)=>"hospital:chapter:"+chapter+":"+index;
const graphCache=new WeakMap();
const corePrereqs={
  "0:0":[], "0:1":[],
  "1:0":["0:1"],"1:1":["0:1"],
  "2:0":["1:0","1:1"],
  "3:0":["0:0"],"3:1":["0:0","2:0"],"3:2":["0:0"],"3:3":["3:0","3:2"],
  "4:0":["3:0","0:1"],"4:1":["2:0","4:0"],"4:2":["4:1"],
  "6:0":["5:0","5:1","5:2"],"6:1":["0:1"],"6:2":["6:1","3:1"],
  "7:0":["1:1"],"7:1":["7:0","1:1"],
  "8:0":["6:0","6:2","7:1","3:3"],"9:0":["8:0"],
};
function extraPrereqs(c,t){
  let required;
  switch(c){
    case 0:required=[];break; // independently inspect the intake papers
    case 1:required=t.floor===B?["0:1"]:[];break; // physical labels and primary records can be read during intake
    case 2:required=["0:1"];break; // independently inspect circuits & ventilation
    case 3:required=["0:0"];break;
    case 4:required=["3:0"];if(t.name.startsWith("ผ่าตัด"))required.push("4:1");break;
    case 5:required=["3:1"];break;
    case 6:required=["6:1"];break;
    case 7:required=["6:1"];break;
    case 8:required=["3:3","3:1"];if(t.questType==="radio")required.push("6:0");break;
    case 9:required=["6:0","6:2"];break;
    default:required=[];
  }
  // The ambulance recorder is a battery-powered exception; live camera,
  // hospital computers and network radios cannot disclose data unpowered.
  if(t.requiresPower||["computer","cctv","radio"].includes(t.questType))required.push("2:0");
  return required;
}
function graphFor(h){
  const signature=[h.extra||0,h.fuseRooms?.join(","),h.order?.join(","),hospitalVerificationTier(h)].join("|");
  const old=graphCache.get(h);
  if(old?.signature===signature)return old;
  const nodes=[];
  for(let c=0;c<chapters.length;c++)for(const [i,t] of caseChapter(h,c).entries()){
    const core=i<chapters[c].length;
    let prereqs;
    if(core&&c===callStage){
      const order=h.order||[0,1,2],position=order.indexOf(i);
      prereqs=["4:2","3:1","3:3"];
      if(position>0)prereqs.push("5:"+order[position-1]);
    }else prereqs=core?(corePrereqs[c+":"+i]||[]):extraPrereqs(c,t);
    nodes.push({id:caseId(c,i),task:t,chapter:c,index:i,requires:[...new Set(prereqs.map(k=>"hospital:chapter:"+k))]});
  }
  // Two objectives may use the same counter (for example a record and
  // its later copy). In that case order only that physical station, not
  // the chapter. Closing the case depends on all roster-fixed evidence.
  const final=nodes.find(n=>n.id===caseId(9,0)),send=nodes.find(n=>n.id===caseId(8,0));
  const previous=new Map();
  for(const n of nodes){
    const t=n.task,key=[t.floor,t.x,t.z].join("|");
    const prior=previous.get(key);
    if(prior&&prior!==final&&n!==final)n.requires.push(prior.id);
    previous.set(key,n);
    if(n.index>=chapters[n.chapter].length){
      final?.requires.push(n.id);
      // The transmitted report must be supported by the selected actual
      // records, case IDs, recordings and corroborating diagnosis, not
      // auxiliary ventilation/pressure inspection or an entire chapter.
      const evidence=n.chapter<9&&(["documents","computer","cctv","safe","radio","pickup"].includes(t.questType)||n.chapter===8&&t.questType==="mechanism");
      if(evidence)send?.requires.push(n.id);
    }
  }
  for(const n of nodes)n.requires=Object.freeze([...new Set(n.requires)]);
  const graph={signature,nodes:Object.freeze(nodes.map(Object.freeze)),byId:new Map(nodes.map(n=>[n.id,n])),byTask:new Map(nodes.map(n=>[n.task,n]))};
  graphCache.set(h,graph);return graph;
}
export const hospitalDependencyTasks=h=>h?.questMode?graphFor(h).nodes:[];
const doneIds=h=>new Set(h.log.map(([c,i])=>caseId(c,i)));
const panelCaseId=caseId(2,0);
const fuseIds=[caseId(1,0),caseId(1,1)];
function prereqsMet(node,done,start=false){
  if(start&&node.id===panelCaseId)return fuseIds.some(id=>done.has(id));
  return node.requires.every(id=>done.has(id));
}
function graphStatus(h,node,done=doneIds(h),start=true){
  if(done.has(node.id))return "done";
  return prereqsMet(node,done,start)?"open":"locked";
}
export function hospitalTaskLockReason(game,node,done=doneIds(game.hospital)){
  if(done.has(node.id))return "เสร็จแล้ว";
  if(node.id===panelCaseId){
    if(!fuseIds.some(id=>done.has(id)))return "ตรวจกล้องรถกู้ชีพและค้นฟิวส์ก่อน";
    if(game.installed>=2)return "เสร็จแล้ว";
    if(!Object.values(game.players||{}).some(p=>p.items?.some(i=>i.type==="fuse")))return "ต้องนำฟิวส์จริงมาติดตั้ง";
    return "";
  }
  const missing=node.requires.filter(id=>!done.has(id));
  if(missing.includes(panelCaseId)||node.requires.includes(panelCaseId)&&game.installed<2)return "คืนไฟลิฟต์ให้ครบ 2 ฟิวส์ก่อน";
  if(node.chapter===callStage&&node.index<3&&missing.some(id=>id.startsWith("hospital:chapter:5:")))return "ทำกริ่งตามคิว "+callOrder(game.hospital);
  if(missing.length)return "ต้องทำ "+missing.slice(0,2).map(id=>graphFor(game.hospital).byId.get(id)?.task.title||id).join(" และ ")+(missing.length>2?" และอีก "+(missing.length-2)+" งาน":"")+" ก่อน";
  return "";
}
// A route requires every unique roster task in a valid dependency order;
// a duplicate, missing task, fabricated tuple, or out-of-order bell fails.
export function hospitalCaseComplete(h){
  if(h.chapter!==chapters.length||h.log.length!==caseTotal(h))return false;
  if(h.questMode){
    const graph=graphFor(h),done=new Set();
    for(const row of h.log){
      if(!Array.isArray(row)||row.length!==2||!row.every(Number.isInteger))return false;
      const id=caseId(...row),node=graph.byId.get(id);
      if(!node||done.has(id)||!prereqsMet(node,done))return false;
      done.add(id);
    }
    return done.size===graph.nodes.length;
  }
  let offset=0;
  for(let c=0;c<chapters.length;c++){
    const n=caseChapter(h,c).length,entries=h.log.slice(offset,offset+n);
    if(entries.some(([chapter,index])=>chapter!==c||!Number.isInteger(index)||index<0||index>=n)||new Set(entries.map(([,index])=>index)).size!==n)return false;
    offset+=n;
  }
  return true;
}
export const callOrder=h=>h.order.map(i=>201+i).join(" → ");
const completedBells=h=>h.questMode?h.log.filter(([c,i])=>c===callStage&&i<3).length:h.done.length;
export function initHospital(game,random=Math.random){
  const order=[0,1,2];
  for(let i=2;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  game.map="hospital";
  game.hospital={chapter:0,done:[],log:[],order,used:[],closed:{},lights:{},cars:[F1,F1,B,F2],liftClock:0,liftTrips:{},routeProgress:{},routeReadyAt:{},alarms:{}};
  game.hospital.questMode=game.questEnabled===true;
  if(game.hospital.questMode){
    game.hospital.fuseRooms=fuseLocations.map(group=>group[Math.min(group.length-1,Math.floor(random()*group.length))].id);
    game.hospital.routeSearchRooms=routeSearchAlternatives.map(group=>group[Math.min(group.length-1,Math.floor(random()*group.length))].prep[0].id);
  }
  const initialHumans=Object.keys(game.players).length;
  game.hospital.initialHumans=initialHumans;
  game.hospital.parallelLimit=Math.max(2,initialHumans);
  game.hospital.extra=game.hospital.questMode?Math.min(42,Math.max(0,6*(initialHumans-1))):Math.min(4,Math.floor(initialHumans/2));
  game.stage="hospital";
  game.seconds=hospitalScenario.seconds;
  game.fuses=[{taken:false},{taken:false}];
  for(const [i,p] of Object.values(game.players).entries()){
    Object.assign(p,{x:[0,-1.2,1.2,-2.4][i%4]+Math.floor(i/4)*.6,z:.4+Math.floor(i/4),floor:F1,yaw:Math.PI});
  }
  for(const [i,g] of [game.ghost,game.partner].entries()){
    if(g)Object.assign(g,{x:i?12:-12,z:0,floor:i?F2:B});
  }
  // The current live rules issue exactly one initial flashlight per player.
  // Keep the same finite ward stock; no replacement torches are spawned.
  for(const floor of levels)game.drops.push({x:11,z:-1.65,floor,item:{type:"ward",id:game.nextItemId++}});
  if(game.hospital.questMode)for(const [floor,name] of [
    [B,"อุปกรณ์ 4"],[F1,"เก็บของ 5"],[F2,"พักฟื้น 2"],[ROOF,"ระบบปรับอากาศ 2"],
  ]){
    const r=hospitalPlans[floor].rooms.find(q=>q.name===name),point=r?.spawn;
    if(!point||!hospitalClear(point.x,point.z,floor,game))continue;
    game.drops.push({...point,floor,item:{id:game.nextItemId++,type:"ward"}});
  }
}
export const inCallStage=h=>h.questMode?hospitalDependencyTasks(h).some(n=>n.chapter===callStage&&n.index<3&&graphStatus(h,n)==="open"):h.chapter===callStage;
export function availableCaseTasks(h){
  if(h.questMode){
    const done=doneIds(h);
    return graphFor(h).nodes.filter(n=>graphStatus(h,n,done)==="open").map(n=>n.task);
  }
  const pending=caseChapter(h,h.chapter).filter((_,i)=>!h.done.includes(i));
  if(inCallStage(h)){
    const next=chapters[h.chapter][h.order[completedBells(h)]];
    return next?[next]:[];
  }
  return pending;
}
export function currentTasks(game,p){
  const h=game.hospital;
  if(h.questMode){
    const ready=availableCaseTasks(h),carrier=p?.items?.some(item=>item.type==="fuse"),anyCarrier=Object.values(game.players).some(a=>!a.eliminated&&a.items?.some(item=>item.type==="fuse"));
    const drops=game.drops.filter(d=>d.item.type==="fuse").map(d=>({...d,title:"เก็บฟิวส์ที่ตก",name:"จุดสีฟ้า",kind:"pickup"}));
    const panelReady=ready.includes(chapters[2][0])&&game.installed<2;
    const others=ready.filter(t=>{
      const node=graphFor(h).byTask.get(t);
      if(t.kind==="panel")return false;
      if(t.kind==="fuse"&&(carrier||game.fuses[node.index]?.taken))return false;
      return !node.requires.includes(panelCaseId)||game.installed>=2;
    });
    // All genuine ready work is visible. Only active sessions are capped
    // (one per actor, one per task; fixed initial roster), not discovery.
    return [...(panelReady&&(carrier||!p&&anyCarrier)?[chapters[2][0]]:[]),...(!carrier?drops:[]),...others];
  }
  if(inCallStage(h))return availableCaseTasks(h);
  if(h.chapter===1||h.chapter===2){
    const tasks=chapters[1].filter((_,i)=>!game.fuses[i].taken);
    for(const d of game.drops)if(d.item.type==="fuse")tasks.push({...d,title:"เก็บฟิวส์ที่ตก",name:"จุดสีฟ้า",kind:"pickup"});
    if(p?.items?.some(item=>item.type==="fuse")||!tasks.length)tasks.unshift(chapters[2][0]);
    return tasks;
  }
  return availableCaseTasks(h);
}
export function hospitalMission(game,p){
  const h=game.hospital,tasks=currentTasks(game,p);
  let choices=tasks;
  if(h.questMode&&p&&tasks.length){
    const own=Object.entries(game.players||{}).find(([,actor])=>actor===p)?.[0];
    const records=new Map(hospitalQuestOverview(game).map(q=>[q.id,q]));
    const mine=tasks.find(t=>records.get(hospitalTaskId(game,t))?.owner!=null&&String(records.get(hospitalTaskId(game,t)).owner)===String(own));
    const free=tasks.filter(t=>records.get(hospitalTaskId(game,t))?.owner==null);
    if(mine)choices=[mine];else if(free.length)choices=free;
  }
  const next=choices.find(t=>t.floor===p?.floor)??choices[0];
  if(!next){
    if(!hospitalCaseComplete(h))return {title:"ตรวจบันทึกภารกิจ",hint:"ทางหนีทั้ง 4 ยังล็อก"};
    const exits=escapeTasks(h);
    const t=exits.filter(q=>(h.routeProgress?.[q.route]||0)>0).sort((a,b)=>(h.routeProgress[b.route]||0)-(h.routeProgress[a.route]||0))[0];
    if(!t)return {title:"เปิดทางหนีทั้ง 4 แล้ว",hint:"เลือกเส้นทางในสมุด M"};
    const ready=h.routeReadyAt?.[t.route],wait=ready==null?0:Math.max(0,Math.ceil(ready-h.liftClock));
    const gate=escapeClockWait(h);
    if(ready!=null&&!wait&&gate)return {title:"ทางหนีพร้อม · เหลือ "+gate+" วิ",hint:"เปิดได้เมื่อเวลาเล่นครบ 13:17",target:t};
    return {title:wait?"รอ "+hospitalEscapePlans(h)[t.route].name+" "+wait+" วิ":t.title,hint:hospitalTaskLocation(t),target:t};
  }
  const metres=p?.floor===next.floor?" · "+Math.ceil(Math.hypot(p.x-next.x,p.z-next.z))+" ม.":"";
  const hint=((h.questMode?next.questType==="bell":inCallStage(h))?levelCode(F2)+" · "+callOrder(h):hospitalTaskLocation(next)+metres)+" · ทางหนีล็อก "+h.log.length+"/"+caseTotal(h);
  return {title:next.title+(next.kind==="panel"?" "+game.installed+"/2":""),hint,target:next};
}
// All passengers of a car share a single host clock and trip. Unlike the
// round timer, this clock cannot jump when a player is caught. No relay or
// client chooses coordinates, arrival time, or a seat.
export const HOSPITAL_LIFT_CAPACITY=6;
const liftActors=game=>[game.ghost,game.partner,...Object.values(game.players)].filter(Boolean);
// Transit is normally private and unattackable across floors. Only actors
// sharing this physical cabin can see each other while in the ride.
export function sameLiftTrip(a,b){
  const x=a?.transit,y=b?.transit;
  return !!a&&!!b&&a!==b&&x?.kind==="lift"&&y?.kind==="lift"&&x.car===y.car&&Number.isFinite(x.started)&&x.started===y.started;
}
const liftElapsed=(h,trip)=>(h.liftClock||0)-trip.started;
function liftBoarding(h,trip,floor){
  return trip.origin===floor&&liftElapsed(h,trip)<=trip.departure-.9&&
    (trip.seats||[]).length<HOSPITAL_LIFT_CAPACITY;
}
export function liftCanBoard(game,floor,id,destination){
  if(game.installed<2)return false;
  const h=game.hospital,trip=h.liftTrips?.[id];
  return !trip||liftBoarding(h,trip,floor)&&(destination==null||destination===trip.destination);
}
export function liftDoorOpen(h,id,floor){
  const trip=h.liftTrips?.[id];
  if(!trip)return 0;
  const t=liftElapsed(h,trip);
  if(floor===trip.origin)return clamp(Math.min((t-trip.wait)/.35,(trip.departure-t)/.35));
  if(floor===trip.destination)return clamp(Math.min((t-trip.arrive)/.35,(trip.duration-t)/.35));
  return 0;
}
export function tickHospitalLifts(game,dt){
  const h=game.hospital;
  if(!h)return;
  h.liftClock=(h.liftClock||0)+dt;
  if(h.questMode)h.elapsedPlay=Number.isFinite(game.elapsedPlay)?game.elapsedPlay:h.liftClock;
  // A car still completes its course when every passenger disconnects.
  // Seats are occupancy only, not player identities.
  for(const [id,trip] of Object.entries(h.liftTrips||{})){
    trip.seats=liftActors(game).filter(p=>p.transit?.kind==="lift"&&p.transit.car===Number(id)).map(p=>p.transit.seat);
    const elapsed=liftElapsed(h,trip);
    if(elapsed>=trip.arrive)h.cars[id]=trip.destination;
    if(elapsed>=trip.duration-1e-8)delete h.liftTrips[id];
  }
}
export function hospitalTravel(game,p){
  if(!p||p.transit||p.hidden||p.hospitalHide||p.camera!=null||p.eliminated||p.downed)return null;
  const port=hospitalPlans[p.floor]?.ports.find(q=>distance(p,q)<1.46&&sight(p,q,game));
  if(!port)return null;
  if(port.kind==="vent"&&!p.job)return null;
  if(port.kind==="lift"&&game.installed<2)return {kind:"locked",text:"ลิฟต์ดับ · ติดตั้งฟิวส์ที่ B1 ("+game.installed+"/2)"};
  const verb=({lift:"ลิฟต์",stairs:"บันได",ramp:"ทางลาด",vent:"มุดท่อ"})[port.kind];
  if(port.kind==="lift"&&!liftCanBoard(game,p.floor,port.id))
    return {kind:"locked",text:"ลิฟต์เต็มหรือกำลังเดินทาง · ใช้ตัวข้าง ๆ"};
  if(port.kind==="ramp"&&game.installed<2)return {kind:"locked",text:"ประตูเหล็กล็อกอยู่ · คืนไฟก่อน"};
  const trip=port.kind==="lift"?game.hospital.liftTrips?.[port.id]:null;
  return {kind:port.kind,verb,port,...(trip?{destination:trip.destination}:{}),
    text:port.kind==="lift"?"ลิฟต์"+port.name+" · "+(trip?"ขึ้นร่วมไป "+levelCode(trip.destination):levelCode(game.hospital.cars[port.id])+" · เลือกชั้น"):verb+" → "+port.name};
}
// Recompute the origin from the host's actor. No packet may supply coordinates.
export function startTravel(game,p,request){
  const a=hospitalTravel(game,p);
  if(!a?.port)return false;
  const q=a.port,kind=q.kind;
  let end=q.end,duration=kind==="vent"?2.65:kind==="ramp"?5.8:4.4;
  const ride={kind,origin:{x:p.x,z:p.z,floor:p.floor},dir:q.dir};
  if(kind==="lift"){
    const floor=levels.find(n=>request==="lift:"+n);
    if(!floor||floor===p.floor||!liftCanBoard(game,p.floor,q.id,floor))return false;
    const h=game.hospital;
    const trips=h.liftTrips??={};
    let trip=trips[q.id];
    const occupied=new Set(liftActors(game).filter(a=>a.transit?.kind==="lift"&&a.transit.car===q.id).map(a=>a.transit.seat));
    const seat=Array.from({length:HOSPITAL_LIFT_CAPACITY},(_,i)=>i).find(i=>!occupied.has(i));
    if(seat==null)return false;
    if(!trip){
      const wait=.55+.65*Math.abs(h.cars[q.id]-p.floor),departure=wait+3;
      const arrive=departure+1.1+.7*Math.abs(floor-p.floor);
      trip={origin:p.floor,destination:floor,started:h.liftClock||0,wait,departure,arrive,duration:arrive+1.6,seats:[]};
    }
    const column=[0,-.8,.8][seat%3],row=Math.floor(seat/3);
    end={x:q.x+column,z:q.z-.2-row*.65,floor};
    if(!hospitalClear(end.x,end.z,floor,game))return false;
    trips[q.id]=trip;
    trip.seats=[...occupied,seat];
    const elapsed=liftElapsed(h,trip);
    Object.assign(ride,{car:q.id,cabX:q.x,seat,seatZ:25.32+row*.83,started:trip.started,
      wait:trip.wait,departure:trip.departure,arrive:trip.arrive,
      enterStart:Math.max(trip.wait+.25,elapsed)});
    duration=trip.duration;
  }else if(request!==true)return false;
  if(kind==="stairs")ride.core=q.core;
  const yaw=kind==="lift"?0:kind==="ramp"?(end.floor===B?0:Math.PI):kind==="vent"?-q.dir*Math.PI/2:q.dir>0?0:Math.PI;
  const elapsed=kind==="lift"?(game.hospital.liftClock||0)-ride.started:0;
  p.transit={...ride,yaw,duration,remaining:duration-elapsed,end,name:kind==="lift"?levelName(end.floor):q.name,
    ...(kind==="lift"?{y:elevation(p.floor),open:0}:{})};
  p.motion=0;p.running=false;p.light=false;
  delete p.repair;
  return true;
}
const clamp=t=>Math.max(0,Math.min(1,t));
const mix=(a,b,t)=>a+(b-a)*clamp(t);
export function tickTravel(p,input,dt,game){
  const a=p.transit;
  if(!a)return false;
  if(input)input.use=input.skill=input.perk=input.attack=input.ward=input.drop=input.channel=false;
  if(a.kind==="lift"&&a.started!=null)a.remaining=a.duration-((game.hospital.liftClock||0)-a.started);
  else a.remaining-=dt;
  const elapsed=a.duration-a.remaining,t=elapsed/a.duration,from=a.origin,to=a.end;
  const y=elevation(from.floor),top=elevation(to.floor);
  if(a.kind==="stairs"){
    // Two flights in the same shaft, joined by a level half-landing.
    const {x,z,dir}=a.core,k=Math.sign(top-y);
    const u=clamp((t-.42)/.16),first=clamp((t-.1)/.32),last=clamp((t-.58)/.31);
    p.x=mix(from.x,x-1.35*k,t/.1)+2.7*k*u;
    p.z=mix(from.z,z,t/.1)+dir*(first-last)*5.36-.95*dir*clamp((t-.89)/.11);
    a.y=mix(y,top,(clamp(first*1.35)+clamp((last-.26)*1.35))/2);
    a.look=(dir>0?Math.PI:0)+dir*k*Math.PI*clamp((t-.37)/.26);
    a.pitch=k>0?-.21:-.76;
  }else if(a.kind==="lift"){
    const boarding=clamp(Math.min((elapsed-a.wait)/.35,(a.departure-elapsed)/.35));
    const exiting=clamp(Math.min((elapsed-a.arrive)/.35,a.remaining/.35));
    a.open=Math.max(boarding,exiting);
    const enter=clamp((elapsed-a.enterStart)/.65),leave=clamp((elapsed-a.arrive-.35)/.9);
    a.y=mix(y,top,(elapsed-a.departure)/(a.arrive-a.departure));
    p.x=mix(from.x,to.x,enter);p.z=mix(from.z,a.seatZ,enter)+(to.z-a.seatZ)*leave;
    a.look=Math.PI*(1-clamp((elapsed-a.enterStart-.2)/.5));
    a.pitch=.29;
  }else if(a.kind==="ramp"){
    p.x=mix(from.x,to.x,t);p.z=mix(from.z,to.z,t);
    // The approach and exit tiles are level. Feet follow the 28 m deck
    // even when the rider pressed use at the edge of the trigger.
    a.y=mix(elevation(B),elevation(F1),(p.z+14)/28);a.look=a.yaw;a.pitch=-.1;
  }
  if(a.remaining<=1e-8){
    Object.assign(p,to,{yaw:a.yaw+(p.job?0:Math.PI),pitch:0});
    delete p.transit;
  }
  return true;
}
// A forward step onto the first tread also starts the flight. E is an
// alternative for touch users and allows bots to use exactly the same path.
export function enterFlight(game,p){
  const q=hospitalPlans[p.floor].ports.find(q=>q.core&&Math.abs(p.x-q.x)<1&&
    (q.core.z-p.z)*q.dir<.54&&(q.core.z-p.z)*q.dir>0);
  if(q)startTravel(game,p,true);
}
// Four alternative routes unlock simultaneously after the whole case.
// Each requires distinct preparations followed by a defended evacuation window.
const escapeStation=(floor,name,title)=>({...station(floor,hospitalPlans[floor].rooms.find(r=>r.name===name).id),title});
export const ESCAPE_WAIT_SECONDS=15;
export const escapePlans=[
  ["ประตูหน้า",[
    escapeStation(B,"อุปกรณ์ 2","ค้นบัตรผ่านสำรองในคลัง"),
    escapeStation(F1,"ลงทะเบียน","ปลดล็อกระบบควบคุมประตูรั้ว"),
  ],F1,0,56,"ประตูรั้วหน้า"],
  ["ฉุกเฉิน",[
    escapeStation(F2,"เวชภัณฑ์","ค้นมือจับปลดล็อกฉุกเฉิน"),
    escapeStation(F1,"กู้ชีพ 1","ต่อมือจับปลดสลักฉุกเฉิน"),
  ],F1,-67,-10,"ทางออกฉุกเฉิน"],
  ["ลานจอดรถ",[
    escapeStation(F1,"เก็บของ 1","หาอุปกรณ์สตาร์ตเครื่องไฟ"),
    escapeStation(B,"เครื่องกำเนิดไฟ","เดินเครื่องเปิดประตูเหล็ก"),
  ],B,0,37,"ประตูเหล็ก B1"],
  ["เฮลิคอปเตอร์",[
    escapeStation(ROOF,"อุปกรณ์ 1","ค้นพลุส่งสัญญาณ"),
    escapeStation(ROOF,"อุปกรณ์ 2","เตรียมไฟนำร่อนลาน ฮ."),
  ],ROOF,pad.x,pad.z,"ลาน ฮ."],
].map(([name,stations,floor,x,z,where],i)=>{
  const prep=stations.map((point,phase)=>({...point,kind:"unlock",route:i,phase}));
  return {name,key:prep[0],prep,wait:i===3?12:ESCAPE_WAIT_SECONDS,exit:{floor,x,z,name:where,title:"หนีทาง"+name,kind:"leaveSite",route:i}};
});
// Extended route work uses existing actual room stations, not fabricated
// coordinates. Old fixture scenarios deliberately use the legacy 2-step
// authored plans; ordinary quest-enabled rounds use these four preparations.
// Real west-wing wheeled trolley already simulated by the hospital
// collision and renderer. Use a fixed walkable approach between its two
// legal poses so retries and early ordinary pushes cannot relocate a quest.
const emergencyObstruction=hospitalPlans[F1].devices.find(q=>q.kind==="push"&&q.x<0);
const emergencyApproach=hospitalPlans[F1].spots.find(q=>q.id===emergencyObstruction.id);
const emergencyMoveStation={...emergencyApproach,x:emergencyApproach.x+emergencyObstruction.dir*1.125,z:.66,
  name:"ทางเดินปีกฉุกเฉิน",deviceId:emergencyObstruction.id,title:"เข็นรถเข็นให้พ้นทางและล็อกล้อ",questType:"move",workSeconds:27};
const extendedStations=[
  [
    [B,"อุปกรณ์ 2","ค้นบัตรผ่านสำรองในคลัง","safe",22],
    [B,"ป้อมยาม","ตรวจรหัสการเปิดรั้วในสมุดยาม","documents",24],
    [F1,"ลงทะเบียน","ปลดล็อกระบบควบคุมประตูรั้ว","computer",28],
    [F1,"เก็บของ 2","ต่อสายมอเตอร์ระบบประตูรั้ว","wires",28],
  ],[
    [F2,"เวชภัณฑ์","ค้นมือจับปลดล็อกฉุกเฉิน","pickup",20],
    [F2,"เตรียมผ่าตัด 1","ตรวจแผนทางหนีฉุกเฉิน","documents",22],
    [F1,"กู้ชีพ 1","ต่อมือจับปลดสลักฉุกเฉิน","mechanism",28],
    [F1,null,"เข็นรถเข็นให้พ้นทางและล็อกล้อ","move",27],
  ],[
    [F1,"เก็บของ 1","หาอุปกรณ์สตาร์ตเครื่องไฟ","pickup",20],
    [B,"คลังช่าง","ต่อสายแบตเตอรี่เครื่องสตาร์ต","wires",28],
    [B,"เครื่องกำเนิดไฟ","เดินเครื่องเปิดประตูเหล็ก","generator",32],
    [B,"ปั๊มน้ำ","ปรับวาล์วแรงดันกลไกประตู","valve",26],
  ],[
    [ROOF,"อุปกรณ์ 1","ค้นพลุส่งสัญญาณ","safe",22],
    [ROOF,"อุปกรณ์ 2","เตรียมไฟนำร่อนลาน ฮ.","wires",28],
    [ROOF,"สถานีวิทยุ","แจ้งพิกัดลานจอดต่อหน่วยกู้ภัย","radio",30],
    [ROOF,"ระบบปรับอากาศ 2","ตรวจสภาพลมสำหรับการลงจอด","computer",24],
  ],
];
export const questEscapePlans=escapePlans.map((plan,route)=>{
  const prep=extendedStations[route].map(([floor,name,title,questType,workSeconds],phase)=>({...name?escapeStation(floor,name,title):emergencyMoveStation,kind:"unlock",route,phase,questType,workSeconds}));
  return {...plan,prep,key:prep[0],exit:{...plan.exit,questType:route===3?"flare":"mechanism",workSeconds:route===3?24:22}};
});
// Each escape's first tool/card search is chosen once at round start.
 // Alternatives use real accessible storage/service stations and never
 // overlap another preparation in that same route. Precompute immutable
 // variants to avoid station identity changing between host action checks.
const routeSearchNames=[
  ["อุปกรณ์ 2","อุปกรณ์ 1","อุปกรณ์ 3","อุปกรณ์ 4"],
  ["เวชภัณฑ์","ฆ่าเชื้อ","คลังผ้า"],
  ["เก็บของ 1","เก็บของ 3","เก็บของ 4","เก็บของ 5"],
  ["อุปกรณ์ 1","เครื่องลิฟต์","ระบบปรับอากาศ 1"],
];
const routeSearchAlternatives=questEscapePlans.map((plan,route)=>routeSearchNames[route].map(name=>{
  const q=plan.prep[0],first={...q,...escapeStation(q.floor,name,q.title+" · "+name)};
  return {...plan,key:first,prep:[first,...plan.prep.slice(1)]};
}));
function emergencyRouteSecured(h,id){
  return h.questMode&&id===emergencyObstruction.id&&(h.routeProgress?.[1]||0)>=questEscapePlans[1].prep.length;
}
function obstructionCanSecure(game){
  const h=game.hospital;
  // Already physically moved by ordinary gameplay? Still require actual
  // post-case minigame to secure the wheels, never toggle it back.
  if(h.closed[emergencyObstruction.id])return true;
  const target=devicePose(emergencyObstruction,{closed:{[emergencyObstruction.id]:true}});
  return ![game.ghost,game.partner,...Object.values(game.players)].some(v=>leafOccupies(v,target));
}
function secureObstruction(game,p){
  const h=game.hospital;
  h.closed[emergencyObstruction.id]=true;
  const target=devicePose(emergencyObstruction,h);
  h.event=(h.event||0)+1;h.last={kind:"push",x:target.x,z:target.z,floor:target.floor};
  animate(p,"push");
}
export const hospitalEscapePlans=h=>h.questMode?
  (Array.isArray(h.routeSearchRooms)?routeSearchAlternatives.map((group,i)=>group.find(plan=>plan.prep[0].id===h.routeSearchRooms[i])??questEscapePlans[i]):questEscapePlans):escapePlans;
export const MINIMUM_ESCAPE_SECONDS=797;
export function escapeClockWait(h){
  return h.questMode?Math.max(0,Math.ceil(MINIMUM_ESCAPE_SECONDS-(h.elapsedPlay||0))):0;
}
export function escapeTasks(h){
  return hospitalCaseComplete(h)?hospitalEscapePlans(h).map((plan,i)=>plan.prep[h.routeProgress?.[i]||0]||plan.exit):[];
}
const ownsFuse=p=>p.items.some(i=>i.type==="fuse");
function hospitalTaskLocation(q){
  const name=hospitalStationLabel(q);
  return name===q.name?levelCode(q.floor)+" · "+name:name;
}
function questSpec(point,id,type=point.questType,seconds=point.workSeconds){
  return {id,type,title:point.title,seconds,baseSeconds:point.workSeconds,...(point.verificationTier?{verificationTier:point.verificationTier}:{}),floor:point.floor,x:point.x,z:point.z,reach:type==="bell"?.65:1.65,hint:point.floor===ROOF?hospitalTaskLocation(point):type==="cctv"&&point.name!=="CCTV"?"เครื่องบันทึกสำรองออฟไลน์ · "+point.name:point.name,...(type==="cctv"&&point.name==="CCTV"?{cameraIndices:[0,1,2,3,4,5,6,7]}:{}),...(type==="radio"&&point.title==="ปรับเสารับสัญญาณ"?{frequency:33.3}:{})};
}
export function hospitalTaskId(game,task){
  if(!task)return null;
  if(task.kind==="panel")return "hospital:panel:"+Math.min(1,game.installed);
  if(task.kind==="unlock")return "hospital:route:"+task.route+":"+task.phase;
  if(task.kind==="leaveSite")return "hospital:route:"+task.route+":open";
  if(task.kind==="pickup")return null; // dropped inventory has its own ID
  const h=game.hospital;
  if(h.questMode)return graphFor(h).byTask.get(task)?.id||null;
  const index=caseChapter(h,h.chapter).indexOf(task);
  return index<0?null:caseId(h.chapter,index);
}
export const hospitalAvailableTasks=(game,p)=>hospitalCaseComplete(game.hospital)?escapeTasks(game.hospital):currentTasks(game,p);
// Public authored graph; private choices/answer/nonce are never included.
// The panel is one narrative step with two separate installation checkpoints.
export function hospitalQuestSpecs(game){
  const h=game.hospital;if(!h?.questMode)return [];
  const out=[];
  const done=doneIds(h),open=new Set(currentTasks(game));
  for(const node of graphFor(h).nodes){
    const {task:t,chapter:c}=node;
    const id=t.kind==="panel"?"hospital:panel:"+Math.min(1,game.installed):node.id;
    const status=done.has(node.id)?"done":open.has(t)?"open":"locked";
    const title=t.kind==="panel"?t.title+" "+Math.min(2,game.installed)+"/2":t.title;
    out.push({...questSpec({...t,title},id),name:t.name,chapter:c,status,
      lockReason:status==="locked"?hospitalTaskLockReason(game,node,done):"",requires:node.requires});
  }
  const unlocked=hospitalCaseComplete(h);
  for(const [route,plan] of hospitalEscapePlans(h).entries()){
    const progress=h.routeProgress?.[route]||0;
    for(const t of [...plan.prep,plan.exit]){
      const id=t.kind==="unlock"?"hospital:route:"+route+":"+t.phase:"hospital:route:"+route+":open";
      const done=t.kind==="unlock"?progress>t.phase:h.routeReadyAt?.[route]!=null;
      const available=t.kind==="unlock"?progress===t.phase:progress===plan.prep.length;
      out.push({...questSpec(t,id),name:t.name,route,status:!unlocked?"locked":done?"done":available?"open":"locked",lockReason:!unlocked?"ทำคดีหลักและหลักฐานทั้งหมดให้ครบก่อน":!done&&!available?"ทำขั้นเตรียมทางหนีก่อน":""});
    }
  }
  return out;
}
export function hospitalQuestOverview(game){
  if(!game?.hospital?.questMode)return [];
  const projected=Array.isArray(game.questOverview),specs=hospitalQuestSpecs(game),records=new Map((projected?game.questOverview:questOverview(game,specs)).map(q=>[q.id,q]));
  return specs.map(s=>{
    const q=records.get(s.id);
    return {id:s.id,type:s.type,title:s.title,x:s.x,z:s.z,floor:s.floor,owner:null,stage:0,steps:0,progress:0,status:s.status,...q,name:s.name,chapter:s.chapter,route:s.route,lockReason:s.lockReason,
      ...(!projected&&s.status==="done"?{status:"done",progress:1,owner:null}:!projected&&s.status==="locked"?{status:"locked",owner:null}:{} )};
  });
}
function performQuest(game,p,point,id,request,type,seconds){
  if(game.questEnabled!==true)return request===true;
  return questAttempt(game,p,questSpec(point,id,type,seconds),request);
}
// A closed door occludes an aim ray to its centre. Test the near face,
// not the opposite side of a wall; require a real, adjacent actor.
function doorFace(p,d){
  const alongX=d.w>d.d,side=Math.sign(alongX?p.z-d.z:p.x-d.x)||1;
  return {...d,x:d.x+(alongX?0:side*(d.w/2+.06)),z:d.z+(alongX?side*(d.d/2+.06):0)};
}
const insideLeaf=(p,d)=>p?.floor===d.floor&&Math.abs(p.x-d.x)<d.w/2+.23&&Math.abs(p.z-d.z)<d.d/2+.23;
const leafOccupies=(p,d)=>!!p&&!p.eliminated&&(
  !p.hidden&&!p.transit&&insideLeaf(p,d)||
  p.hospitalHide&&[p.hospitalHide.exit,p.hospitalHide.entered].some(q=>insideLeaf(q,d)));
export function hospitalDoorAction(game,p,requested=null){
  if(!game.hospital||!p||p.transit||p.hidden||p.hospitalHide||p.eliminated||p.downed)return null;
  const h=game.hospital,plan=hospitalPlans[p.floor];
  if(!plan)return null;
  const door=plan.doors.filter(d=>(requested==null||d.id===requested)&&distance(p,d)<1.36&&sight(p,doorFace(p,d),game))
    .sort((a,b)=>distance(p,a)-distance(p,b))[0];
  if(!door)return null;
  if(door.id==="front"&&game.installed<2&&!h.routes?.includes(0))return null;
  const closed=!!h.closed[door.id];
  const forward=p.job?-1:1;
  const dx=door.x-p.x,dz=door.z-p.z,range=Math.hypot(dx,dz);
  // Open a closed leaf while walking up to it, but do not let an open
  // door's prompt mask a switch or task behind the player.
  if(door.id!=="front"&&!closed&&requested==null&&range>.15&&(forward*(Math.sin(p.yaw)*dx+Math.cos(p.yaw)*dz))<range*.55)return null;
  if(!closed&&[game.ghost,game.partner,...Object.values(game.players)].some(q=>leafOccupies(q,door)))
    return {kind:"locked",text:"มีคนขวางประตู"};
  return{kind:"door",text:(closed?"เปิด":"ปิด")+(door.id==="front"?"ประตูอัตโนมัติ":"ประตู "+door.roomCode),verb:closed?"เปิด":"ปิด",
    point:{...door,kind:"door",door:door.id}};
}
export function toggleHospitalDoor(game,p,id){
  const action=hospitalDoorAction(game,p,id);
  if(action?.kind!=="door")return false;
  const h=game.hospital,q=action.point;
  h.closed[id]=!h.closed[id];
  h.event=(h.event||0)+1;h.last={kind:"door",x:q.x,z:q.z,floor:q.floor};
  return true;
}
export function hospitalUtility(game,p,ghost=false){
  const h=game.hospital;
  const plan=hospitalPlans[p.floor];
  const door=hospitalDoorAction(game,p);
  // Opening a blocked path is more important than nearby furnishings.
  if(door?.kind==="door"&&h.closed[door.point.door])return door;
  const point=plan.spots.map(q=>q.kind==="push"?{...q,x:devicePose(plan.devices.find(d=>d.id===q.id),h).x}:q).filter(q=>q.kind!=="door"&&(!ghost||q.kind==="switch")&&!h.used.includes(q.id)&&!(q.kind==="supply"&&q.id%2===0)&&distance(p,q)<1.36&&
    (q.kind==="curtain"||sight(p,q,game))).sort((a,b)=>distance(a,p)-distance(b,p))[0];
  if(!point||door?.kind==="door"&&distance(p,door.point)<=distance(p,point))return door;
  const {kind,id}=point;
  if(kind==="push"&&emergencyRouteSecured(h,id))return {kind:"locked",text:"ล็อกล้อรถเข็นเพื่อเปิดทางฉุกเฉินแล้ว"};
  if(kind==="hide"&&Object.values(game.players).some(a=>!a.eliminated&&(a.hidden===id||a.hospitalHide?.id===id)))return {kind:"locked",text:"ที่ซ่อนนี้มีคนอยู่แล้ว"};
  if(kind==="hide"&&[game.ghost,game.partner].some(g=>g?.active&&!g.delay&&!g.stun&&!g.frozen&&distance(p,g)<2.5&&sight(p,g,game)))
    return {kind:"locked",text:"ผีมองอยู่ สลัดให้หลุดก่อน"};
  if(kind==="camera"&&game.installed<2)return {kind:"locked",text:"กล้องดับ · คืนไฟลิฟต์ก่อน"};
  if(kind==="heal"&&p.lives>=2)return {kind:"locked",text:"พลังชีวิตเต็มแล้ว"};
  if(kind==="supply"&&full(p))return {kind:"locked",text:"ของเต็ม"};
  const text={glass:"ทุบกระจก",push:"ผลักรถเข็น",curtain:h.closed[id]?"ปิดม่าน":"เปิดม่าน",hide:"ซ่อน"+point.name,camera:"ดูกล้องสด · 15 วิ",switch:(h.lights[point.roomCode]?"ปิดไฟ ":"เปิดไฟ ")+point.roomCode,
    heal:"ใช้ชุดปฐมพยาบาล",supply:"เก็บ"+(id%2?"ยันต์":"ไฟฉาย"),door:h.closed.front?"เปิดประตูอัตโนมัติ":"ปิดประตูอัตโนมัติ"}[kind];
  return {kind,text,point,verb:kind==="switch"?(h.lights[point.roomCode]?"ปิด":"เปิด"):"ใช้"};
}
// Leave through the same authored approach. The actor becomes targetable
// in the clear tile at exit START and stays there until the visual crawl
// finishes. No immunity, collision bypass, duplicated item or stale input.
export function leaveHospitalHide(game,p,immediate=false){
  const hide=p.hospitalHide;
  if(!hide)return false;
  const exit=[hide.exit,hide.entered].find(q=>q&&hospitalClear(q.x,q.z,q.floor,game));
  if(!exit)return false;
  if(hide.phase==="enter"){
    // Hit/disconnect before concealment: the current body position is
    // already a valid approach, so do not grant a free teleport.
    if(!hospitalClear(p.x,p.z,p.floor,game))Object.assign(p,exit);
  }else Object.assign(p,exit,{yaw:hide.yaw,pitch:0});
  Object.assign(p,{hidden:0,hideTime:0,running:false,light:false});
  if(immediate||hide.phase==="enter"||hide.phase==="exit"){
    delete p.hospitalHide;
  }else{
    const duration=hideDuration(hide.kind,"exit");
    Object.assign(hide,{phase:"exit",duration,remaining:duration,exit:{...exit}});
    animate(p,"leave");
  }
  return true;
}
export function tickHospitalHide(game,p,input,dt){
  const hide=p.hospitalHide;
  if(!hide)return false;
  if(p.eliminated||p.downed){leaveHospitalHide(game,p,true);return false;}
  const use=input?.use===true;
  if(input)input.use=input.ward=input.skill=input.drop=input.channel=input.attack=input.perk=false;
  p.running=false;p.light=false;p.motion=0;delete p.repair;
  if(hide.phase==="hidden"){
    p.hideTime+=dt;
    if(use||p.hideTime+1e-9>=p.quiet+6){
      const timed=!use;
      if(leaveHospitalHide(game,p)&&timed)p.ejections=(p.ejections||0)+1;
    }
    return true;
  }
  hide.remaining=Math.max(0,hide.remaining-dt);
  if(hide.phase==="enter"){
    // First move only along the verified free segment to the authored
    // approach. Keep the actual hitbox in the aisle, visible to hunters,
    // until the entire crawl/closet motion is finished.
    const t=Math.min(1,(1-hide.remaining/hide.duration)/.28),v=t*t*(3-2*t);
    const q={x:hide.entered.x+(hide.exit.x-hide.entered.x)*v,z:hide.entered.z+(hide.exit.z-hide.entered.z)*v,floor:p.floor};
    if(!hospitalClear(q.x,q.z,q.floor,game)||!hospitalPassable(p,q,closedDoors(game,p.floor))){
      leaveHospitalHide(game,p,true);return true;
    }
    Object.assign(p,q,{yaw:hide.yaw,pitch:0});
    if(hide.remaining<=1e-9){
      // Concealment is a single authorized host event at the actual prop.
      Object.assign(p,{x:hide.x,z:hide.z,hidden:hide.id,hideTime:0});
      hide.phase="hidden";hide.remaining=0;
    }
  }else if(hide.phase==="exit"&&hide.remaining<=1e-9)delete p.hospitalHide;
  return true;
}
export function utility(game,p,q){
  if(p.hospitalHide)return false;
  const h=game.hospital;
  switch(q.kind){
    case "hide":
      if(!q.shelter||p.hospitalHide||p.downed||p.eliminated||p.transit||Object.values(game.players).some(a=>!a.eliminated&&(a.hidden===q.id||a.hospitalHide?.id===q.id)))return false;
      if(!hospitalClear(q.shelter.exit.x,q.shelter.exit.z,q.floor,game)||!hospitalPassable(p,q.shelter.exit,closedDoors(game,p.floor)))return false;
      // Host owns the actual approach and shelter anchor. During the
      // animation the survivor remains attackable at a valid free tile.
      const duration=hideDuration(q.shelter.kind,"enter");
      p.hospitalHide={...q.shelter,id:q.id,phase:"enter",duration,remaining:duration,enterYaw:p.yaw,
        entered:{x:p.x,z:p.z,floor:p.floor}};
      Object.assign(p,{hidden:0,hideTime:0,quiet:14,running:false,light:false});
      delete p.guardDash;delete p.repair;
      animate(p,"hide");
      break;
    case "push":case "curtain":{
      if(q.kind==="push"&&emergencyRouteSecured(h,q.id))return false;
      const device=hospitalPlans[q.floor].devices.find(d=>d.id===q.id);
      const next=devicePose(device,{closed:{[q.id]:!h.closed[q.id]}});
      if([game.ghost,game.partner,...Object.values(game.players)].some(v=>leafOccupies(v,next)))return false;
      h.closed[q.id]=!h.closed[q.id];break;
    }
    case "glass":h.used.push(q.id);break;
    case "door":return toggleHospitalDoor(game,p,q.door);
    case "camera":p.camera=0;p.monitorTime=15;break;
    case "switch":
      if(!hospitalPlans[q.floor]?.rooms.some(r=>r.code===q.roomCode))return false;
      h.lights[q.roomCode]=!h.lights[q.roomCode];break;
    case "heal":p.lives=Math.min(2,p.lives+1);h.used.push(q.id);break;
    case "supply":if(q.id%2===0||!addItem(game,"ward",p))return false;h.used.push(q.id);break;
  }
  h.event=(h.event||0)+1;
  h.last={kind:q.kind,x:q.x,z:q.z,floor:q.floor};
  return true;
}
export function hospitalAction(game,p){
  const travel=hospitalTravel(game,p);
  if(travel?.kind==="vent"&&p.floor===F2){
    // The duct and bed foot share an approach in four bays. At the foot
    // itself prefer the nearer, host-approved hide. Retain all visibility,
    // occupancy and hunter restrictions, and the full duct trigger.
    const shelter=hospitalUtility(game,p);
    if(shelter?.kind==="hide"&&distance(p,shelter.point)<Math.min(.3,distance(p,travel.port)))return shelter;
  }
  if(travel)return travel;
  const h=game.hospital;
  const door=hospitalDoorAction(game,p);
  if(door?.kind==="door"&&h.closed[door.point.door])return door;
  const near=q=>distance(p,q)<(q.questType==="bell"?.65:1.65)&&sight(p,q,game);
  if(near(panel)&&game.installed<2&&p.job){
    if(h.questMode){
      const done=doneIds(h);
      if(!fuseIds.some(id=>done.has(id)))return {kind:"locked",text:"ตรวจกล้องรถกู้ชีพและค้นฟิวส์ก่อน"};
      const item=p.items.find(i=>i.type==="fuse");
      return item?{kind:"panel",chapter:2,index:undefined,taskId:"hospital:panel:"+game.installed,items:[item],text:"ติดตั้งฟิวส์ "+(game.installed+1)+"/2"}:{kind:"locked",text:"ต้องใช้ฟิวส์ · "+game.installed+"/2"};
    }
    if(h.chapter!==1&&h.chapter!==2)return {kind:"locked",text:"ตรวจเบาะแสก่อนเก็บฟิวส์"};
    const item=p.items.find(i=>i.type==="fuse");
    return item?{kind:"panel",chapter:h.chapter,items:[item],text:"ติดตั้งฟิวส์ "+(game.installed+1)+"/2"}:{kind:"locked",text:"ต้องใช้ฟิวส์ · "+game.installed+"/2"};
  }
  // Main case takes precedence over a locked route marker at the same station.
  if(h.questMode&&p.job){
    const done=doneIds(h),nodes=graphFor(h).nodes.filter(n=>n.id!==panelCaseId&&!done.has(n.id)&&near(n.task));
    const active=questView(game,p)?.id;
    const ready=nodes.find(n=>n.id===active&&!hospitalTaskLockReason(game,n,done))||
      nodes.find(n=>!hospitalTaskLockReason(game,n,done));
    if(ready){
      const t=ready.task;
      if(t.kind==="fuse"&&ownsFuse(p))return {kind:"locked",text:"ถือฟิวส์ทีละตัว · นำไปติดตั้งก่อน"};
      if(t.kind==="fuse"&&full(p))return {kind:"locked",text:"ของเต็ม · ทิ้งของก่อนเก็บฟิวส์"};
      return {kind:t.kind,chapter:ready.chapter,index:ready.index,taskId:ready.id,text:t.title,verb:t.kind==="fuse"?"หยิบ":"ตรวจ"};
    }
    if(nodes.length){
      const utility=hospitalUtility(game,p);
      if(utility?.point&&utility.kind!=="locked"&&distance(p,utility.point)+.08<distance(p,nodes[0].task))return utility;
      return {kind:"locked",text:hospitalTaskLockReason(game,nodes[0],done)||"ทำภารกิจที่เปิดอยู่ก่อน"};
    }
  }else if(!h.questMode){
    const tasks=caseChapter(h,h.chapter);
    const index=tasks.findIndex((q,i)=>near(q)&&(!h.done.includes(i)||inCallStage(h)&&i<3));
    if(index>=0){
      const task=tasks[index];
      if(task.kind==="fuse"&&full(p))return {kind:"locked",text:"ของเต็ม · ทิ้งของก่อนเก็บฟิวส์"};
      return {kind:task.kind,chapter:h.chapter,text:task.title,index,verb:task.kind==="fuse"?"หยิบ":"ตรวจ"};
    }
  }
  if(p.job){
    const routeTask=escapeTasks(h).find(t=>near(t));
    if(routeTask){
      if(routeTask.deviceId===emergencyObstruction.id&&!obstructionCanSecure(game))return {kind:"locked",text:"มีคนขวางจุดเข็นรถเข็น · รอให้ทางโล่ง"};
      if(routeTask.kind==="leaveSite"){
        const ready=h.routeReadyAt?.[routeTask.route],plan=hospitalEscapePlans(h)[routeTask.route];
        if(ready!=null&&ready>h.liftClock)return {kind:"locked",text:"รอ"+plan.name+" · "+Math.ceil(ready-h.liftClock)+" วิ"};
        if(ready!=null&&escapeClockWait(h))return {kind:"locked",text:"ทางหนีพร้อม · เวลาเล่นยังไม่ครบ 13:17 ("+escapeClockWait(h)+" วิ)"};
        return {...routeTask,text:ready==null?(routeTask.route===3?"จุดพลุ":"เปิดทางหนี")+" · "+plan.wait+" วิ":routeTask.title,verb:ready==null?(routeTask.route===3?"จุดพลุ":"เปิด"):"หนี"};
      }
      return {...routeTask,text:routeTask.title,verb:routeTask.deviceId===emergencyObstruction.id?"เข็น":"ตรวจ"};
    }
    if(!hospitalCaseComplete(h)){
      const lockedExit=hospitalEscapePlans(h).flatMap(plan=>[...plan.prep,plan.exit]).filter(near)
        .sort((a,b)=>distance(p,a)-distance(p,b))[0];
      if(lockedExit){
        const utilityAction=hospitalUtility(game,p);
        // A locked future route station must not swallow a nearby, usable
        // supply, switch, or shelter. Only the ordinary utility is returned.
        if(utilityAction?.kind==="push"&&utilityAction.point.id===emergencyObstruction.id)return utilityAction;
        if(utilityAction?.point&&utilityAction.kind!=="locked"&&distance(p,utilityAction.point)+.08<distance(p,lockedExit))return utilityAction;
        return {kind:"locked",text:"ทางหนีล็อก · ทำภารกิจหลัก "+h.log.length+"/"+caseTotal(h)};
      }
    }
    if(game.questEnabled===true&&hospitalCaseComplete(h)){
      const pending=hospitalEscapePlans(h).find((plan,i)=>(h.routeProgress[i]||0)<plan.prep.length&&near(plan.exit));
      if(pending)return {kind:"locked",text:"เตรียมอุปกรณ์เฉพาะทางให้ครบ · ดูสมุด M"};
    }
  }
  return hospitalUtility(game,p);
}
export function hospitalInteract(game,p,a,request){
  if(a.port)return startTravel(game,p,request);
  if(request!==true&&!(game.questEnabled===true&&typeof request==="string"&&request.startsWith("quest:")))return false;
  const h=game.hospital;
  if(a.point)return request===true&&utility(game,p,a.point);
  if(a.kind==="unlock"||a.kind==="leaveSite"){
    if(!hospitalCaseComplete(h)||game.result)return false;
    const target=escapeTasks(h).find(t=>t.route===a.route&&t.kind===a.kind&&t.phase===a.phase);
    // Re-check even if a stale action was queued by another player.
    if(!target||!p.job||p.eliminated||p.downed||p.transit||p.hidden||p.hospitalHide||p.camera!=null||distance(p,target)>=1.65||!sight(p,target,game))return false;
    const plan=hospitalEscapePlans(h)[a.route];
    if(a.kind==="unlock"){
      // Preflight before consuming any final checkpoint; destination may
      // become occupied during the active minigame.
      if(target.deviceId===emergencyObstruction.id&&!obstructionCanSecure(game))return false;
      if(!performQuest(game,p,target,"hospital:route:"+a.route+":"+a.phase,request))return false;
      if(target.deviceId===emergencyObstruction.id)secureObstruction(game,p);
      const progress=(h.routeProgress??={});
      progress[a.route]=(progress[a.route]||0)+1;
      if(progress[a.route]===plan.prep.length){
        (h.routes??=[]).push(a.route);
        if(a.route===0)h.closed.front=false;
      }
      if(target.deviceId!==emergencyObstruction.id)animate(p,"clue");
      return true;
    }
    if(h.questMode&&a.route===1&&!h.closed[emergencyObstruction.id])return false;
    const readiness=h.routeReadyAt??={};
    if(readiness[a.route]==null){
      if(!performQuest(game,p,target,"hospital:route:"+a.route+":open",request))return false;
      readiness[a.route]=h.liftClock+plan.wait;return true;
    }
    if(request!==true||h.liftClock<readiness[a.route]||
      game.questEnabled===true&&(!(game.elapsedPlay>=MINIMUM_ESCAPE_SECONDS)||escapeClockWait(h)))return false;
    h.escape=plan.name;h.escapedRoute=a.route;h.escapedBy=Number(Object.keys(game.players).find(slot=>game.players[slot]===p));finishRound(game,"won");return true;
  }
  // No stale chapter index, invented item, or hidden/transiting actor
  // can advance the main case via a queued host action.
  if(!["task","panel","fuse"].includes(a.kind)||!p.job||p.eliminated||p.downed||p.transit||p.hidden||p.hospitalHide||p.camera!=null||game.result)return false;
  const resolved=hospitalAction(game,p);
  if(!resolved||resolved.kind!==a.kind||resolved.chapter!==a.chapter||resolved.index!==a.index||h.questMode&&resolved.taskId!==a.taskId)return false;
  if(a.kind==="panel"){
    if(!a.items?.length||a.items[0]!==resolved.items[0])return false;
    if(h.questMode&&game.installed===1&&!fuseIds.every(id=>doneIds(h).has(id)))return false;
    if(!performQuest(game,p,chapters[2][0],"hospital:panel:"+game.installed,request,"fuse",chapters[2][0].workSeconds))return false;
    p.items=p.items.filter(i=>i!==a.items[0]);game.installed++;
    animate(p,"panel");
    if(game.installed===2){
      if(game.questEnabled!==true){h.log.push([2,0]);h.chapter=3;h.done=[];}
      else if(h.questMode){recordGraphCompletion(h,2,0);}
    }
    return true;
  }
  if(h.questMode){
    const node=graphFor(h).byId.get(a.taskId),done=doneIds(h);
    if(!node||node.chapter!==a.chapter||node.index!==a.index||done.has(node.id)||hospitalTaskLockReason(game,node,done))return false;
    const task=node.task;
    if(task.kind==="fuse"&&(ownsFuse(p)||full(p)||game.fuses[a.index]?.taken))return false;
    // Active concurrency is bounded by actual initial roster; do not
    // reserve an unrelated job merely because it is dependency-ready.
    if(request===true&&!p.questPose&&Object.keys(game.questWork?.sessions||{}).length>=(h.parallelLimit||2))return false;
    if(!performQuest(game,p,task,node.id,request))return false;
    if(task.kind==="fuse"){
      if(!addItem(game,"fuse",p))return false;
      game.fuses[a.index].taken=true;
    }
    animate(p,task.kind==="task"?"clue":task.kind);
    return recordGraphCompletion(h,node.chapter,node.index);
  }
  if(inCallStage(h)&&(!h.questMode||a.index<3)&&a.index!==h.order[completedBells(h)]){
    // Quest rounds keep already committed physical bedside checkpoints.
    // A wrong location cannot reset them or start work on a later bell.
    if(game.questEnabled===true)return false;
    h.done=[];game.mistakes++;
    return true;
  }
  const task=caseChapter(h,h.chapter)[a.index];
  if(!task||game.questEnabled===true&&a.kind==="fuse"&&(ownsFuse(p)||full(p)))return false;
  if(!performQuest(game,p,task,"hospital:chapter:"+h.chapter+":"+a.index,request))return false;
  if(a.kind==="fuse"){
    if(!addItem(game,"fuse",p))return false;
    game.fuses[a.index].taken=true;
  }
  animate(p,a.kind==="task"?"clue":a.kind);
  h.done.push(a.index);
  if(!inCallStage(h)||!h.log.some(([c,i])=>c===h.chapter&&i===a.index))h.log.push([h.chapter,a.index]);
  advanceCase(h,game);
  return true;
}

function recordGraphCompletion(h,c,i){
  const node=graphFor(h).byId.get(caseId(c,i)),done=doneIds(h);
  if(!node||done.has(node.id)||!prereqsMet(node,done))return false;
  h.log.push([c,i]);done.add(node.id);
  // Compatibility cursor for chapters/metrics, not a lock or authority.
  h.chapter=chapters.findIndex((_,chapter)=>caseChapter(h,chapter).some((_,index)=>!done.has(caseId(chapter,index))));
  if(h.chapter<0)h.chapter=chapters.length;
  h.done=caseChapter(h,h.chapter).map((_,index)=>index).filter(index=>done.has(caseId(h.chapter,index)));
  if(hospitalCaseComplete(h)){h.routeProgress={};h.routeReadyAt={};h.routes=[];}
  return true;
}
function advanceCase(h,game){
  if(h.done.length!==caseChapter(h,h.chapter).length)return;
  h.chapter++;h.done=[];
  if(game.questEnabled===true&&h.chapter===2&&game.installed===2){
    h.log.push([2,0]);h.done.push(0);advanceCase(h,game);
  }
  if(h.chapter===chapters.length){
    // Legacy/pre-gate route state cannot pre-arm a new escape.
    h.routeProgress={};h.routeReadyAt={};h.routes=[];
  }
}

// Only the host resolves the room code. Approaches and spawn points are
// pre-authored walkable locations, never a coordinate sent by a client.
export function hospitalWarp(game,g,request){
  if(!game.hospital||g.type!=="blackout"||!g.active||hunterSkillLocked(g)||g.traceAiming||g.traceChannel||g.delay||g.stun||g.frozen||g.power||g.attack||
    g.listenTime||g.wardrobeSearch||g.transit||g.warpWait>0||typeof request!=="string")return false;
  const room=levels.flatMap(f=>hospitalPlans[f].rooms).find(r=>request==="warp:"+r.code);
  if(!room)return false;
  const actors=[game.ghost,game.partner,...Object.values(game.players)];
  const point=[room.warp,room.spawn,room.station].find(q=>hospitalClear(q.x,q.z,q.floor,game)&&
    !actors.some(p=>p&&p!==g&&!p.eliminated&&[p,p.transit?.end].some(a=>a?.floor===q.floor&&Math.hypot(q.x-a.x,q.z-a.z)<3)));
  if(!point)return false;
  Object.assign(g,point,{warpWait:45,delay:1.5,trail:null,roam:null,heard:null,noises:[],motion:0});
  return true;
}
