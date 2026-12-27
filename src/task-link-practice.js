import {characterName} from "./character-names.js";
// Training-only operator actions. Core link authority and map adapters own
// actual task commits, failure, cooldowns, and recipient privacy. This layer
// deliberately accepts only station IDs and bounded operations. It is never
// reachable through the WebRTC input sanitizer.
import {practiceSandbox} from './practice-authority.js';
import {linkStation,practiceAdvanceLinkSource,practiceResetLinkStation} from './task-link-stations.js';
import {taskLinkPracticeView,taskLinkHunterView,handleTaskLinkInput,tickTaskLinkDetach,tickTaskLinks,resetTaskLinkPractice} from './task-link.js';
import {hunters} from './hunters.js';
import {actorDistance,actorSight,distance,sight} from './floor.js';
import {HUNTER_VISUAL_RANGE} from './hunter-vision-range.js';

const ok=(text,extra={})=>({ok:true,text,...extra}),bad=text=>({ok:false,text});
const selectedEngineer=(g)=>{
 const row=Object.entries(g?.players||{}).find(([id,p])=>id==='0'&&p.job==='engineer')||Object.entries(g?.players||{}).find(([,p])=>p.job==='engineer'&&!p.eliminated&&!p.downed);
 return row?{slot:Number(row[0]),actor:row[1]}:null;
};
const idOf=e=>typeof e==='string'?e:e?.id;
const sourceOf=l=>idOf(l?.source??l?.sourceId),targetOf=l=>idOf(l?.destination??l?.target??l?.targetId);
const activeHunter=g=>hunters(g).find(h=>h.slot===0&&h.active&&h.hearts!==0&&!h.practiceAbsent)||hunters(g).find(h=>h.active&&h.hearts!==0&&!h.practiceAbsent);
const usable=(s,source=false)=>s&&s.unlocked&&!s.done&&(source?s.sourceSupported&&!s.started&&s.owner==null:s.supported);
function auditRecipient(g,h){
 // Real network projection for a human-controlled hunter; bots are given
 // the corresponding role projection by core (slot may be null). Do not
 // inspect raw host link state as if it were the hunter's view.
 const v=taskLinkHunterView(g,h),raw=JSON.stringify(v??{}),endpoints=v?.endpoints||[];
 // The hunter sees standing actors over low scenery. Keep the separate
 // range, same-floor, endpoint identity and hidden-link checks below.
 const localOnly=endpoints.every(e=>{const st=linkStation(g,e.id);return st&&e.floor===h.floor&&st.floor===e.floor&&Math.hypot(st.x-e.x,st.z-e.z)<.001&&actorDistance(g,h,st)<=HUNTER_VISUAL_RANGE&&actorSight(g,h,st);});
 return {hunter:h.type,actor:h.slot??'AI',ok:localOnly&&!v?.links?.length&&!v?.stations?.length&&!v?.active&&!/"(sourceId|targetId|destination|source|target|linkId)"\s*:/.test(raw),endpoints:endpoints.map(e=>({id:e.id,x:e.x,z:e.z,floor:e.floor}))};
}
export function engineerPracticeView(game){
 const cap=practiceSandbox(game);if(!cap)return null;
 const row=selectedEngineer(game),slot=row?.slot;
 const data=taskLinkPracticeView(game,slot??0);if(!data)return null;
 return {...data,engineerSlot:slot,engineerName:row?.actor.name,hasEngineer:!!row,canAddEngineer:Object.keys(game.players).length<8,showAll:!!cap.taskLinkShowAll,shockRemaining:Math.max(0,row?.actor.taskLinkShockRemaining||row?.actor.taskLinkShock||row?.actor.taskLinkQuestLock||0),practiceEvents:cap.taskLinkPracticeEvents||[],audit:cap.taskLinkAudit||null};
}
export function applyTaskLinkPracticeCommand(game,command,{localHost=false,slot=0,moveActor,addEngineer}={}){
 const cap=practiceSandbox(game);if(!cap||localHost!==true||slot!==0||game.result||!command||typeof command!=='object'||command.action!=='taskLink')return bad('ใช้ได้เฉพาะห้องฝึกในเครื่อง');
 const op=command.operation,row=selectedEngineer(game),actor=row?.actor;const view=engineerPracticeView(game);
 // Trusted rehearsal commands use the exact same validated core path as
 // bots, not a fabricated progress packet from a player.
 const trusted=(p,input)=>handleTaskLinkInput(game,p,{...input,seq:((view?.seq||0)+1)},{bot:true});
 const record=text=>{cap.taskLinkPracticeEvents=[...(cap.taskLinkPracticeEvents||[]),{event:text,time:Math.round((game.team?.time||game.elapsedPlay||0)*100)/100}].slice(-32);return text;};
 if(op==='addEngineer')return typeof addEngineer==='function'?addEngineer():bad('เพิ่มบอทไม่ได้');
 if(op==='showAll'){cap.taskLinkShowAll=!cap.taskLinkShowAll;return ok(cap.taskLinkShowAll?'แสดงรายการสายทั้งหมด':'ซ่อนรายการสายทั้งหมด');}
 if(op==='copied')return ok('คัดลอกรายงานห้องฝึกแล้ว');
 if(op==='audit'){
  const rows=hunters(game).filter(g=>!g.practiceAbsent).map(h=>auditRecipient(game,h));cap.taskLinkAudit=rows;
  const passed=rows.length>0&&rows.every(r=>r.ok);record(passed?'ตรวจข้อมูลผู้ล่า: ไม่พบพิกัดสาย/อีกฝั่ง':'ตรวจข้อมูลผู้ล่า: ต้องตรวจเพิ่มเติม');return passed?ok('ผ่าน · ผีไม่รับข้อมูลสายยาวหรือเครื่องอีกฝั่ง'):bad('ตรวจไม่ผ่านหรือไม่มีผู้ล่า');
 }
 if(!actor||actor.eliminated||actor.downed)return bad("ต้องมี "+characterName("engineer")+" ที่ยังเล่นอยู่");
 const active=view?.active,source=sourceOf(active),destination=targetOf(active);
 const station=id=>typeof id==='string'&&id.length<=160?linkStation(game,id):null;
 const present=(p,s,range)=>p?.floor===s?.floor&&distance(p,s)<=range&&sight(p,s,game);
 const move=(p,s,range)=>!!s&&(present(p,s,range)||!!moveActor?.(p,s,range));
 switch(op){
  case 'link':{
   if(active)return bad('มีสายกำลังเชื่อมอยู่');
   const a=station(command.source),b=station(command.destination);
   if(!usable(a,true)||!usable(b)||a.id===b.id)return bad('เลือกต้นทางที่ยังไม่เริ่มและปลายทางพร้อมใช้งาน');
   if(!move(actor,a,1.45))return bad('ไม่พบจุดทำงานจริงข้างต้นทาง');
   const result=trusted(actor,{action:'create',sourceId:a.id,targetId:b.id});return result?.ok?ok(record('เชื่อม '+(a.title||a.id)+' → '+(b.title||b.id)),{selfChanged:row.slot===0}):bad(result?.reason||'เชื่อมไม่ได้ตามเงื่อนไขจริง');
  }
  case 'cancel':{
   if(!active)return bad('ไม่มีสายให้ยกเลิก');const r=trusted(actor,{action:'cancel'});return r?.ok?ok(record(characterName("engineer")+" ยกเลิกสาย")):bad(r?.reason||'ยกเลิกไม่ได้');
  }
  case 'gotoStation':case 'prepareStation':{
   const a=station(command.station);if(!a||a.done||!a.unlocked)return bad('เครื่องยังล็อกหรือสำเร็จแล้ว');
   if(op==='prepareStation'&&active)return bad('ยกเลิกสายก่อนเตรียมภารกิจอื่น');
   if(!move(actor,a,1.45))return bad('ไม่พบจุดทำงานจริงข้างเครื่อง');
   if(op==='gotoStation')return ok('วาร์ปไปเครื่องจริงแล้ว',{selfChanged:row.slot===0});
   const r=practiceAdvanceLinkSource(game,a.id,row.slot,1);tickTaskLinks(game,0);return r===true||r?.ok?ok(record('ทำขั้นจริงของภารกิจเตรียมฝึกสำเร็จ'),{selfChanged:row.slot===0}):bad('ภารกิจนี้ต้องลงมือเอง · ไปเครื่องและใช้ไอเทมตามจริง');
  }
  case 'advance':{
   if(!active||![.5,1].includes(command.threshold))return bad('ต้องเชื่อมสายก่อน');const a=station(source);
   if(!move(actor,a,1.45))return bad('ไม่พบจุดทำงานจริงข้างต้นทาง');
   const r=practiceAdvanceLinkSource(game,source,row.slot,command.threshold);tickTaskLinks(game,0);
   return (r===true||r?.ok)?ok(record('จำลองผ่านขั้นจริง '+Math.round(command.threshold*100)+'%'),{selfChanged:row.slot===0}):bad(r?.reason||'ต้นทางยังทำไม่ได้ตามกติกา');
  }
  case 'detach':case 'shock':{
   if(!active)return bad('ต้องเชื่อมสายก่อน');let id=op==='shock'||command.end==='source'?source:command.end==='destination'?destination:null;
   const a=station(id),from=station(source),h=activeHunter(game);if(!a||!from||!h)return bad('ต้องมีเครื่องที่เชื่อมและผู้ล่าจริง');
   if(op==='shock'){
    if(!move(actor,from,1.45))return bad('ไม่พบจุดทำงานจริงข้างต้นทาง');
    const r=practiceAdvanceLinkSource(game,source,row.slot,0);if(!(r===true||r?.ok))return bad(r?.reason||'เริ่มมินิเกมจริงไม่ได้');
   }
   if(!move(h,a,1.45))return bad('ไม่พบจุดปลดสายจริงข้างเครื่อง');
   const r=trusted(h,{action:'detach',endpointId:id});if(!r?.ok)return bad(r?.reason||'ปลดสายไม่ได้ตามเงื่อนไขจริง');
   tickTaskLinkDetach(game,h,.8,null);tickTaskLinks(game,0);
   const remaining=engineerPracticeView(game)?.active;
   if(remaining)return bad('ยังปลดไม่สำเร็จ · ตรวจสถานะผี');
   return ok(record(op==='shock'?"จำลองปลดสายขณะ "+characterName("engineer")+" ทำงานจริง":'จำลองปลดสายที่ '+(a.title||id)),{selfChanged:h.slot===0||op==='shock'&&row.slot===0});
  }
  case 'resetCooldown':return resetTaskLinkPractice(game,row.slot,{what:'cooldown'}).ok?ok(record('รีเซ็ตคูลดาวน์')):bad('รีเซ็ตไม่สำเร็จ');
  case 'resetBlocks':return resetTaskLinkPractice(game,row.slot,{what:'blocks'}).ok?ok(record('รีเซ็ตเวลาปิดกั้นเครื่อง')):bad('รีเซ็ตไม่สำเร็จ');
  case 'resetTask':{
   const a=station(command.station);if(!a)return bad('ยังไม่ได้เลือกเครื่อง');
   // Do not rewind a completed story node or fabricate consumed items.
   // Resetting a currently linked checkpoint must first end its entitlement.
   if(a.done)return bad('ภารกิจสำเร็จแล้ว · ใช้เริ่มฝึกใหม่เพื่อทดสอบอีกครั้ง');
   const involved=(view?.links||[]).find(l=>sourceOf(l)===a.id||targetOf(l)===a.id);
   if(involved){const owner=Number(involved.owner??involved.slot??involved.engineerSlot??row.slot);if(!resetTaskLinkPractice(game,owner,{what:'links',station:a.id}).ok)return bad('ยกเลิกสายเดิมก่อนรีเซ็ต');}
   const r=practiceResetLinkStation(game,a.id);return (r===true||r?.ok)?ok(record('รีเซ็ตขั้นตอนจริงของ '+(a.title||a.id))):bad(r?.reason||'เครื่องยังไม่เริ่มหรือไม่รองรับการรีเซ็ต');
  }
  default:return bad('คำสั่งฝึกเชื่อมประสานไม่ถูกต้อง');
 }
}
