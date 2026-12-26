import {escapePlans,escapeTasks,ESCAPE_WAIT_SECONDS} from "./hospital.js";
import {levelName} from "./hospital-plan.js";

// One read-only projection for journal and HUD. Route progress comes from
// authoritative host state. None of this changes the actual exit rules.
export function hospitalRouteStatus(h){
 if(!h)return [];
 const tasks=escapeTasks(h);
 return escapePlans.map((plan,route)=>{
  const total=plan.prep.length,progress=Math.min(total,Math.max(0,h.routeProgress?.[route]||0));
  const ready=h.routeReadyAt?.[route];
  const wait=ready==null?null:Math.max(0,Math.ceil(ready-(h.liftClock||0)));
  const t=tasks.find(q=>q.route===route)??plan.exit;
  const phase=progress<total?"prepare":wait==null?"open":wait>0?"waiting":"ready";
  const title=plan.name;
  const state=phase==="prepare"?progress+"/"+total+" · "+t.title:
   phase==="open"?"เตรียมครบ · กดเปิดทางหนี ("+ESCAPE_WAIT_SECONDS+" วิ)":
   phase==="waiting"?"รอเปิดทางหนี "+wait+" วิ":"พร้อมหนี · กดใช้ที่ทางออก";
  return {route,title,progress,total,phase,wait,location:levelName(t.floor)+" · "+t.name,state};
 });
}
export function hospitalRouteNotice(previous,current){
 if(!Array.isArray(previous)||!Array.isArray(current))return "";
 for(const now of current){
  const before=previous.find(x=>x.route===now.route);
  if(!before)continue;
  if(now.phase==="ready"&&before.phase==="waiting")return now.title+" · พร้อมหนีแล้ว";
  if(now.phase==="waiting"&&before.phase!=="waiting")return now.title+" · รอเปิดทางหนี "+now.wait+" วิ";
  if(now.phase==="open"&&before.phase==="prepare")return now.title+" · เตรียมครบ ไปจุดทางออก";
  if(now.progress>before.progress)return now.title+" · เตรียม "+now.progress+"/"+now.total+" · ดูสมุด M";
 }
 return "";
}
export function hospitalActiveExit(h){
 const routes=hospitalRouteStatus(h);
 return routes.find(r=>r.phase==="ready")??routes.find(r=>r.phase==="waiting")??null;
}
