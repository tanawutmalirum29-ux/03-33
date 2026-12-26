// A purely presentational, recipient-specific task panel. Only host-provided
// choices are dispatched; completion, timers, and correct answers remain host-owned.
import { logicalPoint } from "./touch-stick.js";

const TYPES={
 fuse:["ฟิวส์","⚡"],wires:["สายไฟ","⌁"],bell:["กริ่ง","◉"],cctv:["กล้องวงจรปิด","▣"],
 documents:["เอกสาร","▤"],safe:["ตู้รหัส","▦"],generator:["เครื่องกำเนิดไฟ","⏻"],
 radio:["วิทยุ","◒"],valve:["วาล์ว","✣"],computer:["คอมพิวเตอร์","▧"],move:["เคลื่อนย้าย","↔"],mechanism:["กลไก","⚙"],flare:["สัญญาณไฟ","✦"],pickup:["เก็บหลักฐาน","◇"],
};
const COLORS=[["แดง","#e66e70","●"],["เขียว","#80c89a","◆"],["น้ำเงิน","#6da4dc","■"],["ฟ้า","#6da4dc","■"],["เหลือง","#e5c05f","▲"],["ม่วง","#b69ae5","✦"],["ขาว","#dbe6e4","✚"],["ส้ม","#e7a161","⬟"]];
function wireStyle(text){return COLORS.find(([word])=>String(text).includes(word));}
const text=value=>typeof value==="string"?value:"";
const digitPad=v=>v?.visual==="keypad"&&Array.isArray(v.options)&&v.options.length===10&&
 new Set(v.options.map(o=>o.value)).size===10&&v.options.every(o=>/^digit-[0-9]$/.test(String(o.value)));
