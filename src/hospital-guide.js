import {hospitalEscapePlans,escapeTasks,hospitalCaseComplete,caseTotal,escapeClockWait} from "./hospital.js";
import {levelName,hospitalStationLabel} from "./hospital-plan.js";

// One read-only projection for journal and HUD. Route progress comes from
// authoritative host state. None of this changes the actual exit rules.
export function hospitalRouteStatus(h){
 if(!h)return [];
 const tasks=escapeTasks(h),unlocked=hospitalCaseComplete(h);
 return hospitalEscapePlans(h).map((plan,route)=>{
  const total=plan.prep.length,progress=Math.min(total,Math.max(0,h.routeProgress?.[route]||0));
  const ready=h.routeReadyAt?.[route];
  const wait=ready==null?null:Math.max(0,Math.ceil(ready-(h.liftClock||0)));
  const t=tasks.find(q=>q.route===route)??plan.exit;
  const phase=!unlocked?"locked":progress<total?"prepare":wait==null?"open":wait>0?"waiting":escapeClockWait(h)>0?"timeLock":"ready";
  const title=plan.name;
  const state=phase==="locked"?"ล็อก · ภารกิจหลัก "+h.log.length+"/"+caseTotal(h):phase==="prepare"?progress+"/"+total+" · "+t.title:
   phase==="open"?"เตรียมครบ · กดเปิดทางหนี ("+plan.wait+" วิ)":
   phase==="waiting"?"รอเปิดทางหนี "+wait+" วิ":phase==="timeLock"?"ทางพร้อม · เวลาเล่นยังไม่ครบ 13:17 ("+escapeClockWait(h)+" วิ)":"พร้อมหนี · กดใช้ที่ทางออก";
  return {route,title,progress:unlocked?progress:0,total,phase,wait:unlocked?(phase==="timeLock"?escapeClockWait(h):wait):null,location:unlocked?levelName(t.floor)+" · "+hospitalStationLabel(t):"ภารกิจหลักยังไม่ครบ",destination:unlocked?levelName(plan.exit.floor)+" · "+plan.exit.name:null,state};
 });
}
export function hospitalRouteNotice(previous,current){
 if(!Array.isArray(previous)||!Array.isArray(current))return "";
 if(previous.some(r=>r.phase==="locked")&&current.every(r=>r.phase!=="locked"))return "ภารกิจหลักครบ · เปิดทางหนีทั้ง 4 แล้ว";
 for(const now of current){
  const before=previous.find(x=>x.route===now.route);
  if(!before)continue;
  if(now.phase==="ready"&&["waiting","timeLock"].includes(before.phase))return now.title+" · พร้อมหนีแล้ว";
  if(now.phase==="waiting"&&before.phase!=="waiting")return now.title+" · รอเปิดทางหนี "+now.wait+" วิ";
  if(now.phase==="open"&&before.phase==="prepare")return now.title+" · เตรียมครบ ไปจุดทางออก";
  if(now.progress>before.progress)return now.title+" · เตรียม "+now.progress+"/"+now.total+" · ดูสมุด M";
 }
 return "";
}
export function hospitalActiveExit(h){
 const routes=hospitalRouteStatus(h);
 return routes.find(r=>r.phase==="ready")??routes.find(r=>r.phase==="waiting")??routes.find(r=>r.phase==="timeLock")??null;
}
