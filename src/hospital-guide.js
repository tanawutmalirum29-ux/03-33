import {hospitalEscapePlans,escapeTasks,hospitalCaseComplete,hospitalCaseProgress} from "./hospital.js";
import {levelName,hospitalStationLabel} from "./hospital-plan.js";
import {EXIT_SECONDS,exitProgress,exitStateText} from "./exit-ui.js";

// Read-only projection of authoritative route progress for journal and HUD.
// Accept the full world for online owner names, or the historic hospital
// substate where no player identity accompanies the projection.
export function hospitalRouteStatus(world){
 const h=world?.hospital??world;
 if(!h)return [];
 const game=world?.hospital?world:{hospital:h,exitOpenings:h.exitOpenings};
 const tasks=escapeTasks(h),unlocked=hospitalCaseComplete(h),core=hospitalCaseProgress(h);
 return hospitalEscapePlans(h).map((plan,route)=>{
  const total=plan.prep.length,progress=Math.min(total,Math.max(0,h.routeProgress?.[route]||0));
  const opening=exitProgress(game,route);
  const t=tasks.find(q=>q.route===route)??plan.exit;
  const phase=!unlocked?"locked":progress<total?"prepare":opening.open?"ready":opening.owner!=null?"working":opening.elapsed>0?"paused":"open";
  const state=phase==="locked"?"ล็อก · ภารกิจหลัก "+core.done+"/"+core.total:phase==="prepare"?progress+"/"+total+" · "+t.title:
   phase==="open"?"เตรียมครบ · กดลงมือเปิด "+EXIT_SECONDS+" วิ":
   exitStateText(game,route);
  return {route,title:plan.name,progress:unlocked?progress:0,total,phase,elapsedSeconds:opening.seconds,percent:opening.percent,owner:opening.owner,
   location:unlocked?levelName(t.floor)+" · "+hospitalStationLabel(t):"ภารกิจหลักยังไม่ครบ",
   destination:unlocked?levelName(plan.exit.floor)+" · "+plan.exit.name:null,state};
 });
}
export function hospitalRouteNotice(previous,current){
 if(!Array.isArray(previous)||!Array.isArray(current))return "";
 if(previous.some(r=>r.phase==="locked")&&current.every(r=>r.phase!=="locked"))return "ภารกิจหลักครบ · เลือกเตรียมทางหนีทั้ง "+current.length;
 for(const now of current){
  const before=previous.find(x=>x.route===now.route);
  if(!before)continue;
  if(now.phase==="ready"&&before.phase!=="ready")return now.title+" · พร้อมหนีแล้ว";
  if(now.phase==="open"&&before.phase==="prepare")return now.title+" · เตรียมครบ ไปจุดทางออก";
  if(now.progress>before.progress)return now.title+" · เตรียม "+now.progress+"/"+now.total+" · ดูสมุด M";
 }
 return "";
}
export function hospitalActiveExit(world){
 const routes=hospitalRouteStatus(world);
 return routes.find(r=>r.phase==="ready")??routes.find(r=>r.phase==="working")??routes.find(r=>r.phase==="paused")??null;
}