const digitOrder=v=>Number(String(v).slice(-1))||10;
// The clue already displays the full code and local digit number. Do not
// count unrelated latch, direction or inspection stages as entered digits.
function codeProgress(clue){
 const match=/รหัสจากบันทึก\s+((?:[0-9]\s+){1,5}[0-9])\s*·\s*หลักที่\s+([0-9]+)/.exec(text(clue));
 if(!match)return null;
 const total=match[1].trim().split(/\s+/).length,entered=Math.max(0,Math.min(total,Number(match[2])-1));
 return {total,entered};
}
export function questAction(nonce,choice){
 if(!["number","string"].includes(typeof nonce)||!/^[a-z0-9-]{1,80}$/.test(String(nonce)))return null;
 if(typeof choice!=="string"&&typeof choice!=="number")return null;
 const val=String(choice);if(!/^[a-z0-9-]{1,48}$/.test(val))return null;
 return "quest:"+nonce+":"+val;
}
export function createQuestUI(doc,send,{onOpen=()=>{},onClose=()=>{},onMistake=()=>{}}={}){
 const panel=doc.getElementById("questPanel"),hud=doc.getElementById("hud");
 const el=id=>doc.getElementById(id),title=el("questTitle"),kind=el("questKind"),prompt=el("questPrompt"),
   clue=el("questClue"),choices=el("questChoices"),meter=el("questMeter"),stage=el("questStage"),
   countdown=el("questCountdown"),feedback=el("questFeedback"),cancel=el("questCancel"),visual=el("questVisual"),evidence=el("questEvidence");
 let state=null,signature="",lastFocus=null,heldAction=null,timer=null,lastPulse=-Infinity,pulseNonce=null,selected=-1;
 let mistakeNonce=null,sparkTimer=null;
 const now=()=>globalThis.performance?.now()??Date.now();
 const spec=()=>state?.options||[];
 const repeatMs=250;
 function stopHold(token){
   if(token!==undefined&&heldAction?.token!==token)return;
   if(timer!=null)clearInterval(timer);timer=null;heldAction=null;
   panel.classList.remove("questHeld");
   for(const b of choices.querySelectorAll(".questHeldChoice"))b.classList.remove("questHeldChoice");
 }
 function emit(value,cancelling=false){
   if(!state)return false;
   const command=questAction(state.nonce,value);if(!command)return false;
   if(cancelling)stopHold();
   if(!cancelling&&pulseNonce===state.nonce&&now()-lastPulse<180)return false;
   lastPulse=now();pulseNonce=state.nonce;send(command);
   return true;
 }
 function pulse(){
   if(!state||!heldAction||heldAction.nonce!==state.nonce){stopHold();return;}
   emit(heldAction.value);
 }
 function startHold(index,token,waitFirst=false){
   const option=spec()[index];if(!option||!state)return false;
   if(heldAction?.token===token&&heldAction?.value===option.value)return true;
   stopHold();heldAction={nonce:state.nonce,value:option.value,token,index};
   panel.classList.add("questHeld");
   choices.querySelector('[data-option="'+index+'"]')?.classList.add("questHeldChoice");
   if(!waitFirst)pulse();timer=setInterval(pulse,repeatMs);return true;
 }
 cancel.addEventListener("click",()=>emit("cancel",true));
 function syncReady(){
  if(!state)return;
  const notice=text(state.notice)||text(state.feedback);
  const waiting=state.remaining>1e-8;
  panel.classList.toggle("questWaiting",waiting);
  const message=notice||(waiting?(state.active||heldAction?"กำลังทำ · กดค้างต่อจนจบขั้น":"กดค้างหรือแตะซ้ำเพื่อทำขั้นตอน"):"เลือกคำตอบหรือทำขั้นตอนต่อไป");if(feedback.textContent!==message)feedback.textContent=message;
 }
 function choose(index){
  return spec()[index]?emit(spec()[index].value):false;
 }
 function button(label,index,extra={}){
  const b=doc.createElement("button");b.type="button";b.dataset.option=String(index);
  b.className="questChoice";
  const n=doc.createElement("span");n.className="questOptionNumber";n.textContent=String(index+1);
  const main=doc.createElement("span");main.textContent=label;main.className="questChoiceLabel";
  b.append(n,main);
  b.addEventListener("pointerdown",e=>{
    if(e.button!==0)return;
    b.setPointerCapture(e.pointerId);startHold(index,"pointer:"+e.pointerId);
  });
  const release=e=>stopHold("pointer:"+e.pointerId);
  for(const name of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(name,release);
  // Physical pointers have already sent on press. Assistive technology
  // and keyboard native activation still support one explicit pulse.
  b.addEventListener("click",e=>{if(e.detail===0)choose(index);});
  if(extra.color){b.style.setProperty("--wire",extra.color);b.classList.add("wireChoice");
   const symbol=doc.createElement("strong");symbol.className="wireSymbol";symbol.textContent=extra.symbol;symbol.setAttribute("aria-hidden","true");b.prepend(symbol);}
  return b;
 }
 function makeVisual(type,opts){
  visual.replaceChildren();visual.hidden=false;
  const visualType=state.visual||type;
  if(visualType==="wire"||type==="wires"||visualType==="fuse-slot"){
   const board=doc.createElement("div");board.className="wireBoard";
   const socket=doc.createElement("div");socket.className="wireSocket";
   socket.textContent="ปลายสาย";board.append(socket);
   const hint=doc.createElement("span");hint.textContent="แตะสายหรือแตะค้างแล้วลากไปที่ช่องปลายสาย";board.append(hint);visual.append(board);
  }else if(digitPad(state)){
   const screen=doc.createElement("div");screen.className="safeScreen";
   const count=codeProgress(state.clue);
   screen.textContent=count?Array.from({length:count.total},(_,i)=>i<count.entered?"●":"—").join(" "):"ป้อนรหัส";
   screen.setAttribute("aria-label",count?"ใส่รหัสแล้ว "+count.entered+" จาก "+count.total+" หลัก":"แป้นตัวเลข");visual.append(screen);
  }else if(type==="safe"){
   const symbol={direction:["↻","มือจับตู้"],lever:["⟷","คันปลดสลัก"],lock:["▣","กลไกล็อก"]}[visualType]||["◇","กลไกตู้"];
   const mechanism=doc.createElement("div");mechanism.className="questSafeMechanism";mechanism.setAttribute("role","img");mechanism.setAttribute("aria-label",symbol[1]);
   const icon=doc.createElement("b");icon.setAttribute("aria-hidden","true");icon.textContent=symbol[0];
   const label=doc.createElement("span");label.textContent=symbol[1];mechanism.append(icon,label);visual.append(mechanism);
  }else if(visualType==="frequency"||visualType==="valve"){
   const dial=doc.createElement("div");dial.className="questDial";dial.setAttribute("role","img");
   dial.setAttribute("aria-label",type==="radio"?"หน้าปัดวิทยุ":"หน้าปัดวาล์ว");
   const dialText=doc.createElement("span");dialText.textContent=type==="radio"?"คลื่น":"แรงดัน";dial.append(dialText);
   const knob=doc.createElement("i");knob.setAttribute("aria-hidden","true");dial.append(knob);
   visual.append(dial);
   const hint=doc.createElement("small");hint.textContent="หมุนหน้าปัดหรือแตะตัวเลือกด้านล่าง";visual.append(hint);
   // Once a dial is held on a selection it sends the same bounded work pulses.
   // Changing the angle starts a fresh 250ms dwell, not an automatic answer.
   const move=e=>{
    const rect=dial.getBoundingClientRect();
    const pt=logicalPoint(e.clientX,e.clientY,rect,doc.documentElement.classList.contains("turned"));
    const dx=pt.x-dial.clientWidth/2,dy=pt.y-dial.clientHeight/2;
    const angle=(Math.atan2(dy,dx)+Math.PI*2+Math.PI/2)%(Math.PI*2);
    selected=Math.min(opts.length-1,Math.floor(angle/(Math.PI*2)*opts.length));
    knob.style.transform="rotate("+((selected+.5)*360/Math.max(1,opts.length))+"deg)";dialText.textContent=opts[selected]?.label||"";
    choices.querySelectorAll("button").forEach(b=>b.classList.toggle("dialSelected",Number(b.dataset.option)===selected));
   };
   let dialStart=null;
   dial.addEventListener("pointerdown",e=>{if(e.button!==0||!opts.length)return;dialStart={x:e.clientX,y:e.clientY};dial.setPointerCapture(e.pointerId);move(e);startHold(selected,"dial:"+e.pointerId,true);});
   dial.addEventListener("pointermove",e=>{if(dial.hasPointerCapture(e.pointerId)){move(e);startHold(selected,"dial:"+e.pointerId,true);}});
   dial.addEventListener("pointerup",e=>{
    if(dial.hasPointerCapture(e.pointerId)){dial.releasePointerCapture(e.pointerId);
      if(dialStart&&Math.hypot(e.clientX-dialStart.x,e.clientY-dialStart.y)>10)choose(selected);}
    stopHold("dial:"+e.pointerId);dialStart=null;
   });
   for(const name of ["pointercancel","lostpointercapture"])dial.addEventListener(name,e=>{stopHold("dial:"+e.pointerId);dialStart=null;});
  }else if(type==="cctv"){
   const feed=doc.createElement("div");feed.className="questCameraStatus";feed.textContent=Number.isInteger(state.camera)?"◉  CAM "+String(state.camera+1).padStart(2,"0")+" · ภาพจริง":"▣  เลือกกล้องและตรวจหลักฐาน";
   visual.append(feed);
   // The ambulance recorder and other backup recorders have no live
   // authored camera. Their stored evidence symbol is still visible and
   // solvable, explicitly labelled as a recording rather than a live feed.
   const mark=state.evidence;
   if(!Number.isInteger(state.camera)&&mark&&Number.isFinite(mark.x)&&Number.isFinite(mark.y)&&typeof mark.label==="string"){
    const archive=doc.createElement("div");archive.className="questArchiveEvidence";
    archive.setAttribute("role","note");archive.setAttribute("aria-label","เครื่องหมายในหลักฐานบันทึกสำรอง");
    const label=doc.createElement("small");label.textContent="ภาพหลักฐานบันทึกสำรอง · CAM "+String(Number(mark.camera)+1).padStart(2,"0");
    const symbol=doc.createElement("span");symbol.textContent=mark.label;
    symbol.style.left=Math.max(.1,Math.min(.9,mark.x))*100+"%";symbol.style.top=Math.max(.15,Math.min(.85,mark.y))*100+"%";
    archive.append(label,symbol);visual.append(archive);
   }
  }else if(type==="documents"){
   const paper=doc.createElement("div");paper.className="questPaper";paper.textContent=text(state.clue);visual.append(paper);
  }else if(type==="generator"||type==="fuse"||type==="computer"||type==="mechanism"){
   const unit=doc.createElement("div");unit.className="questMachine";unit.setAttribute("aria-hidden","true");
   for(let i=0;i<Math.min(6,state.steps||1);i++){const light=doc.createElement("i");light.classList.toggle("complete",i<state.stage);unit.append(light);}
   visual.append(unit);
  }else visual.hidden=true;
 }
 function render(){
   const type=state.type,[label,glyph]=TYPES[type]||["ภารกิจ","◇"];
   const visualType=state.visual||type;panel.dataset.type=type;panel.dataset.visual=visualType==="keypad"&&!digitPad(state)?"record-id":visualType;title.textContent=text(state.title)||label;kind.textContent=glyph+"  "+label;
   prompt.textContent=text(state.prompt);clue.textContent=text(state.clue);clue.hidden=!clue.textContent||type==="documents";
   choices.replaceChildren();selected=-1;
   const opts=spec();
   const order=opts.map((opt,index)=>({opt,index}));
   if(digitPad(state))order.sort((a,b)=>digitOrder(a.opt.value)-digitOrder(b.opt.value));
   for(const {index,opt} of order){
    const style=visualType==="wire"||visualType==="fuse-slot"||type==="wires"?wireStyle(opt.label):null;
    const b=button(text(opt.label)||String(opt.value),index,style?{color:style[1],symbol:style[2]}:{});
    choices.append(b);

   }
   makeVisual(type,opts);
 }
 function close(){
  if(!state&&panel.hidden)return;
  stopHold();state=null;signature="";selected=-1;pulseNonce=null;lastPulse=-Infinity;mistakeNonce=null;
  if(sparkTimer!=null)clearTimeout(sparkTimer);sparkTimer=null;panel.classList.remove("questSpark");
  panel.hidden=true;if(evidence)evidence.hidden=true;hud.classList.remove("questOpen");onClose();
  // Restore focus only if the former button still exists and is visible.
  if(lastFocus?.isConnected&&!lastFocus.hidden&&lastFocus.closest("#hud"))lastFocus.focus({preventScroll:true});lastFocus=null;
 }
 function update(next){
  if(!next||!Array.isArray(next.options)||!questAction(next.nonce,"cancel")){close();return;}
  const opening=!state;
  if(state&&state.nonce!==next.nonce)stopHold();
  state=next;
  const sig=JSON.stringify([next.id,next.nonce,next.type,next.stage,next.steps,next.prompt,next.clue,next.options,next.camera,next.visual,next.notice,next.feedback]);
  if(sig!==signature){
    const hadFocus=choices.contains(doc.activeElement);
    signature=sig;render();
    if(hadFocus)choices.querySelector("button")?.focus({preventScroll:true});
  }
  if(opening){lastFocus=doc.activeElement;panel.hidden=false;hud.classList.add("questOpen");onOpen();cancel.focus({preventScroll:true});}
  if(evidence){
    const mark=next.evidence,valid=mark&&Number.isInteger(next.camera)&&mark.camera===next.camera&&
      Number.isFinite(mark.x)&&Number.isFinite(mark.y)&&typeof mark.label==="string";
    evidence.hidden=!valid;
    if(valid){
      evidence.style.setProperty("--mark-x",Math.max(.1,Math.min(.9,mark.x))*100+"%");
      evidence.style.setProperty("--mark-y",Math.max(.1,Math.min(.9,mark.y))*100+"%");
      evidence.firstElementChild.textContent=mark.label;
    }
  }
  // One local cue per authoritative mistake, even when the same notice
  // is replayed in many snapshots. No scene flash or camera movement.
  if(["fuse","wires","generator"].includes(next.type)&&typeof next.notice==="string"&&next.notice.includes("ไม่ตรงเบาะแส")&&mistakeNonce!==next.nonce){
    mistakeNonce=next.nonce;panel.classList.add("questSpark");
    if(sparkTimer!=null)clearTimeout(sparkTimer);
    sparkTimer=setTimeout(()=>{panel.classList.remove("questSpark");sparkTimer=null;},280);
    onMistake();
  }
  const ratio=Math.max(0,Math.min(1,Number(next.progress)||0));
  meter.value=ratio;stage.textContent=(Math.min(next.steps,next.stage+1))+" / "+next.steps;
  countdown.textContent=next.remaining>1e-8?Math.ceil(next.remaining*10)/10+" วิ":"พร้อม";
  syncReady();
 }
 function key(event){
   if(!state)return false;
   const code=event.code;
   if(code==="Escape"){event.preventDefault();if(!event.repeat)emit("cancel",true);return true;}
   // Preserve push-to-toggle microphone while the task window is open; all
   // movement/belt/attack keys otherwise belong to the panel.
   if(code==="KeyV")return false;
   if(/^Digit[0-9]$/.test(code)||/^Numpad[0-9]$/.test(code)){
    event.preventDefault();if(event.repeat)return true;
    const digit=code.at(-1);
    const i=digitPad(state)?spec().findIndex(opt=>String(opt.value)==="digit-"+digit):Number(digit)-1;
    startHold(i,"key:"+code);return true;
   }
   if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(code)){
    event.preventDefault();
    const buttons=[...choices.querySelectorAll("button:not(:disabled)")];if(!buttons.length)return true;
    const current=buttons.indexOf(doc.activeElement),delta=code==="ArrowLeft"||code==="ArrowUp"?-1:1;
    buttons[(current+delta+buttons.length)%buttons.length]?.focus({preventScroll:true});return true;
   }
   // Hold the focused work button via keyboard without double-firing.
   if(["Enter","Space"].includes(code)){
    const index=Number(doc.activeElement?.dataset.option);
    if(Number.isInteger(index)){event.preventDefault();if(!event.repeat)startHold(index,"key:"+code);}
    return true;
   }
   if(code==="Tab"){stopHold();return true;}
   event.preventDefault();return true;
 }
 return {update,close,key,keyUp:e=>stopHold("key:"+e.code),stopHold,get open(){return !!state;},get camera(){return Number.isInteger(state?.camera)?state.camera:null;}};
}

