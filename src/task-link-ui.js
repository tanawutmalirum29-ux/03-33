import {characterName} from "./character-names.js";
// Task Link presentation. No click or local countdown can complete a task.
// Each control sends only an intention; every displayed unit comes from the
// recipient's authoritative view. Stable DOM rows keep pointer targets and
// scroll position intact while the host updates task/lock data.
const ratio=n=>Math.max(0,Math.min(1,Number(n)||0));
const integer=n=>Math.max(0,Math.floor(Number(n)||0));
const percent=n=>Math.round(ratio(n)*100);
const seconds=n=>Math.max(0,Math.ceil(Number(n)||0));
const name=s=>String(s?.title||s?.name||s?.id||"ภารกิจ");
const slotEq=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const ownLink=(view,slot)=>view?.active||(view?.links||[]).find(l=>slotEq(l.owner,slot));
const targetReason=s=>{
 if(s.done)return "สำเร็จแล้ว";
 if(!s.unlocked)return "ล็อก · "+(s.reason||"ยังไม่ปลดล็อก");
 if(s.lockedFor>0)return "ถูกปิดกั้น "+seconds(s.lockedFor)+" วิ";
 if(s.linked)return "มีการเชื่อมอยู่แล้ว";
 if(!s.supported)return s.reason||"ไม่มีขั้นย่อยที่ส่งต่อได้";
 return "";
};
export function taskLinkTargetReason(station,sourceId){
 return station?.id===sourceId?"เครื่องต้นทาง":targetReason(station||{});
}
const titleReason=r=>String(r||"สิ้นสุด");
const endLabel=reason=>({
 sourceDone:"ต้นทางสำเร็จ",targetDone:"ปลายทางสำเร็จ",complete:"ภารกิจสำเร็จ",completed:"ต้นทางสำเร็จ","target-complete":"ปลายทางสำเร็จ",
 cancelled:"ยกเลิกการเชื่อม",cancel:"ยกเลิกการเชื่อม",detach:"ผู้ล่าปลดสาย",detached:"ผู้ล่าปลดสาย",
 cut:"ผู้ล่าปลดสาย",shock:"สายถูกปลด",invalid:"เครื่องใช้งานไม่ได้","station-lost":"เครื่องใช้งานไม่ได้",down:"การเชื่อมสิ้นสุด","owner-lost":characterName("engineer")+" ออกจากการเชื่อม",
 downed:"การเชื่อมสิ้นสุด",depart:"การเชื่อมสิ้นสุด",disconnect:"การเชื่อมสิ้นสุด",
})[reason]||(/^[a-zA-Z_-]+$/.test(titleReason(reason))?"การเชื่อมสิ้นสุด":titleReason(reason));
function text(node,value){value=String(value??"");if(node.textContent!==value)node.textContent=value;}
function visible(el,state){if(el.hidden===state)el.hidden=!state;}
function make(doc,tag,cls,label){const e=doc.createElement(tag);if(cls)e.className=cls;if(label!=null)e.textContent=label;return e;}
function button(doc,cls,label,fn){const e=make(doc,"button",cls,label);e.type="button";e.addEventListener("click",fn);return e;}
function meter(doc,label,max=1){const e=make(doc,"progress");e.max=max;e.setAttribute("aria-label",label);return e;}
function attach(doc,parent,tag,id,cls){
 const old=doc.getElementById(id);if(old)return old;
 const el=make(doc,tag,cls);el.id=id;el.hidden=true;parent.append(el);return el;
}
function stationCount(s){
 const total=integer(s.maxUnits??s.steps);
 // Stage is completed checkpoints, not the current partially-worked unit.
 const done=Math.min(total,integer(s.completedUnits??s.stage??((Number(s.earned)||0)+(Number(s.transferred)||0))));
 return total?done+"/"+total+" ส่วน":"—";
}
export function taskLinkDestinations(stations,sourceId){
 return stations.filter(s=>!s.done&&s.id!==sourceId).slice().sort((a,b)=>
  ratio(a.progress)-ratio(b.progress)||Number(!!targetReason(a))-Number(!!targetReason(b))||a.floor-b.floor||name(a).localeCompare(name(b),"th")||String(a.id).localeCompare(String(b.id)));
}
function sourceOf(view,actor){
 return (view?.stations||[]).filter(s=>s.sourceReady).slice().sort((a,b)=>
    Math.hypot(a.x-actor.x,a.z-actor.z)-Math.hypot(b.x-actor.x,b.z-actor.z)||String(a.id).localeCompare(String(b.id)))[0]||null;
}
export function taskLinkSource(view,actor){
 return actor&&actor.job==="engineer"&&!(view?.cooldown>0)&&!(view?.shock>0)?sourceOf(view,actor):null;
}
function assistanceInfo(link,slot,isSource){
 const source=link.source||{},target=link.target||{};
 const helped=integer(target.transferred??link.applied??link.transferred);
 const personal=target.ownEarned!=null;
 const earned=integer(personal?target.ownEarned:target.earned);
 return {
  sourcePercent:percent(link.progress??source.progress),sent:Math.min(2,integer(link.applied??link.transferred)),pending:Math.min(2,integer(link.pending)),
  count:stationCount(target),details:isSource?"ปลายทาง "+name(target)+" · "+stationCount(target):
   (personal?"คุณทำเอง ":"ทีมทำเอง ")+earned+" ส่วน · "+characterName("engineer")+" ช่วย "+helped+" ส่วน"
 };
}
// Keep a short grace after a pointer/keyboard release while its ordinary
// work packet travels to the host. Never submit a checkpoint through this
// sensor; it only asks the host to avoid superseding an in-flight gesture.
export function createTaskLinkInputGuard(doc,{now=()=>globalThis.performance?.now()??Date.now()}={}){
 const pointers=new Set(),keys=new Set();let until=-Infinity;
 const visiblePanel=()=>["questPanel","dormWork"].some(id=>{const panel=doc.getElementById(id);return panel&&!panel.hidden;});
 const interactive=e=>!!e.target?.closest?.("#questChoices,#questVisual,#workKeys,#workReadout");
 const tail=()=>{until=now()+300;};
 const down=e=>{if(visiblePanel()&&interactive(e)){pointers.add(e.pointerId);tail();}};
 const up=e=>{if(pointers.delete(e.pointerId))tail();};
 const keyDown=e=>{if(visiblePanel()&&/^(Digit[0-9]|Numpad[0-9]|Arrow(Left|Right|Up|Down)|Backspace|Enter|Space)$/.test(e.code)){keys.add(e.code);tail();}};
 const keyUp=e=>{if(keys.delete(e.code))tail();};
 function reset(){pointers.clear();keys.clear();until=-Infinity;}
 doc.addEventListener("pointerdown",down,true);
 for(const type of ["pointerup","pointercancel","lostpointercapture"])doc.addEventListener(type,up,true);
 doc.addEventListener("keydown",keyDown,true);doc.addEventListener("keyup",keyUp,true);
 doc.defaultView?.addEventListener("blur",reset);
 return {reset,get busy(){if(!visiblePanel()){reset();return false;}return !!(pointers.size||keys.size||now()<until);}};
}
export function createTaskLinkUI(doc,{send,location=s=>s?.room||String(s?.floor??""),labelOwner=slot=>"ผู้เล่น "+slot,
 floorLabel=f=>String(f),onOpen=()=>{},onClose=()=>{},onNotice=()=>{}}={}){
 const hud=doc.getElementById("hud"),mission=hud.querySelector(".mission");
 const picker=attach(doc,hud,"section","taskLinkPicker","taskLinkPicker");
 picker.setAttribute("role","dialog");picker.setAttribute("aria-modal","false");picker.setAttribute("aria-labelledby","taskLinkPickerTitle");
 const head=make(doc,"header","taskLinkHead");
 const title=make(doc,"strong",null,"⚡ เชื่อมประสาน");title.id="taskLinkPickerTitle";
 const closeBtn=button(doc,"taskLinkClose","×",()=>close());closeBtn.setAttribute("aria-label","ปิดหน้าต่างเชื่อมประสาน");
 head.append(title,closeBtn);
 const sourceText=make(doc,"p","taskLinkSource"),hint=make(doc,"p","taskLinkHint","เลือกเครื่องที่ปลดล็อกแล้ว · เกมยังเดินอยู่");
 const list=make(doc,"div","taskLinkList");list.setAttribute("role","group");list.setAttribute("aria-label","เครื่องปลายทาง");
 picker.append(head,sourceText,hint,list);
 const status=attach(doc,mission,"div","taskLinkStatus","taskLinkStatus");
 const statusText=make(doc,"p","taskLinkStatusText"),statusNumbers=make(doc,"small","taskLinkStatusNumbers");const statusCancel=button(doc,"taskLinkCancel","ตัดสาย",()=>sendCancel());statusCancel.setAttribute("aria-label","ยกเลิกการเชื่อมประสาน");
 const statusMeter=meter(doc,"ความคืบหน้าภารกิจต้นทาง");status.append(statusText,statusNumbers,statusMeter,statusCancel);
 const detach=attach(doc,hud,"button","taskLinkDetach","taskLinkDetach");detach.type="button";detach.title="ปลดการเชื่อมต่อ · H";
 const detachLabel=make(doc,"span",null,"ปลดการเชื่อมต่อ");const detachProgress=meter(doc,"ความคืบหน้าการปลดสาย");
 detach.append(detachLabel,detachProgress);
 detach.addEventListener("pointerdown",e=>{if(e.button!==0)return;e.preventDefault();requestDetach();});
 detach.addEventListener("click",e=>{if(e.detail===0)requestDetach();});
 const hunterNotice=attach(doc,mission,"div","taskLinkHunterNotice","taskLinkHunterNotice");hunterNotice.setAttribute("role","status");
 const shock=attach(doc,hud,"div","taskLinkShockWarning","taskLinkShockWarning");shock.setAttribute("role","alert");
 let opened=false,sourceId=null,rows=new Map(),order="",lastView=null,context={},lastNoticeKey="",lastEndKey="";
 let lastFocus=null;
 const creditSeen=new Map();let recentCredit=null;
 const badgeMap=new Map();
 function close({restoreFocus=true}={}){
  if(!opened)return;
  opened=false;sourceId=null;picker.hidden=true;
  const focus=lastFocus;lastFocus=null;
  if(restoreFocus&&focus?.isConnected&&!focus.disabled&&!focus.hidden)focus.focus({preventScroll:true});
  onClose();
 }
 function sendCancel(){
  if(ownLink(lastView,context.slot)||lastView?.pendingTarget)send?.({action:"cancel"});
 }
 function choose(id){
  const source=taskLinkSource(lastView,context.actor);
  const target=(lastView?.stations||[]).find(s=>s.id===id);
  if(!opened||!target||taskLinkTargetReason(target,source?.id)||context.pending)return;
  // One tap sends only the selected destination. Host chooses the actual
  // nearby source or arms it for the next eligible physical machine.
  if(send?.({action:"select",targetId:id})!==false)close();
 }
 function toggle(){
  if(opened){close();return true;}
  if(ownLink(lastView,context.slot)||lastView?.pendingTarget){sendCancel();return true;}
  const source=taskLinkSource(lastView,context.actor);
  if(!context.enabled||context.hunter||context.actor?.job!=="engineer"||lastView?.cooldown>0||lastView?.shock>0||context.workId||context.pending||!lastView?.stations)return false;
  sourceId=source?.id??null;opened=true;lastFocus=doc.activeElement;
  picker.hidden=false;list.scrollTop=0;onOpen();refreshPicker();closeBtn.focus({preventScroll:true});
  return true;
 }
 function rowFor(s){
  if(rows.has(s.id))return rows.get(s.id);
  const row=button(doc,"taskLinkRow","",()=>choose(s.id));row.dataset.taskId=s.id;
  const main=make(doc,"strong"),loc=make(doc,"small","taskLinkLoc"),state=make(doc,"small","taskLinkState");
  const progress=meter(doc,"ความคืบหน้าปลายทาง");
  row.append(main,loc,state,progress);
  const rec={row,main,loc,state,progress};rows.set(s.id,rec);return rec;
 }
 function refreshPicker(){
  if(!opened)return;
  const source=taskLinkSource(lastView,context.actor);
  sourceId=source?.id??null;
  if(context.workId||context.pending||!context.enabled||context.hunter||lastView?.cooldown>0||lastView?.shock>0){
    close();return;
  }
  text(sourceText,source?"ต้นทาง: "+name(source)+" · "+location(source)+" · "+stationCount(source):"ต้นทาง: เครื่องที่คุณลงมือทำถัดไป");
  text(hint,"แตะเครื่องปลายทางเพื่อเชื่อมทันที · เรียงจากความคืบหน้าน้อย");
  const all=taskLinkDestinations(lastView?.stations||[],sourceId),ids=new Set(all.map(s=>s.id));
  for(const [id,r] of rows)if(!ids.has(id)){r.row.remove();rows.delete(id);}
  const next=all.map(s=>s.id).join("|");
  if(order!==next){
   for(const s of all)list.append(rowFor(s).row);
   order=next;
  }
  for(const s of all){
   const r=rowFor(s),reason=taskLinkTargetReason(s,sourceId);
   r.row.disabled=!!reason;r.row.dataset.state=reason?"locked":"open";
   text(r.main,name(s));text(r.loc,location(s)+" · "+stationCount(s)+" · "+percent(s.progress)+"%");r.row.title=name(s)+" · "+location(s);
   const owner=s.owner!=null?"กำลังทำ: "+labelOwner(s.owner):"ยังไม่มีผู้ทำ";
   text(r.state,(reason?reason:"แตะเพื่อเชื่อม")+" · "+owner);
   r.progress.value=ratio(s.progress);
  }
  if(!all.length)text(hint,"ไม่มีภารกิจที่ยังไม่เสร็จ");
 }
 function requestDetach(){
  if(!context.enabled||!context.hunter||context.pending)return false;
  if(lastView?.detach){send?.({action:"cancelDetach"});return true;}
  const p=context.actor,valid=(lastView?.endpoints||[]).filter(e=>e.canDetach).sort((a,b)=>
    Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
  if(!valid.length)return false;
  send?.({action:"detach",endpointId:valid[0].id});return true;
 }
 function badge(panelId){
  if(badgeMap.has(panelId))return badgeMap.get(panelId);
  const parent=doc.getElementById(panelId);
  const box=make(doc,"div","taskLinkAssist"),line=make(doc,"div","taskLinkAssistLine"),
    detail=make(doc,"div","taskLinkAssistDetail"),progress=meter(doc,"ความคืบหน้าต้นทาง"),cancel=button(doc,"taskLinkAssistCancel","ตัดสาย",sendCancel);
  box.hidden=true;box.append(line,detail,progress,cancel);
  if(panelId==="workDesk")parent.insertBefore(box,doc.getElementById("workInstruction"));else parent.append(box);
  const rec={box,line,detail,progress,cancel,id:null};badgeMap.set(panelId,rec);return rec;
 }
 function renderBadge(panelId,taskId,link,ended){
  const r=badge(panelId);
  if(!taskId){r.box.hidden=true;r.id=null;return;}
  if(r.id!==taskId){r.box.hidden=true;r.id=taskId;}
  const current=link||ended;
  if(!current){
   // Preserve an existing badge until the player closes the same session.
   // Removing a row can shift a finger's target on small devices.
   if(!r.box.hidden){text(r.line,"⚡ การเชื่อมสิ้นสุด");text(r.detail,"ความคืบหน้าที่รับไว้ยังคงอยู่");r.progress.value=0;r.cancel.hidden=true;}
   return;
  }
  // First insert only outside active gesture. Thereafter its two lines and
  // progress meter have a fixed footprint; no choice rebuild or nonce edit.
  if(r.box.hidden&&context.gestureBusy)return;
  const isSource=current.source?.id===taskId&&slotEq(current.owner,context.slot);
  const info=assistanceInfo(current,context.slot,isSource);
  const got=recentCredit?.taskId===taskId&&recentCredit.until>(globalThis.performance?.now()??Date.now());
  text(r.line,ended?"⚡ "+endLabel(current.reason||current.status):
    "⚡ "+(isSource?"เชื่อมประสาน":got?"ได้รับความช่วยเหลือ +"+recentCredit.units+" ส่วน":labelOwner(current.owner)+" กำลังช่วย")+" · "+info.sourcePercent+"%");
  text(r.detail,info.details+(isSource?" · ส่ง "+info.sent+"/2":"")+(info.pending>0?" · รอจังหวะ "+info.pending+" ส่วน":""));
  r.progress.value=ratio(current.progress??current.source?.progress);
  r.cancel.hidden=!isSource||!!ended;r.cancel.disabled=!!context.pending;
  r.box.hidden=false;
 }
 function update(view,ctx={}){
  lastView=view||null;context=ctx;
  const {enabled,hunter,actor,workId,slot}=ctx;
  const own=enabled&&!hunter&&actor?.job==="engineer",link=own?ownLink(view,slot):null;
  if(!own||!view||(!opened&&ctx.workId))close({restoreFocus:false});
  // A side change never retains the previous survivor's catalogue in DOM.
  if(hunter&&rows.size){rows.clear();order="";list.replaceChildren();text(sourceText,"");}
  if(opened)refreshPicker();
  const latestEnd=enabled&&!hunter?(view?.endedLinks||view?.events||[]).filter(e=>slotEq(e.owner,slot)).at(-1):null;
  const shockTime=own?Number(view?.shock??actor?.taskLinkShock)||0:0;
  const pendingTarget=own&&view?.pendingTarget;
  visible(status,!!(own&&(link||pendingTarget||view?.cooldown>0||latestEnd)));
  if(!status.hidden){
   if(link){
    text(statusText,"⚡ "+name(link.source)+" → "+name(link.target));statusText.title=statusText.textContent;
    text(statusNumbers,percent(link.progress??link.source?.progress)+"% → "+stationCount(link.target)+" · ส่ง "+integer(link.applied??link.transferred)+"/2");
    statusNumbers.hidden=false;statusMeter.value=ratio(link.progress??link.source?.progress);statusMeter.hidden=false;
   }else if(pendingTarget){
    const selected=(view.stations||[]).find(s=>s.id===pendingTarget);
    text(statusText,"⚡ รอเริ่มเครื่องต้นทาง → "+name(selected||{id:pendingTarget}));
    statusMeter.hidden=true;statusNumbers.hidden=true;
   }else{
    text(statusText,(latestEnd?endLabel(latestEnd.reason||latestEnd.status)+" · ":"")+"รอเชื่อม "+seconds(view?.cooldown)+" วิ");
    statusMeter.hidden=true;statusNumbers.hidden=true;
   }
   statusCancel.hidden=!link&&!pendingTarget;statusCancel.disabled=!!ctx.pending;
  }
  visible(shock,shockTime>0);if(shockTime>0){
   text(shock,"⚡ ไฟฟ้าช็อต · ห้ามทำภารกิจ "+seconds(shockTime)+" วิ · ผู้ล่าเห็นจุดที่ถูกช็อต");
   if(lastNoticeKey!=="shock"){lastNoticeKey="shock";close({restoreFocus:false});}
  }else lastNoticeKey="";
  const notices=enabled&&hunter?(view?.shockNotices||(view?.shockNotice?[view.shockNotice]:[])):[];
  visible(hunterNotice,notices.length>0);
  if(notices.length){
   // Notice is a host-supplied fixed point; UI exposes only its floor and
   // timer. World/map markers receive the same point from the render layer.
   const n=notices.at(-1);
   text(hunterNotice,"⚡ จุดช็อต "+floorLabel(n.floor)+" · "+seconds(n.remaining)+" วิ"+(notices.length>1?" · "+notices.length+" จุด":""));
  }
  const canDetach=enabled&&hunter&&!ctx.blocked&&!!(view?.endpoints||[]).some(e=>e.canDetach);
  const detaching=enabled&&hunter&&view?.detach;
  visible(detach,!!(canDetach||detaching));detach.disabled=!!ctx.pending||!detaching&&!canDetach;
  if(!detach.hidden){
   text(detachLabel,detaching?"ปลดสาย "+Math.round(ratio(detaching.progress)*100)+"% · ยกเลิก":"⚡ ปลดการเชื่อมต่อ");
   detachProgress.value=ratio(detaching?.progress);detachProgress.hidden=!detaching;
   detach.setAttribute("aria-label",detaching?"ยกเลิกการปลดสาย":"ปลดการเชื่อมต่อ · H");
  }
  const activeWork=enabled&&!hunter&&workId;
  const live=activeWork?(view?.links||[]).find(l=>l.target?.id===workId||l.source?.id===workId&&slotEq(l.owner,slot)):null;
  const ended=activeWork&&!live?(view?.endedLinks||view?.events||[]).find(l=>
    (l.target?.id??l.targetId)===workId||(l.source?.id??l.sourceId)===workId&&slotEq(l.owner,slot)):null;
  const current=live||ended;
  if(current&&(current.target?.id??current.targetId)===workId){
   const k=String(current.id??current.linkId??(current.owner+"|"+(current.source?.id??current.sourceId)+"|"+workId));
   const n=integer(current.applied??current.transferred),previous=creditSeen.get(k)??0;
   if(n>previous){recentCredit={taskId:workId,units:n-previous,until:(globalThis.performance?.now()??Date.now())+2400};onNotice("ได้รับความช่วยเหลือ "+(n-previous)+" ส่วน");}
   creditSeen.set(k,Math.max(n,previous));
  }
  renderBadge("workDesk",activeWork&&ctx.dorm?workId:null,live,ended);
  renderBadge("questPanel",activeWork&&!ctx.dorm?workId:null,live,ended);
  if(latestEnd){
   const k=String(latestEnd.eventSeq??latestEnd.id??latestEnd.reason);
   if(k!==lastEndKey){lastEndKey=k;onNotice(endLabel(latestEnd.reason||latestEnd.status));}
  }
 }
 function reset(){
  close({restoreFocus:false});lastView=null;context={};lastNoticeKey=lastEndKey="";
  rows.clear();order="";list.replaceChildren();text(sourceText,"");creditSeen.clear();recentCredit=null;
  for(const e of [status,detach,shock,hunterNotice])e.hidden=true;text(statusText,"");text(statusNumbers,"");text(hunterNotice,"");text(shock,"");
  for(const r of badgeMap.values()){r.box.hidden=true;r.id=null;text(r.line,"");text(r.detail,"");}
 }
 return {update,toggle,close,reset,requestDetach,
  get open(){return opened;},
  get active(){return ownLink(lastView,context.slot)||lastView?.pendingTarget;},
  get selectable(){return !!lastView?.stations&&!(lastView?.cooldown>0)&&!(lastView?.shock>0);},
  get source(){return taskLinkSource(lastView,context.actor);},
  key(e){
   if(!opened)return false;
   if(e.code==="Escape"||e.code==="KeyR"){if(!e.repeat)close();e.preventDefault();return true;}
   // Move/turn/use the world without freezing the match. Leaving a valid
   // source closes the picker on the next authoritative view.
   if(/^(Key[WASD]|Arrow(Up|Down|Left|Right)|KeyE|KeyM|KeyP)$/.test(e.code)){close({restoreFocus:false});return false;}
   if(e.code==="Tab"){
    const options=[...picker.querySelectorAll("button:enabled")],i=options.indexOf(doc.activeElement);
    if(options.length){e.preventDefault();options[(i<0?0:i+(e.shiftKey?-1:1)+options.length)%options.length].focus({preventScroll:true});}return true;
   }
   if(["Enter","Space"].includes(e.code))return true;
   return false;
  }
 };
}
