// Dorm V2 story/location adapter. The reusable board engine never imports
// this file, knows room IDs, grants rewards or decides when a task unlocks.
import {dormTask,target,pinCode,neededZone,dormPowerMask} from "./dorm-quests.js";
import {zoneNames} from "./dorm-plan.js";
const socket=["● 12 V","▲ 24 V","◆ 48 V","■ 9 V"];
const keyTags=["ดอกกลม • 02","ดอกแบน • 05","ดอกแฉก • 07","ดอกเหลี่ยม • 09"];
// Separate cameras and recovered media contain different events. Timestamp and
// tape counter establish order without exposing the shuffled answer.
const cctvStreams=[
 ["03:24  รปภ.เดินออกจากป้อม","03:26  คนขนของปิดประตูบริการ","03:29  ควันเริ่มขึ้น","03:30  แม่วิ่งขึ้นบันได","03:31  กริ่งดัง","03:33  แม่กลับมาที่ดาว"],
 ["03:25  แม่ออกจากห้องพัก","03:27  เมย์อ่านหนังสือในห้อง","03:29  แสงไฟทางเดินกะพริบ","03:30  คนเปิดประตูห้อง 302","03:32  แม่วิ่งผ่านกล้อง 09","03:33  เงาเมย์ที่ประตูดาว"],
 ["03:22  ประตูดาวถูกปิด","03:25  แม่บ้านผ่านโถง","03:28  เส้นโซ่ที่กลอนมองเห็นได้","03:30  คนวิ่งมาจากบันได","03:32  เด็กมารอหน้าเครื่องหมายดาว","03:33  แม่ยืนข้างเด็กที่ประตู"]
];
const tapeReels=[
 ["00:02  เสียงเปิดเครื่องบันทึก","00:08  เจ้าของหอ • ล่ามโซ่ไว้","00:14  แม่ • ได้ยินสัญญาณเตือน","00:21  แม่ • ไฟไหม้! ปลุกเด็กก่อน","00:28  พยาบาล • เมย์รอที่ดาว","00:34  แม่ • กลับมาแล้วลูก ประตูเปิดไม่ได้"],
 ["00:03  เสียงประตูชั้นล่างปิด","00:09  เสียงโซ่กระทบกลอน","00:16  เวรดึก • กลิ่นควันมาจากชั้นบน","00:23  แม่ • ให้เด็กไปบันได","00:30  พยาบาล • พบแม่ที่ทางเดิน","00:38  เสียงแม่เรียกเมย์ที่ประตูดาว"],
 ["00:01  เสียงพยาบาลเปิดวิทยุ","00:07  วิทยุ • รายงานไฟไหม้","00:15  วิทยุ • พบเด็กที่ทางเดิน","00:20  พยาบาล • แม่กลับเข้าไปหา","00:27  วิทยุ • ทางหนีเปิดไม่ได้","00:35  เสียงพยาบาลบันทึกสองชื่อที่หายไป"]
];
const stages={
  vent:["ต่อท่อระบายควัน","ปลดสลักพัดลม"],
  match:["จำแนกอะไหล่","ปรับหน้าสัมผัส","ทดสอบความต่อเนื่อง"],
  circuit:["ต่อสายจ่าย","ทดสอบโหลด","ต่อสายกลับ"],
  register:["สมุดทะเบียนชั้นสอง","สมุดทะเบียนชั้นสาม"],
  frames:["กล้องบันได","กล้องทางเดิน","กล้องประตูดาว","ปรับหัวอ่านภาพ"],
  pairs:["ฟิล์มต้นฉบับ","ฟิล์มสำรอง","จัดเฟรมหลักฐาน"],
  echo:["สัญญาณต้นทาง","สัญญาณปลายสาย"],
  keypad:["เปิดรหัส","หมุนรหัสชั้นใน","สลักยึดถาด"],
  pins:["สลักหลัก","สลักสำรอง"],
  splice:["เทปต้นฉบับ","เทปสำรอง","วิทยุพยาน","จัดหัวอ่านเทป"],
  tune:["รับคลื่นต้นทาง","ทดสอบวงจรส่ง","รับคลื่นยืนยัน"],
  timing:["ทดสอบหน้าสัมผัสซ้าย","ทดสอบหน้าสัมผัสขวา","สลักนิรภัย"],
  balance:["ตั้งแรงดันเปล่า","ทดสอบโหลด","ตั้งแรงดันใช้งาน","ปลดสลักฉุกเฉิน"]
};
const tags=["● A","▲ B","◆ C","■ D"];
// Two actual source ledgers, with distinct mismatched and absent entries.
// A missing name is not the same thing as a present name assigned to the wrong
// room. Excerpt selection is random; each row is judged against its own records.
const ledgerSources=[
 [[201,"ก้อง"],[202,"วิมล"],[203,"ส้ม"],[204,"ต้น"],[205,"ลุงเอก"],[206,"พลอย"],[207,"เนย"],[208,"นิด"],[209,"ออย"],[212,"ผู้ดูแล"]],
 [[301,"วิชัย"],[302,"แอน"],[303,"สายใจ"],[304,"ตาล"],[305,"พิม"],[306,"อร"],[308,"ป่าน"],[310,"นนท์"],[312,"เมย์"],[312,"แม่บ้าน"]]
];
const evacuationRecords=[
 [[201,"ก้อง"],[203,"วิมล"],[203,"ส้ม"],[204,"ต้น"],[205,"ลุงเอก"],[206,"พลอย"],[208,"เนย"],[208,"นิด"],[209,"ออย"],[212,"ผู้ดูแล"]],
 [[301,"วิชัย"],[302,"แอน"],[304,"สายใจ"],[304,"ตาล"],[305,"พิม"],[306,"อร"],[308,"ป่าน"],[310,"นนท์"],[311,"เวรดึก"],[307,"มาลี"]]
];
const copy=Object.freeze({
 ventInstruction:"หมุนท่อให้ควันผ่านครบ 9 ช่อง จากทางเข้าซ้ายไปพัดลมขวา",
 ventExit:"พัดลมแถว ",
 keyMatchInstruction:"จับคู่กุญแจกับป้ายให้ครบเพื่อหาดอกรั้วหลัง",
 registerInstruction:"ตรวจว่ารายชื่ออพยพตรงกับทะเบียนผู้เช่าหรือไม่",
 registerSource:"ทะเบียน ",
 registerTarget:"  |  บัญชีอพยพ: ",
 registerChoices:Object.freeze(["ตรงทั้งชื่อและห้อง","ไม่พบชื่อ","พบชื่อแต่ผิดห้อง"]),
 registerWrong:"ลองตรวจชื่อและเลขห้องอีกครั้ง",
 keyCodeInstruction:"กดเลขหลักหน่วยของแต่ละห้องตามลำดับกริ่ง แล้วกดยืนยัน",
 keyCodeWrong:"รหัสผิด ใช้หลักหน่วยของทั้งสามห้อง",
});

