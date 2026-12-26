// Compact on-screen objective only; the journal retains the complete hint.
import { pendingClue } from "./investigation.js";
export function compactMission(game,player,task){
 const clue=pendingClue(game);
 if(clue&&(task.target===clue.room||task.target==="stairs")){
  const floor=Math.floor(clue.room/100);
  return {title:"เบาะแส "+(clue.index+1)+"/"+clue.total,hint:"ชั้น "+floor+" · ห้อง "+clue.room+(player.floor!==floor?" · บันได":"")};
 }
 return {title:task.title.replace(/^\d{2}\s+/,"").replace(/\s+\/\s+/g,"/"),
  hint:task.hint.replace(/^ค้นชั้น/,"ชั้น").replace(" · บันไดหลัก A หรือหนีไฟ B"," · บันได").replace(" · บันไดหลัก A"," · บันได")
    .replace(" · ใส่ทีละชิ้น","").replace("ใช้ลำดับจากบันทึก · ","ตามบันทึก · ").replace("เปิดตามลำดับแรงดันจากบันทึก: ","ตามบันทึก: ")
    .replace("ชั้น 2 · ดูจุดสีฟ้าบนแผนที่","ชั้น 2 · แผนที่").replace("ชั้น 3 · ดูจุดสีฟ้าบนแผนที่","ชั้น 3 · แผนที่")
    .replace("ประตูดาว · ใต้ปีก B ชั้น 2","ประตูดาว · ชั้น 2B").replace("เปิดปั๊มที่ทางเชื่อมเหนือ","ปั๊มทางเหนือ").replace("ไขกล่องบนโต๊ะห้อง 312","ห้อง 312")};
}
