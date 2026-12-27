// The opening display never grants time or ownership. It uses only the latest
// authoritative projection (and therefore also works for a remote survivor).
import {exitWorkRate} from "./exit-work-rate.js";
export const EXIT_SECONDS = 50;
const dorm = {
  front:{name:"ประตูหน้า",action:"กำลังงัดกลอนเหล็ก",steps:["สอดชะแลงเข้าช่องประตู","ออกแรงงัดกลอน","กลอนเริ่มบิด","งัดกลอนจนหลุดและผลักประตู"]},
  rear:{name:"รั้วหลัง",action:"กำลังตัดโซ่คล้องประตู",steps:["จัดตำแหน่งคีมตัดโซ่","ออกแรงตัดข้อโซ่","ข้อโซ่กำลังเสียรูป","ตัดโซ่ให้ขาดและเปิดรั้ว"]},
  fire:{name:"หนีไฟดาดฟ้า",action:"กำลังหมุนกลอนฉุกเฉิน",steps:["ปลดฝาครอบกลไก","ออกแรงหมุนกลอนขึ้นสนิม","กลไกเริ่มขยับ","ปลดล็อกและผลักประตูหนีไฟ"]}
};
const hospital = {
  0:{name:"ประตูหน้า",action:"กำลังแก้ระบบคีย์การ์ด",steps:["แตะคีย์การ์ด ระบบไม่ตอบรับ","ลองกดรหัสและแตะการ์ดใหม่","รีเซ็ตแผงควบคุม","อ่านคีย์การ์ดและเลื่อนประตูเปิด"]},
  1:{name:"ทางออกฉุกเฉิน",action:"กำลังเคลื่อนย้ายสิ่งกีดขวาง",steps:["ปลดเบรกรถเข็น","ลากเตียงผู้ป่วยออก","ผลักตู้ที่ขวางประตู","ปลดสลักและเปิดประตูฉุกเฉิน"]},
  2:{name:"ลานจอดรถ",action:"กำลังดึงโซ่ยกประตูเหล็ก",steps:["ปลดระบบล็อกมอเตอร์","ดึงโซ่ยกประตูขึ้น","ยกประตูขึ้นต่อเนื่อง","ยกให้สูงพอลอดออกได้"]},
  3:{name:"เฮลิคอปเตอร์",action:"กำลังติดต่อหน่วยกู้ภัย",steps:["เปิดวิทยุและค้นหาคลื่น","ติดต่อหน่วยกู้ภัย","แจ้งพิกัดและยืนยันตำแหน่ง","จุดพลุส่งสัญญาณเรียกเฮลิคอปเตอร์"]}
};
export const exitRouteInfo=(game,id)=> (game?.hospital?hospital:game?.dorm?dorm:{})[String(id)]||null;
export function exitProgress(game,id){
  const raw=game?.exitOpenings?.[String(id)]??game?.hospital?.exitOpenings?.[String(id)]??game?.dorm?.exitOpenings?.[String(id)];
  const open=raw?.open===true;
  const elapsed=open?EXIT_SECONDS:Math.max(0,Math.min(EXIT_SECONDS,Number.isFinite(raw?.elapsed)?raw.elapsed:0));
  return {open,elapsed,owner:raw?.owner??null,seconds:open?EXIT_SECONDS:Math.min(EXIT_SECONDS-1,Math.floor(elapsed+1e-6)),percent:open?100:Math.min(99,Math.floor(elapsed/EXIT_SECONDS*100+1e-6))};
}
export const exitStateText=(game,id)=>{
  const info=exitRouteInfo(game,id),p=exitProgress(game,id);
  if(!info)return "";
  if(p.open)return "เปิดแล้ว · หนีได้";
  const spent=p.seconds+" / "+EXIT_SECONDS+" วิ · "+p.percent+"%";
  if(p.owner!=null)return (game?.players?.[p.owner]?.name||"เพื่อน")+" "+info.action+" · "+spent;
  return p.elapsed>0?"พักงาน · "+spent+" · ทำต่อได้":"พร้อมเริ่มเปิด · "+EXIT_SECONDS+" วิ";
};
export function exitWorkView(game,p){
  if(!game||game.result||!p?.exitPose||p.eliminated||p.escaped||p.downed||p.hidden||p.transit)return null;
  const id=p.exitPose.id,info=exitRouteInfo(game,id);
  if(!info)return null;
  const state=exitProgress(game,id);
  // The own pose and shared opening are synchronized by the host. Do not
  // interpolate or accumulate elapsed here; no progress while offline.
  const owner=state.owner;
  if(state.open||owner==null)return null;
  const phase=Math.min(3,Math.floor(state.elapsed/(EXIT_SECONDS/4)));
  const rate=exitWorkRate(p),remaining=Math.ceil((EXIT_SECONDS-state.elapsed)/rate-1e-6);
  return {id,...info,...state,phase,step:info.steps[phase],rate,remaining};
}
export function createExitHUD(doc,cancel){
  const card=doc.getElementById("exitOpening"),button=doc.getElementById("exitCancel");
  const $=id=>doc.getElementById(id),put=(id,text)=>{const el=$(id);if(el.textContent!==text)el.textContent=text;};
  let current=null;
  button.onpointerdown=e=>{
    if(e.pointerType==="mouse"&&e.button!==0)return;
    e.preventDefault();if(current)cancel();
  };
  button.onclick=e=>{if(e.detail===0&&current)cancel();};
  function update(game,p,allowed=true){
    const v=allowed?exitWorkView(game,p):null;
    current=v;card.hidden=!v;
    doc.getElementById("hud").classList.toggle("exitOpening",!!v);
    if(!v)return false;
    put("exitAction",v.action);put("exitPhase",v.step);
    put("exitElapsed",v.seconds+" / "+EXIT_SECONDS+" วิ");
    put("exitPercent","ความคืบหน้า "+v.percent+"% · บันทึกแล้ว"+(v.rate>1?" · ช่างไฟ +25% · เหลือ "+v.remaining+" วิ":""));
    const meter=$("exitMeter");
    if(meter.value!==v.elapsed)meter.value=v.elapsed;
    const label="ยกเลิกการเปิด "+v.name+" · E หรือ Escape";
    if(button.getAttribute("aria-label")!==label)button.setAttribute("aria-label",label);
    return true;
  }
  return {update,hide:()=>update(null,null,false),get open(){return !!current;}};
}