export function dormBoardStation(id,game){
 const task=dormTask(game,id);if(!task)return null;
 const key=id==="rearKey"||task.keyTags,audit=id.startsWith("audit")||id==="roofRelay";
 return {
  id,type:task.type,title:task.title,projectTitle:false,variant:key?"key":audit?"audit":"standard",
  ...(key?{plan:["match","pins","pins"]}:{}),
  phaseLabels:stages[task.type],
  finalPhaseLabel:key?"ตรวจกลอนกุญแจ":undefined,
  matchOptions:key?keyTags:audit?tags:socket,
  ledgerSources,evacuationRecords,frameStreams:cctvStreams,audioStreams:tapeReels,
  frameLabels:["CAM 03   /   คืนเกิดเหตุ","CAM 09   /   คืนเกิดเหตุ","CAM 12   /   คืนเกิดเหตุ"],
  audioLabels:["ม้วนต้นฉบับ","ม้วนสำรอง","เครื่องรับของพยาบาล"],
  echoLengthBase:Number(id.at(-1))||1,
  pairLabel:audit?"หลักฐาน "+task.site:null,pairLabels:["ฟิล์ม 207","ฟิล์ม ม้วนสำรอง"],
  copy,
 };
}
export function dormBoardContext(game,id,type){
 return {
  // These values are read from the authoritative map state on each input.
  ...(type==="circuit"?{zoneNames,powerMask:game.dorm.power|(63^dormPowerMask(game.dorm)),spares:game.dorm.spares,suggestedZone:neededZone(game)}:{}),
  ...(type==="keypad"?{keypadCode:pinCode(game),keypadRooms:game.order.slice(),keypadHint:game.order.join("  ›  ")}:{}),
  ...(type==="echo"?{echoSite:"ห้อง "+target(game,id).id}:{}),
 };
}
