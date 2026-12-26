// Narrative investigation checkpoints. The stage sequence, map and unique
// quest items remain authoritative. Every document must be discovered at
// its real room; only the current clue is actionable.
const fieldwork = Object.freeze({
  bells:[
    [301,"สมุดเวรยาม","บันทึกชี้ว่าพยาบาลเก็บแผ่นลำดับกริ่งฉบับแรกไว้ชั้นสอง"],
    [208,"ใบแจ้งเหตุพยาบาล","ลำดับแรกถูกเขียนไว้ อีกแผ่นอยู่กับเวรตรวจทางเดินปีก B ชั้นสาม"],
    [309,"สมุดตรวจหอ","พบลำดับที่สอง ส่วนลำดับสุดท้ายแม่บ้านฝากไว้ห้องพักชั้นสอง"],
    [204,"บันทึกแม่บ้าน","พบลำดับสุดท้าย ต่อไปกดกริ่งตามลำดับที่รวบรวมได้"],
  ],
  key:[
    [311,"รายการยืมกุญแจ","กุญแจห้อง 312 ถูกส่งไปตรวจที่ปีก A ชั้นสอง"],
    [202,"ใบรับกุญแจ","พบรหัสตู้เก็บกุญแจ แต่อีกสำเนาอยู่บนชั้นสาม"],
    [306,"ใบส่งมอบกุญแจ","ระบุห้องที่เก็บกุญแจสำรองไว้จริงแล้ว"],
  ],
  evidence:[
    [211,"ทะเบียนภาพกล้อง","ฟิล์มถูกนำออกจากห้องกล้อง ต้องค้นบันทึกคนขนย้าย"],
    [303,"บันทึกอพยพ","คนขนย้ายลงบันไดหลักและฝากเอกสารไว้ปีก A ชั้นสอง"],
    [206,"ใบส่งหลักฐาน","ระบุชุดหลักฐานที่ถูกแยกไว้ สำเนาการย้ายอีกใบอยู่ปีก B ชั้นสาม"],
    [307,"รายงานเหตุการณ์","รวบรวมตำแหน่งสมุดเวรและฟิล์มครบแล้ว"],
  ],
  water:[
    [203,"แผนผังท่อ","วาล์วทั้งสองอยู่คนละปีก แต่ต้องเปิดตามลำดับแรงดัน"],
    [310,"คู่มือปั๊มเก่า","ระบุว่าต้องเปิดด้านแรงดันต่ำก่อน ตรวจเกจยืนยันที่ชั้นสอง"],
    [209,"ใบอ่านเกจ","ทราบลำดับวาล์วแล้ว เปิดตามลำดับก่อนเดินปั๊ม"],
  ],
});
export const SOLO_CLUE_TOTAL=8;
export const COMPACT_CLUE_TOTAL=10;
export const STANDARD_CLUE_TOTAL=12;
export const CLUE_TOTAL=Object.values(fieldwork).reduce((sum,list)=>sum+list.length,0);
const compactRoutes={bells:[0,1,3],key:[0,2],evidence:[0,1,3],water:[0,2]};
const soloRoutes={bells:[0,3],key:[0,2],evidence:[0,3],water:[0,2]};
const standardRoutes={bells:[0,1,3],key:[0,1,2],evidence:[0,1,3],water:[0,1,2]};
function route(game,stage){
  if(game.archiveMode&&stage==="bells")return [];
  const size=game.investigation?.teamSize;
  const selection=size===1?soloRoutes:size===2?compactRoutes:size===3?standardRoutes:null;
  return selection?.[stage]?.map(i=>fieldwork[stage][i])??fieldwork[stage];
}
export function createInvestigation(teamSize=4) {
  return {teamSize,progress:Object.fromEntries(Object.keys(fieldwork).map(stage=>[stage,0])), records:[]};
}
export function pendingClue(game){
  const list=route(game,game.stage),i=game.investigation?.progress[game.stage];
  if(!list||!Number.isInteger(i)||!list[i])return null;
  const [room,title,text]=list[i];
  return {room,title,text,index:i,total:list.length,stage:game.stage};
}
export function readClue(game,clue){
  const current=pendingClue(game);
  if(!current||current.stage!==clue.stage||current.index!==clue.index||current.room!==clue.room)return false;
  game.investigation.progress[current.stage]++;
  game.investigation.records.push(current);
  return true;
}
export function valveOrder(game){
  if(!game.investigation)return null;
  // The order is derived from the first bell (known by the time the
  // pressure record is found), rather than depending on frame timing.
  return game.order[0]%2===0?[205,212]:[212,205];
}
export function nextValve(game){
  return valveOrder(game)?.find(n=>!game.water[n===205?0:1])??null;
}
export function clueText(game,clue) {
  let detail=clue.text;
  if(game.investigation?.teamSize<4&&clue.index<clue.total-1)detail=clue.title+" · พบเบาะแสว่ามีเอกสารต่อที่ห้อง "+route(game,clue.stage)[clue.index+1][0];
  if(clue.stage==="bells"&&clue.index<clue.total-1)detail+=" · ลำดับที่ "+(clue.index+1)+" คือ "+game.order[clue.index];
  if(clue.stage==="bells"&&clue.index===clue.total-1)detail+=" · "+game.order.join(" → ");
  if(clue.stage==="key"&&clue.index===clue.total-1)detail+=" · ห้อง "+game.keyRoom;
  if(clue.stage==="evidence"&&clue.index===clue.total-1)detail+=" · สมุดเวร "+game.evidenceRooms[0]+" / ฟิล์ม "+game.evidenceRooms[1];
  if(clue.stage==="water"&&clue.index===clue.total-1)detail+=" · "+valveOrder(game).join(" → ");
  return detail;
}
export function huntPressure(game){
  // Escalation is public phase based, never an omniscient target or
  // artificial extra catch. The real player ghost keeps its own controls.
  if(!game.investigation)return 0;
  const phase=({search:0,bells:.025,key:.045,case:.045,radio:.065,evidence:.085,fax:.085,water:.105,pump:.12,exit:.14})[game.stage]||0;
  const size=game.investigation.teamSize;
  // A lone survivor cannot share torches, shields or rescue duties.
  // Ease the AI ghost slightly while retaining a rising threat curve.
  return size===1?-.12+phase*.65:size===2?phase*.65:phase;
}
