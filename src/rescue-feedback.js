// Only the local presentation observes these transitions. The host has
// already applied the capture penalty when the player first went down.
export function rescueFeedback(previous,next,lives,maxLives,penalty){
 if(!previous||!next||previous.ghost||next.ghost)return null;
 if(!previous.downed&&next.downed)return {kind:"down",text:"ล้มแล้ว · หักเวลา "+penalty+" วิ"};
 if(previous.downed&&!next.downed){
  if(next.hits>previous.hits)return {kind:"expired",text:lives?"ช่วยไม่ทัน · เหลือ "+lives+"/"+maxLives+" หัวใจ":"ช่วยไม่ทัน · หมดหัวใจ"};
  return {kind:"saved",text:"ลุกแล้ว · รีบออกจากจุดเดิม"};
 }
 return null;
}
