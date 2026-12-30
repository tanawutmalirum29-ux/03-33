// Local presentation reflects confirmed rescue transitions without a clock charge.
export function rescueFeedback(previous,next,lives,maxLives,selfAvailable=false){
 if(!previous||!next||previous.ghost||next.ghost)return null;
 if(!previous.downed&&next.downed)return {kind:"down",text:selfAvailable?"ล้มแล้ว · ชุบตัวเองหรือขอเพื่อนช่วย":"ล้มแล้ว · รอเพื่อนช่วย"};
 if(previous.downed&&!next.downed){
  if(next.hits>previous.hits)return {kind:"expired",text:lives?"ช่วยไม่ทัน · เหลือ "+lives+"/"+maxLives+" หัวใจ":"ช่วยไม่ทัน · หมดหัวใจ"};
  return {kind:"saved",text:"ลุกแล้ว · รีบออกจากจุดเดิม"};
 }
 return null;
}
