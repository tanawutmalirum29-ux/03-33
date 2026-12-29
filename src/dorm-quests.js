import {dormScope,identity,mapProfile,shortDorm} from "./map-scope.js";
import {dormDrawersFor,dormAllowed} from "./dorm-scope.js";
import { recommendDormTask } from "./dorm-task-focus.js";
import { finishRound } from "./round-outcome.js";
import { levelName, sites, zoneNames, drawers } from "./dorm-plan.js";
import { distance, sight } from "./floor.js";
import { publishQuestCompletion } from "./quest-completion.js";
import { exitIsOpen, exitOpeningState, finishIndividualEscape } from "./exit-opening.js";

// Each discovery belongs to the team's case file. A disconnect cannot strand
// half a recording or the only key on someone else's belt.
export const introduction = "สิบปีก่อน เจ้าของหอแจ้งว่าทุกคนรอดจากไฟไหม้ พยาบาลเวรดึกจำได้ว่ายังขาดเมย์กับแม่ ก่อนหอถูกรื้อพรุ่งนี้ เธอขอให้คุณหาหลักฐานแล้วส่งออกจากล็อบบี้";
export const pages = [
  [201,"แม่เป็นแม่บ้านกะดึก เลิกงานเมื่อไหร่ก็กลับมานอนกับหนูที่ 312"],
  [205,"แม่ยืมเครื่องอัดเสียงจากพี่ห้อง 205 บอกว่าจะเก็บเสียงคนสั่งล็อกทางหนีไฟ"],
  [302,"นาฬิกาหยุดตอนควันลอดใต้ประตู หนูได้ยินกริ่งแรกดังขึ้น"],
  [305,"แม่วาดดาวไว้ที่ประตูหนีไฟชั้นสอง เรานัดกันว่าถ้าพลัดกันให้ไปรอตรงนั้น"],
  ["เก็บหลักฐาน","ข้างหลังรูปมีลายมือพี่พยาบาล ‘ฉันเห็นแม่กลับมาจับมือเมย์แล้ว แต่โซ่นั่นเปิดจากข้างในไม่ได้’"]
];
export const routes=["front","fire","rear"];
export const ROUND_SECONDS=18*60+33;
// Compatibility for old capture/simulation scripts: there is no minimum round clock.
export const EARLIEST_ESCAPE=0;
export const humanCount=g=>g.dorm?.humanCount??1;
export const escapeReady=g=>!!g.dorm&&done(g,"report");
const bells=["bell1","bell2","bell3"];
const allBells=g=>bells.every(id=>done(g,id));
export const bellRooms=[308,310,311];
export function shuffle(list,rand=Math.random){
  const copy=list.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
const task=(site,title,type,why,record,requires=[],extra={})=>({site,title,type,why,record,requires,...extra});
export const tasks={
  tools:task("ห้องช่าง","หาฟิวส์สำรอง","match","ไฟดับทั้งหอ คู่มือช่างบอกว่าฟิวส์อยู่ในลิ้นชักที่มีตราประจำวงจร","ได้ฟิวส์ 2 ตัว เปิดไฟส่วนกลางเพื่ออ่านทะเบียนและเปิดกล้อง",[],{supply:true}),
  spare:task("ซักรีด","ค้นกล่องอะไหล่","match","ช่างเก็บฟิวส์ไว้อีกสองตัวข้างเครื่องซักผ้า","ได้ฟิวส์ 2 ตัวสำหรับปีกหอพัก",[],{supply:true}),
  extra:task("รปภ.","เปิดตู้สำรอง","match","เปิดไฟเพิ่มเพื่อช่วยทีมสำรวจทางหนีสำรอง","ได้ฟิวส์สำรองอีก 2 ตัว",[],{supply:true}),
  breaker:task("ไฟฟ้า","ต่อวงจร","circuit","เลือกโซนแล้วต่อขั้วให้ครบ ใช้ฟิวส์หนึ่งตัวต่อโซน หลอดที่เสียจะยังดับอยู่","จ่ายไฟแล้ว"),
  roll:task("สำนักงาน","เทียบรายชื่อ","register","เทียบใบเช่ากับรายงานอพยพ หาคนที่หายไปจากบัญชี","ทะเบียน 312 มีชื่อเมย์กับแม่ ทั้งสองชื่อหายจากรายงานอพยพ ในแฟ้มมีซองรูปจากชมรมห้อง 207",[],{zone:0}),
  footage:task("CCTV","กู้ภาพคืนไฟไหม้","frames","ตรวจลำดับภาพจากกล้องทางเดินว่าคืนนั้นแม่ไปไหน","แม่กลับขึ้นไปปลุกคนบนชั้นสาม กริ่งฉุกเฉินสามจุดบันทึกลำดับที่เธอเดินผ่าน",[],{zone:0}),
  photo:task(207,"ต่อรูปถ่าย","pairs","รูปของชมรมถ่ายภาพอาจบอกได้ว่าแม่ลูกนัดกันที่ไหน","รูปถ่ายมีดาวที่ประตูหนีไฟชั้นสอง แม่เขียนไว้ว่า ‘เมย์ รอแม่ตรงนี้’ ส่วนกุญแจห้องแม่อยู่ในตู้ 212",["roll"]),
  safe:task(212,"เปิดตู้กุญแจ","keypad","รหัสตู้คือเลขท้ายห้องตามลำดับกริ่งที่แม่กด","ตู้ผู้ดูแลมีลูกกุญแจติดป้าย ‘312’ กับใบสั่งปิดประตูหนีไฟของเจ้าของหอ",["bell1","bell2","bell3"],{zone:2}),
  unlock:task("312-lock","ไขประตู 312","pins","กุญแจจากตู้ 212 ไขได้ครึ่งเดียว จัดสลักที่ขึ้นสนิมให้เข้าที่","กริ่งทั้งชั้นดังพร้อมกัน ไฟทางเดินดับลง เทปของแม่ยังอยู่บนโต๊ะเมย์",["safe"]),
  tape:task(312,"ซ่อมเทปของเมย์","splice","ต่อเทปตามเวลาเพื่อฟังคำสั่งที่แม่อัดไว้","เจ้าของหอสั่งล่ามโซ่กันเด็กหนีเที่ยว แม่กลับมาหาเมย์ตามนัด แต่ทั้งคู่ติดอยู่หลังประตูดาว",["unlock"]),
  roofRelay:task("ห้องเครื่อง","ตรวจชุดระบายควัน","vent","ต่อท่อให้ถึงพัดลมบนดาดฟ้า แล้วปลดสลักเพื่อตรวจหาสาเหตุที่ควันค้างในหอ","พบร่องรอยว่าชุดระบายควันถูกล็อกค้างในคืนไฟไหม้ ส่งใบตรวจนี้พร้อมเทป",["photo"]),
  report:task("ล็อบบี้","ส่งเทปให้พยาบาล","tune","ส่งเทปพร้อมทะเบียนและภาพกล้องจากเครื่องวิทยุที่ล็อบบี้ ก่อนที่หอจะถูกรื้อ","พยาบาลรับหลักฐานครบแล้ว ‘คราวนี้รายงานจะมีชื่อทั้งสองคน รีบออกมาก่อนประตูปิด!’",["tape","roofRelay"]),
  fireKey:task("แม่บ้าน","หยิบกุญแจบันได C","pins","กุญแจชุดนี้เปิดบันไดเหล็กด้านนอกและทางหนีบนดาดฟ้า","ปลดกลอนบันได C ด้านตะวันออกแล้ว",[],{optional:true}),
  rearKey:task("ครัว","เปิดตู้คีมตัดโซ่","match","แม่ครัวเก็บลูกกุญแจตู้คีมตัดโซ่ไว้ในพวงที่ป้ายหลุด","ได้คีมตัดโซ่สำหรับรั้วบริการด้านหลังหอ",[],{optional:true}),
  frontKey:task("แผงฉุกเฉินนอกหอ","ปลดรีเลย์และเตรียมชะแลง","pins","แยกรีเลย์กลอนรั้วหน้า แล้วหยิบชะแลงจากช่องเครื่องมือข้างกล่อง","เตรียมชะแลงและปลดไฟล็อกสำหรับรั้วหน้า",[],{optional:true}),
  front:task("ประตูหน้า","งัดกลอนเหล็ก","timing","สอดชะแลงแล้วงัดกลอนจนหลุด สะสม 50 วินาที · ลานหน้าเปิดโล่งและเสียงดัง ระวังผีเฝ้ารั้ว","ออกทางประตูหน้า",["report","frontKey"],{zone:0,exit:true}),
  fire:task("หนีไฟ","หมุนกลอนฉุกเฉิน","balance","ใช้กุญแจบันได C ขึ้นดาดฟ้า แล้วหมุนกลอนที่ขึ้นสนิมจนประตูเปิด สะสม 50 วินาที","ออกทางหนีไฟดาดฟ้า",["report","fireKey"],{exit:true}),
  rear:task("รั้วหลัง","ตัดโซ่คล้องประตู","pins","ใช้คีมจากครัวตัดโซ่ทีละจังหวะ สะสม 50 วินาที · ทางบริการเหนือมีมุมกำบังและเสียงเบากว่ารั้วหน้า","ออกทางรั้วหลัง",["report","rearKey"],{exit:true})
};
for(const [i,n] of bellRooms.entries())tasks["bell"+(i+1)]=task(n,"คืนสัญญาณกริ่ง "+(i+1)+"/3","echo",
  "กดตามไฟที่กะพริบเพื่อกู้เลขท้ายห้อง ตู้กุญแจ 212 ใช้เลขทั้งสามเรียงตามเวลากดกริ่ง","กริ่งจุดที่ "+(i+1)+" ส่งสัญญาณกลับมา",
  ["roll","footage","photo"],{zone:4});
// Six optional supplemental evidence / equipment checks per initial
// survivor (including bots). They enrich the case without gating the escape.
// Each job uses a distinct physical station, not repeated completion taps.
// Secondary evidence stations reuse actual authored equipment footprints.
// The interaction point is just in front of the fixture, outside its solid
// boundary; stand is further forward in a clear aisle.  No extra meshes,
// invisible collision or teleports.  Thai labels remain unique in the journal.
const auditStation=(id,floor,x,z,dx,dz,reach=.8)=>({id,x,z,dx,dz,floor,v2:true,kind:"evidence",stand:{x:x+dx*reach,z:z+dz*reach,floor,v2:true}});
const secondaryStations=Object.fromEntries([
  auditStation("เครื่องซักผ้า",1,13.31,-13.5,-1,0),
  auditStation("ตู้จดหมายล็อบบี้",1,6.56,11.64,0,-1),
  auditStation("บ่อน้ำลานกลาง",1,.82,2,-1,0),
  auditStation("ถังขยะลานหลัง",1,-25.19,-12,1,0),
  auditStation("ถังน้ำข้างหอ",1,-27.03,4,-1,0),
  auditStation("ป้อมยามหน้าหอ",1,7,18.18,0,-1),
  auditStation("ตู้ควบคุมไฟผนัง",1,-13.31,-13.5,1,0),
  auditStation("ชั้นเครื่องมือ",1,-12.3,-4.86,0,-1),
  auditStation("เตียงห้องพยาบาล",1,13.31,13.5,-1,0),
  auditStation("ถังน้ำดาดฟ้าฝั่ง A",4,-7,-10.91,0,1),
  auditStation("มอเตอร์ระบายควัน",4,11.86,-3,-1,0),
  auditStation("เสาส่งสัญญาณ",4,3,13.39,0,1),
  auditStation("ชุดมอเตอร์ปั๊มน้ำ",4,-11.89,12.8,-1,0),
].map(at=>[at.id,at]));
const audits=[
  [2,201,"ตรวจกลอนห้องพยาน","pins","roll","มือจับที่เสียรูปยืนยันแรงกระแทกจากภายใน"],
  [2,202,"ประกอบชิ้นส่วนกระจก","pairs","roll","เศษกระจกจากทางหนีตรงกับภาพในรายงาน"],
  [2,208,"วัดแรงดันท่อน้ำรั่ว","balance","photo","ท่อดับเพลิงขาดแรงดันตามเวลาที่เกิดเหตุ"],
  [2,301,"เทียบเศษฟิวส์ไหม้","match","footage","พบฟิวส์ผิดชนิดจากตู้ควบคุม"],
  [2,302,"กู้หน้าปัดนาฬิกาห้อง","timing","footage","นาฬิกาหยุดตรงกับเวลา 03:33"],
  [2,"โรงอาหาร","ตรวจชุดสัญญาณส่วนรวม","pins",null,"สัญญาณเตือนในโรงอาหารถูกตัดก่อนอพยพ"],
  [3,203,"จับคู่ชิ้นส่วนกุญแจที่ทิ้งไว้","pairs","roll","ชิ้นกุญแจตรงกับกลอนทางหนี"],
  [3,205,"ปรับเครื่องรับเสียงพยาน","tune","roll","ยืนยันต้นทางเครื่องบันทึกของแม่"],
  [3,210,"ตรวจชิ้นส่วนแฟ้มดับเพลิง","match","photo","เลขรหัสเอกสารไม่ตรงกับรายงานอพยพ"],
  [3,303,"ทดสอบสายเรียกเข้า","tune","footage","ได้เวลาสุดท้ายที่มีคนโทรจากชั้นสาม"],
  [3,304,"ตรวจสลักผนังแตก","pins","footage","รอยผ่านผนังช่วยยืนยันเส้นทางของผู้รอดชีวิต"],
  [3,"ปั๊มน้ำ","ทดสอบวาล์วปั๊มบนดาดฟ้า","balance","photo","ปั๊มไม่ได้จ่ายน้ำในช่วงสัญญาณเตือน"],
  [4,204,"เรียงขั้วเครื่องเตือนควัน","match",null,"พบขั้วเครื่องเตือนควันที่ถูกถอด"],
  [4,206,"ตรวจชุดล็อกห้องว่าง","pins","roll","กลอนไม่มีชุดปลดฉุกเฉินจากด้านใน"],
  [4,209,"จับคู่ป้ายเตียงกับรูปถ่าย","pairs","photo","ยืนยันรายชื่อจากทะเบียนห้องพัก"],
  [4,305,"ยืนยันหน้าปัดประตูดาว","timing","photo","บันทึกหลักฐานจุดนัดพบของแม่ลูก"],
  [4,306,"จัดชุดสลักประตูชั้นสาม","pins","footage","พบกลอนฝืดและร่องรอยการใช้งานผิดปกติ"],
  [4,"อ่านหนังสือ","ประกอบภาพแผนผังเก่า","pairs","roll","พบแผนผังทางหนีที่ไม่ตรงกับอาคารจริง"],
  [5,211,"จับคู่ป้ายวงจรเก่า","match",null,"บันทึกวงจรที่ถูกตัดก่อนเกิดเหตุ"],
  [5,307,"ตรวจขั้วหัวตรวจควัน","pins","footage","หัวตรวจควันถูกติดตั้งผิดแนว"],
  [5,309,"ตรวจหน้าปัดต้นเพลิง","timing","footage","บันทึกเวลาที่ไฟเริ่มจากวงจรต้นเพลิง"],
  [5,"นั่งเล่น","กู้สัญญาณเครื่องรับส่วนรวม","tune","roll","ได้ข้อมูลเสียงแจ้งเตือนที่ขาดช่วง"],
  [5,"น้ำรวม","ทดสอบวาล์วดับเพลิง","balance","photo","วาล์วห้องน้ำรวมปิดค้าง"],
  [5,"พื้นที่ไฟไหม้","ประกอบชิ้นส่วนหลักฐานไหม้","pairs","footage","ยืนยันว่าร่องรอยสอดคล้องกับเทปของแม่"],
  // Sizes 6–8 broaden this case across the existing dorm and grounds.
  // The early safety/equipment checks are independent; later forensic
  // checks follow evidence already discovered by the team.
  [6,"ห้องน้ำ","ตรวจบันทึกการจ่ายน้ำ","balance",null,"แรงดันน้ำตกก่อนประกาศอพยพ"],
  [6,"พยาบาล","จับคู่ใบเวรกับบัญชีผู้พัก","pairs",null,"ใบเวรยืนยันว่าพยาบาลอยู่ในหอตอนเกิดเหตุ"],
  [6,"พิธีกรรม","ตรวจเครื่องหมายบนเศษกระดาษ","match","roll","รอยดาวใช้ชี้ทางนัดพบ ไม่ใช่รหัสกุญแจ"],
  [6,"เก็บหลักฐาน","เทียบภาพกับบัญชีพยาน","pairs","photo","ภาพและบันทึกพยาบาลยืนยันว่าคู่แม่ลูกอยู่ในหอ"],
  [6,"ทางขึ้นดาดฟ้า","ตรวจสลักป้ายทางขึ้น","pins","footage","ป้ายหนีไฟถูกเปลี่ยนหลังเกิดเหตุ"],
  [6,"เครื่องซักผ้า","ทดสอบวงจรเครื่องซัก","timing",null,"วงจรซักรีดไม่ได้เป็นต้นเพลิง"],
  [7,"ตู้จดหมายล็อบบี้","จับคู่ตราใบแจ้งซ่อม","match",null,"ใบแจ้งซ่อมกลอนทางหนีถูกส่งก่อนคืนเกิดเหตุ"],
  [7,"บ่อน้ำลานกลาง","ทดสอบระดับน้ำสำรอง","balance",null,"บ่อน้ำยังมีน้ำ แต่ระบบจ่ายไปชั้นบนไม่ทำงาน"],
  [7,"ถังขยะลานหลัง","จับคู่รอยฉีกใบสั่งงาน","pairs",null,"เศษใบสั่งงานระบบกลอนตรงกับแฟ้มช่าง"],
  [7,"ถังน้ำข้างหอ","ตรวจแรงดันถังสำรอง","balance","photo","ถังสำรองมีแรงดันไม่พอจ่ายให้ทางหนี"],
  [7,"ป้อมยามหน้าหอ","ตรวจหน้าสัมผัสสัญญาณยาม","timing","roll","สัญญาณเวรยามขาดช่วงหลังประตูปิด"],
  [7,"ตู้ควบคุมไฟผนัง","เทียบตราวงจรแจ้งเตือน","match","footage","ตราวงจรเตือนแยกจากสายไฟห้องพัก"],
  [8,"ชั้นเครื่องมือ","จัดชิ้นส่วนกลอนที่ถอดไว้","pins",null,"มีชิ้นส่วนปลดฉุกเฉินถูกถอดเก็บไว้ในชั้นเครื่องมือ"],
  [8,"เตียงห้องพยาบาล","ประกอบฉลากปฐมพยาบาล","pairs",null,"เวลาบนฉลากตรงกับการช่วยเหลือหลังสัญญาณเตือน"],
  [8,"ถังน้ำดาดฟ้าฝั่ง A","ตรวจแรงดันท่อเหนือชั้นสาม","balance","photo","ท่อสำรองด้าน A ยังจ่ายน้ำไม่ถึงชั้นสาม"],
  [8,"มอเตอร์ระบายควัน","ตรวจจังหวะรีเลย์มอเตอร์","timing","footage","รีเลย์ตัดการระบายควันก่อนแม่กลับขึ้นไป"],
  [8,"เสาส่งสัญญาณ","กู้คลื่นวิทยุฉุกเฉิน","tune","roll","คลื่นบันทึกเวลาการเรียกความช่วยเหลือ"],
  [8,"ชุดมอเตอร์ปั๊มน้ำ","ปรับชุดสลักปลดปั๊ม","pins","photo","สลักปลดถูกตรึงค้างในตำแหน่งปิด"],
];
for(const [i,[scale,site,title,type,req,clue]] of audits.entries()){
  tasks["audit"+(i+1)]=task(site,title,type,
    "ตรวจสภาพอุปกรณ์ ณ จุดจริง จัดชิ้นส่วนให้ถูกต้องแล้วบันทึกผลไว้ในสำนวนร่วม",clue,
    req?[req]:[],{scale,optional:true});
}
export const names = Object.keys(tasks);
// Reuse the same physical boards and host completion ledger. Both shorter
// stories preserve the evidence chain without requiring a trip to the roof.
const smoke=task("พยาบาล","ตรวจแผงระบายควันสำรอง","vent","หมุนท่อบนแผงทดสอบในห้องพยาบาล ตรวจระบบคืนไฟไหม้","พบคำสั่งปิดระบบระบายควันตอนแม่ย้อนกลับไปหาเมย์",["footage"]);
const intake={
 roll:{...tasks.roll,record:"ทะเบียน 312 มีชื่อเมย์กับแม่ แต่รายงานอพยพไม่มีชื่อทั้งสอง"},
 footage:{...tasks.footage,record:"ภาพคืนไฟไหม้เห็นแม่วิ่งกลับเข้าอาคาร พยาบาลขอให้เราส่งหลักฐานจากล็อบบี้"},
 roofRelay:smoke,report:tasks.report
};
const shortStories={
 compact:{...intake,
  photo:{...tasks.photo,record:"เมย์วาดดาวไว้ที่จุดนัดพบชั้นสอง ด้านหลังระบุว่าสำเนาเทปอยู่กับเจ้าของเครื่องห้อง 205"},
  tape:task(205,"กู้สำเนาเทปของเมย์","splice","ต่อเทปสำรองจากเครื่องอัดเสียงที่แม่ยืม","เจ้าของหอสั่งล่ามโซ่ประตูดาว ทั้งแม่และเมย์ติดอยู่ในกองควัน",["photo"])},
 standard:{...intake,
  footage:{...tasks.footage,record:"กล้องจับภาพแม่กดกริ่งสามจุดบนชั้น 3 ใช้บันทึกกริ่งตามหากุญแจสำรอง"},
  ...Object.fromEntries(bells.map(id=>[id,{...tasks[id],why:"กดตามไฟกะพริบเพื่อส่งสัญญาณไปยังกล่องกุญแจสำรองหน้าห้อง 312",requires:["roll","footage"]}])),
  unlock:{...tasks.unlock,requires:bells,why:"เมื่อกริ่งครบสามจุด รับกุญแจสำรองจากกล่องฉุกเฉินหน้าห้อง 312 แล้วจัดสลักประตู"},
  tape:tasks.tape}
};
const storyId=d=>dormScope(d).story??d?.profileId;
const common=["tools","spare","extra","breaker","frontKey","rearKey","front","rear"];
export const dormTask=(g,id)=>shortDorm(g?.dorm)?shortStories[storyId(g.dorm)][id]??tasks[id]:tasks[id];
export const activeTask=(g,id)=>shortDorm(g?.dorm)?common.includes(id)||Object.hasOwn(shortStories[storyId(g.dorm)],id):
 !!tasks[id]&&(tasks[id].scale??1)<=humanCount(g);
export const dormRoutes=g=>dormScope(g?.dorm).routes;
export const dormPowerMask=d=>shortDorm(d)?(1<<(dormScope(d).floors.length*2-1))-1:63;
export const activeAudits=g=>names.filter(id=>tasks[id].scale&&activeTask(g,id));
export const plannedWork=g=>dormScope(g?.dorm).required;
export const pendingEvidence=g=>activeAudits(g).filter(id=>!done(g,id));
const caseWork=["roll","footage","photo",...bells,"safe","unlock","tape","roofRelay","report"];
// Count only the work needed for a route: optional extra fuse supplies,
// redundant zones and alternative exit keys never inflate completion.
export function completedWork(g){
  const count=ids=>ids.filter(id=>done(g,id)).length;
  if(shortDorm(g.dorm)){
    const story=shortStories[storyId(g.dorm)],zones=dormScope(g.dorm).zones;
    return count(Object.keys(story))+Math.min(1,count(["tools","spare","extra"]))+
      count(zones.map(i=>"zone"+i))+Number(dormRoutes(g).some(r=>done(g,r+"Key")))+Number(dormRoutes(g).some(r=>done(g,r)));
  }
  return count(caseWork)+Math.min(2,count(["tools","spare","extra"]))+
    count(["zone0","zone4","zone2"])+
    Number(routes.some(id=>done(g,id+"Key")))+Number(routes.some(id=>done(g,id)));
}
export const done=(g,id)=>routes.includes(id)?exitIsOpen(g,id):g.dorm.done.includes(id);
export function target(g,id){
  if(shortDorm(g.dorm)&&!activeTask(g,id))return undefined;
  const site=/^bell[1-3]$/.test(id)?g.order[Number(id.at(-1))-1]:dormTask(g,id)?.site;
  return sites[site]??secondaryStations[site];
}
// Trace uses every possible physical station, never the active case or
// randomized bell order. This list is the same for every round and stage.
export function dormTraceStations(dorm){
 const bySite=new Map();for(const id of names){const q=target({order:bellRooms,dorm},id);if(q)bySite.set(String(q.id),q);}
 return [...bySite.values()];
}
// Include the secondary authored audit stations as well as ordinary rooms.
export const dormQuestMarkerStations=()=>[...new Set([...Object.values(sites),...dormTraceStations()])];
export const siteName=(g,id)=>{
  const at=target(g,id);
  return levelName(at.floor)+" · "+(typeof at.id==="number"?"ห้อง "+at.id:at.id==="312-lock"?"หน้าห้อง 312":at.id);
};
const compactPages=pages.map(([,text],i)=>[[201,205,204,206,210][i],text]);
export const dormPages=d=>storyId(d)==="compact"?compactPages:pages;
export const pinCode=g=>g.order.map(n=>n%10).join("");
export function newDorm(game,rand=Math.random,scope="full"){
  const profile=mapProfile("dorm",scope);
  game.seconds=profile.seconds;
  const count=Math.max(1,Math.min(8,Object.values(game.players).length));
  // Defence caches rise slowly with the initial survivor count. More players
  // do not get proportionally more wards to chain-stun one hunter.
  const supplies=shuffle(dormDrawersFor(profile).map(q=>q.index),rand).slice(0,Math.min(4,2+Math.floor(count/2)));
  game.dorm={...identity(profile),done:[],humanCount:count,requiredTasks:profile.required,elapsed:0,escapedSlots:[],power:0,spares:0,opened:[],
    supplies,wardCaches:[...supplies],
    incident:null,nextScare:22,serial:0,curtains:[],cartMoved:false,cartZ:0};
  game.order=storyId(profile)==="compact"?[]:shuffle(bellRooms,rand);
  game.fuses=[];
  game.roomDoors={};game.roomLights=0;game.drops=[];
  for(const [i,p] of Object.values(game.players).entries())Object.assign(p,{v2:true,x:(i%4-1.5)*.7,z:i<4?14:12.7,floor:1});
  Object.assign(game.ghost,{v2:true,x:8,z:-9.8,floor:2});
  if(game.partner)Object.assign(game.partner,{v2:true,x:-8,z:9.8,floor:3});
}
export const available=(g,id)=>{
  const t=dormTask(g,id);
  if(!t||!g.dorm||!activeTask(g,id)||g.result||!t.requires.every(k=>done(g,k)))return false;
  if(t.zone!=null&&!(g.dorm.power&(1<<t.zone)))return false;
  if(routes.includes(id)&&done(g,id))return true;
  return !done(g,id)&&(id!=="breaker"||g.dorm.spares>0&&g.dorm.power!==dormPowerMask(g.dorm));
};
export const neededZone=g=>(dormScope(g.dorm).zones??[0,4,2]).find(i=>!(g.dorm.power&(1<<i)));
export function objectives(g){
  if(done(g,"report")){
    const next=dormRoutes(g).map(k=>available(g,k)?k:tasks[k].requires.find(r=>!done(g,r)&&available(g,r))).filter(Boolean);
    return [...new Set(next)];
  }
  const zone=neededZone(g);
  const power=zone==null?[]:g.dorm.spares?["breaker"]:["tools","spare","extra"].filter(k=>available(g,k));
  const story=names.filter(k=>!tasks[k].optional&&!tasks[k].supply&&k!=="breaker"&&available(g,k));
  const evidence=activeAudits(g).filter(k=>available(g,k));
  return zone===0?[...power,...story,...evidence]:[...story,...power,...evidence];
}
// A recommendation must consider every meaningful legal board. The
// primary list is deliberately narrower for AI/story pacing (e.g. the
// breaker takes priority once any fuse exists), but that must not hide
// a still-useful supply or route preparation from an idle teammate.
export function recommendationObjectives(g){
  const primary=objectives(g);
  const missing=dormScope(g.dorm).floors.length*2-1-Number(!shortDorm(g.dorm))-Array.from({length:6},(_,i)=>i).filter(i=>g.dorm.power&(1<<i)).length;
  const supplemental=names.filter(id=>available(g,id)&&(
    tasks[id].supply?g.dorm.spares<missing:
    id==="breaker"?missing>0:
    tasks[id].optional||routes.includes(id)));
  return [...new Set([...primary,...supplemental])];
}
export function chapter(g){
  if(done(g,"report"))return "5/5 หนีออกจากหอ";
  if(storyId(g.dorm)==="compact"&&done(g,"photo"))return "4/5 สำเนาเทปของแม่";
  if(g.dorm.profileId==="standard"&&done(g,"footage")&&done(g,"roll")&&!allBells(g))return "3/5 ตามรอยกริ่ง";
  if(allBells(g))return "4/5 เทปของแม่";
  if(done(g,"roll")&&done(g,"footage")&&done(g,"photo"))return "3/5 ตามรอยกริ่ง";
  if(g.dorm.power&1)return "2/5 สองชื่อที่หายไป";
  return "1/5 คืนไฟให้หอ";
}
export function dormMission(g,p,preferred=null){
  const list=recommendationObjectives(g),id=recommendDormTask(g,p,list,k=>available(g,k),preferred,objectives(g));
  if(!id){
    const ready=done(g,"report");
    return {id:null,title:g.result?"จบรอบ":"ยังไม่มีงานพร้อม",
      hint:g.result?"ดูผลรอบ":"ตรวจงานในแผนที่",
      target:null,why:ready?"เลือกทางหนีที่พร้อมและลงมือเปิด 50 วินาที":"ตรวจสอบงานที่เหลือในสมุดภารกิจ"};
  }
  const t=dormTask(g,id),zone=neededZone(g);
  let hint=siteName(g,id);
  let title=t.title;
  if(id==="breaker"&&zone!=null)title="เปิดไฟ "+zoneNames[zone];
  if(id.startsWith("bell"))title+=" · ห้อง "+target(g,id).id;
  if(routes.includes(id)){
    if(done(g,id)){title="หนีออกทาง"+t.site;hint+=" · เปิดแล้ว";}
    else {const progress=exitOpeningState(g,id);hint+=" · "+Math.floor(progress.elapsed||0)+" / 50 วิ";}
  }
  return {id,title,hint,target:target(g,id),why:t.why};
}
export function record(g,id){
  if(id.startsWith("zone"))return "จ่ายไฟแล้ว · "+zoneNames[Number(id.at(-1))]+" · ใช้ไฟฉายตามจุดที่หลอดเสีย";
  if(routes.includes(id))return (Object.values(g.players).some(p=>p.escaped&&p.escapeRoute===id)||g.dorm.exit===id)
    ?tasks[id].record:"ปลดล็อกทางออกแล้ว · "+tasks[id].site;
  if(id==="footage")return dormTask(g,id).record+(g.order.length?" · "+g.order.join(" → "):"");
  if(bells.includes(id)&&shortDorm(g.dorm))return tasks[id].record+" · ห้อง "+target(g,id).id+
    (allBells(g)?" · รับกุญแจสำรองที่หน้าห้อง 312 ได้แล้ว":"");
  if(bells.includes(id))return tasks[id].record+" · ห้อง "+target(g,id).id+
    (allBells(g)?" · ตัวเลขท้ายห้อง "+g.order.join(" → ")+" คือรหัสตู้ผู้ดูแล "+pinCode(g):"");
  return dormTask(g,id).record;
}
export function finishDormRound(g){
  if(g.result||Object.values(g.players).some(p=>!p.eliminated))return false;
  if(g.dorm.escapedSlots.length)return finishRound(g,"won");
  return false;
}
export function finishDormEscape(g,p,id){
  if(!routes.includes(id)||!available(g,id)||!done(g,id)||
     !p||p.eliminated||p.downed||p.adrenalinePending||p.hidden||p.camera!=null)return false;
  const at=target(g,id);
  if(p.floor!==at.floor||distance(p,at)>1.85||!sight(p,at,g))return false;
  return finishIndividualEscape(g,p,id);
}
export function complete(g,id,zone,p){
  // Final exits cannot be completed by a puzzle or a fabricated completion request.
  if(routes.includes(id)||!available(g,id)||done(g,id))return false;
  const d=g.dorm;
  if(id==="breaker"){
    if(!Number.isInteger(zone)||zone<0||zone>5||!(dormPowerMask(d)&(1<<zone))||d.power&(1<<zone))return false;
    d.power|=1<<zone;d.spares--;g.installed++;
    d.done.push("zone"+zone);
  }else{
    d.done.push(id);
    if(tasks[id].supply)d.spares+=2;
    if(id.startsWith("bell"))g.rung++;
  }
  const station=target(g,id);
  if(station)publishQuestCompletion(g,station);
  g.stage=done(g,"report")?"exit":done(g,"tape")?"radio":done(g,"unlock")?"case":allBells(g)?"key":
    done(g,"footage")&&done(g,"roll")&&done(g,"photo")?"bells":d.power&1?"evidence":"search";
  return true;
}
