// Compact on-screen objective only; the journal retains the complete hint.
import { pendingClue } from "./investigation.js";
import { beamCanStun, RULES } from "./game.js";
export function compactMission(game,player,task){
 const clue=pendingClue(game);
 if(clue&&task.title.startsWith("ตรวจเบาะแส ")&&(task.target===clue.room||task.target==="stairs")){
  const floor=Math.floor(clue.room/100);
  return {title:"เบาะแส "+clue.index+"/"+clue.total,hint:"ชั้น "+floor+" · ห้อง "+clue.room+(player.floor!==floor?" · บันได":"")};
 }
 return {title:task.title.replace(/^\d{2}\s+/,"").replace(/\s+\/\s+/g,"/"),
  hint:task.hint.replace(/^ค้นชั้น/,"ชั้น").replace(" · บันไดหลัก A หรือหนีไฟ B"," · บันได").replace(" · บันไดหลัก A"," · บันได")
    .replace(" · ใส่ทีละชิ้น","").replace("ใช้ลำดับจากบันทึก · ","ตามบันทึก · ").replace("เปิดตามลำดับแรงดันจากบันทึก: ","ตามบันทึก: ")
    .replace("ชั้น 2 · ดูจุดสีฟ้าบนแผนที่","ชั้น 2 · แผนที่").replace("ชั้น 3 · ดูจุดสีฟ้าบนแผนที่","ชั้น 3 · แผนที่")
    .replace("ประตูดาว · ใต้ปีก B ชั้น 2","ประตูดาว · ชั้น 2B").replace("เปิดปั๊มที่ทางเชื่อมเหนือ","ปั๊มทางเหนือ").replace("ไขกล่องบนโต๊ะห้อง 312","ห้อง 312")};
}

// The ghost being stopped is public status, but the extra battery drain
// applies only to a survivor actually aiming a charged beam at the ghost.
export function beamStatus(game,player,hunting=false){
 const g=game.ghost;
 if(g.frozen){
   if(hunting)return "ถูกไฟฉายหยุด";
   if(player&&beamCanStun(game,player))return "ไฟฉายคุณหยุดผี · แบต "+Number(RULES.flashlightGhostDrain.toFixed(2))+"/วิ";
   if(Object.values(game.players).some(p=>p!==player&&beamCanStun(game,p)))return "เพื่อนหยุดผีด้วยไฟฉาย";
   return "ผีถูกไฟฉายหยุด";
 }
 const charge=hunting?g.beamCharge:g.secondary?player?.partnerCharge:player?.beamCharge;
 if(charge>0&&(hunting||beamCanStun(game,player)))return (hunting?"ระวังแสง ":"กำลังส่อง ")+charge.toFixed(1)+"/"+RULES.flashlightCharge+" วิ";
 return "";
}