// Local navigation state only. Never sends a track/assignment command.
export function createQuestTracker(doc,{onTrack=()=>{},onJournal=()=>{},labelLocation=()=>"",labelOwner=()=>""}={}){
 const el=id=>doc.getElementById(id),hud=el("questTrackHud"),tabs=el("questOverviewTabs"),list=el("questOverview"),
   summary=el("questSummary"),records=el("records"),track=el("questTrackButton"),taskTab=el("questTasksTab"),notesTab=el("questNotesTab");
 let selected=null,enabled=false,tab="tasks",entries=[],rows=new Map(),lastHud="";
 const states={open:"ว่าง",working:"กำลังทำ",done:"เสร็จ",locked:"ล็อก"};
 const routeTask=t=>t.route!=null||String(t.id).startsWith("hospital:route:");
 const mainHeading=doc.createElement("h4"),routeHeading=doc.createElement("h4");
 mainHeading.className=routeHeading.className="questTrackHeading";
 list.append(mainHeading,routeHeading);
 let rowOrder="";
 const counts=tasks=>({total:tasks.length,open:tasks.filter(t=>t.status==="open").length,
   working:tasks.filter(t=>t.status==="working").length,locked:tasks.filter(t=>t.status==="locked").length,
   done:tasks.filter(t=>t.status==="done").length});
 function applyTab(){
  const tasks=enabled&&tab==="tasks";
  list.hidden=!tasks;
  records.hidden=tasks;
  taskTab.setAttribute("aria-pressed",String(tasks));notesTab.setAttribute("aria-pressed",String(!tasks));
 }
 taskTab.onclick=()=>{tab="tasks";applyTab();};
 notesTab.onclick=()=>{tab="notes";applyTab();};
 track.onclick=()=>{tab="tasks";applyTab();onJournal();};
 function select(id){
  const task=entries.find(x=>x.id===id);
  if(!task||!["open","working"].includes(task.status))return false;
  selected=selected===id?null:id;
  updateHud();updateRows();onTrack(selected);return true;
 }
 function updateHud(){
  const main=counts(entries.filter(t=>!routeTask(t))),routes=counts(entries.filter(routeTask));
  const unlocked=main.total>0&&main.done===main.total||routes.open+routes.working+routes.done>0;
  const total="หลัก "+main.done+"/"+main.total+" · ว่าง "+main.open+" · ทำอยู่ "+main.working+" · ล็อก "+main.locked;
  if(summary.textContent!==total)summary.textContent=total;
  const heading="ภารกิจหลัก "+main.done+"/"+main.total;
  const routeTitle="การเตรียมทางหนี "+(unlocked?routes.done+"/"+routes.total:"· ล็อกจนภารกิจหลักครบ");
  if(mainHeading.textContent!==heading)mainHeading.textContent=heading;
  if(routeHeading.textContent!==routeTitle)routeHeading.textContent=routeTitle;
  routeHeading.hidden=!routes.total;
  const chosen=entries.find(x=>x.id===selected);
  const value=chosen?chosen.title+" · "+labelLocation(chosen)+(chosen.status==="working"?" · "+Math.round((chosen.progress||0)*100)+"%":""):
   unlocked&&routes.total?"ทางหนี "+routes.done+"/"+routes.total+" · ว่าง "+routes.open+" · ทำอยู่ "+routes.working:
   heading+" · ว่าง "+main.open+" · ทำอยู่ "+main.working;
  if(value!==lastHud){lastHud=value;track.textContent=value;track.title=value+" · ดูทั้งหมด (M)";}
 }
 function initializeRow(task){
  const row=doc.createElement("button");row.type="button";row.className="questTrackRow";row.dataset.id=task.id;
  const title=doc.createElement("strong"),status=doc.createElement("span"),location=doc.createElement("small"),owner=doc.createElement("small"),meter=doc.createElement("progress");
  status.className="questRowStatus";owner.className="questRowOwner";location.className="questRowLocation";
  meter.max=1;meter.setAttribute("aria-label","ความคืบหน้าภารกิจ");
  row.append(title,status,location,owner,meter);row.onclick=()=>select(task.id);
  const record={row,title,status,location,owner,meter};rows.set(task.id,record);return record;
 }
 function updateRows(){
  const ids=new Set(entries.map(t=>t.id));
  for(const [id,r] of rows)if(!ids.has(id)){r.row.remove();rows.delete(id);}
  for(const t of entries){
   const r=rows.get(t.id)||initializeRow(t),progress=t.status==="done"?1:Math.max(0,Math.min(1,Number(t.progress)||0));
   const values=[t.title,states[t.status]||states.open,labelLocation(t),t.owner!=null?"ผู้ทำ: "+labelOwner(t.owner):t.status==="open"?"ยังไม่มีผู้ทำ":"",Math.round(progress*100)];
   const sig=JSON.stringify([values,t.status,selected===t.id]);
   if(sig!==r.sig){
    r.sig=sig;r.title.textContent=values[0];r.status.textContent=values[1]+(t.status==="working"?" "+values[4]+"%":"");
    r.location.textContent=values[2];r.owner.textContent=values[3];r.meter.value=progress;
    r.row.dataset.status=t.status;r.row.setAttribute("aria-pressed",String(selected===t.id));
    r.row.disabled=!["open","working"].includes(t.status);
   }
  }
  const ordered=[...entries.filter(t=>!routeTask(t)),...entries.filter(routeTask)];
  const nextOrder=JSON.stringify(ordered.map(t=>t.id));
  if(nextOrder!==rowOrder){
    rowOrder=nextOrder;list.append(mainHeading);
    for(const t of ordered.filter(t=>!routeTask(t)))list.append(rows.get(t.id).row);
    list.append(routeHeading);
    for(const t of ordered.filter(routeTask))list.append(rows.get(t.id).row);
  }
 }
 function update(next,isEnabled){
  enabled=!!isEnabled;hud.hidden=tabs.hidden=!enabled;
  if(!enabled){entries=[];selected=null;applyTab();updateRows();return;}
  entries=Array.isArray(next)?next.filter(q=>q&&typeof q.id==="string").slice(0,120):[];
  if(selected&&!entries.some(q=>q.id===selected&&["open","working"].includes(q.status)))selected=null;
  applyTab();updateHud();updateRows();
 }
 function reset(){selected=null;tab="tasks";update([],false);}
 return {update,reset,select,get selected(){return selected;}};
}
