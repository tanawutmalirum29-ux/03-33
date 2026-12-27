// A purely presentational, recipient-specific task panel. Only host-provided
// choices are dispatched; completion, timers, and correct answers remain host-owned.
import {dressOption,wardIcon,part,dialReadout,syncDial,pipeGrid,updatePipes,waterGauge} from "./ward-instruments.js";
import { logicalDelta } from "./landscape.js";
import { logicalPoint } from "./touch-stick.js";
import { DEVICE_MODES,orderedDeviceOptions } from "./minigames/device-control.js";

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
 function startRawHold(value,token,button,waitFirst=false){
   if(!value||!state)return false;
   if(heldAction?.token===token&&heldAction?.value===value)return true;
   stopHold();heldAction={nonce:state.nonce,value,token};
   panel.classList.add("questHeld");button?.classList.add("questHeldChoice");
   timer=setInterval(pulse,repeatMs);if(!waitFirst)pulse();return true;
 }
 function startHold(index,token,waitFirst=false){
   const option=spec()[index];if(!option)return false;
   return startRawHold(option.value,token,choices.querySelector('[data-option="'+index+'"]'),waitFirst);
 }
 cancel.addEventListener("click",()=>emit("cancel",true));
 function syncReady(){
  if(!state)return;
  const notice=text(state.notice)||text(state.feedback);
  const waiting=state.remaining>1e-8;
  panel.classList.toggle("questWaiting",waiting);
  const message=notice||(state.control?deviceMessage():waiting?(state.active||heldAction?"กำลังทำ · กดค้างต่อจนจบขั้น":"กดค้างหรือแตะซ้ำเพื่อทำขั้นตอน"):"เลือกคำตอบหรือทำขั้นตอนต่อไป");if(feedback.textContent!==message)feedback.textContent=message;
 }
 function choose(index){
  return spec()[index]?emit(spec()[index].value):false;
 }
 function button(label,index,extra={}){
  const boundNonce=state.nonce;
  const b=doc.createElement("button");b.type="button";b.dataset.option=String(index);
  b.className="questChoice";
  const n=doc.createElement("span");n.className="questOptionNumber";n.textContent=String(index+1);
  const main=doc.createElement("span");main.textContent=label;main.className="questChoiceLabel";
  b.append(n,main);
  b.addEventListener("pointerdown",e=>{
    if(e.button!==0||state?.nonce!==boundNonce)return;
    b.setPointerCapture(e.pointerId);startHold(index,"pointer:"+e.pointerId);
  });
  const release=e=>stopHold("pointer:"+e.pointerId);
  for(const name of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(name,release);
  // Physical pointers have already sent on press. Assistive technology
  // and keyboard native activation still support one explicit pulse.
  b.addEventListener("click",e=>{if(e.detail===0&&state?.nonce===boundNonce)choose(index);});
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
   const boundNonce=state.nonce;let dialStart=null;
   dial.addEventListener("pointerdown",e=>{if(e.button!==0||!opts.length||state?.nonce!==boundNonce)return;dialStart={x:e.clientX,y:e.clientY};dial.setPointerCapture(e.pointerId);move(e);startHold(selected,"dial:"+e.pointerId,true);});
   dial.addEventListener("pointermove",e=>{if(state?.nonce===boundNonce&&dial.hasPointerCapture(e.pointerId)){move(e);startHold(selected,"dial:"+e.pointerId,true);}});
   dial.addEventListener("pointerup",e=>{
    if(dial.hasPointerCapture(e.pointerId)){dial.releasePointerCapture(e.pointerId);
      if(state?.nonce===boundNonce&&dialStart&&Math.hypot(e.clientX-dialStart.x,e.clientY-dialStart.y)>10)choose(selected);}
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
 // Hospital device controls are deliberately separate from the legacy
 // dorm button/hold UI. Every command below is explicit user intent.
 function deviceMessage(){
  const c=state.control;
  if(c.phase==="pipe")return "แตะท่อหรือกดเลข 1–9 เพื่อหมุนตามเข็มนาฬิกา";
  if(c.phase==="source")return "แตะชิ้นส่วนที่ตรงกับป้าย";
  if(c.phase==="select"&&c.mode==="match")return "ลากเข้าขั้ว หรือแตะช่องที่ตรงกัน";
  if(c.phase==="select"&&c.mode==="lever")return "ลากคันโยก หรือแตะตำแหน่ง";
  if(c.phase==="select"&&c.mode==="keypad")return "กดเลขตามป้ายทีละหลัก";
  if(c.phase==="dial")return "หมุนหรือกดลูกศรปรับค่า แล้วกดยืนยัน";
  if(c.phase==="browse")return "เลือกกล้องเพื่อดูภาพ แล้วกดยืนยัน";
  if(c.phase==="work")return heldAction?"กำลังทำงาน · กดค้างต่ออีกนิด":"กดปุ่มค้าง หรือกด Space ค้าง";
  return "เลือกอุปกรณ์ที่ตรงกับเบาะแส";
 }
 const deviceRule=()=>DEVICE_MODES[state.control?.mode];
 function deviceChoice(index){
  const option=spec()[index],c=state.control,rule=deviceRule();if(!option||!c||!rule)return false;
  if(c.phase==="source")return emit("grab-"+option.value);
  if(c.phase==="browse")return emit("browse-"+option.value);
  if(c.phase==="select")return emit(rule.select+"-"+option.value);
  return false;
 }
 function deviceChoiceButton(opt,index){
  const boundNonce=state.nonce;
  const b=doc.createElement("button");b.type="button";b.dataset.option=String(index);
  b.className="questChoice questDeviceChoice";
  const n=doc.createElement("span");n.className="questOptionNumber";n.textContent=String(index+1);
  const label=doc.createElement("span");label.className="questChoiceLabel";label.textContent=opt.label;
  const mode=state.control.mode,style=mode==="match"?wireStyle(opt.label):null;
  if(style){b.style.setProperty("--wire",style[1]);b.classList.add("wireChoice");}
  b.append(n);dressOption(b,state);b.append(label);
  b.setAttribute("aria-keyshortcuts",digitPad(state)?opt.label:String(index+1));
  b.setAttribute("aria-pressed",String(state.control.selected===opt.value));
  b.addEventListener("click",()=>{if(state?.nonce===boundNonce)deviceChoice(index);});return b;
 }
 function deviceButton(label,id,command,hold=false){
  const boundNonce=state.nonce;
  const b=doc.createElement("button");b.type="button";b.id=id;b.textContent=label;
  b.className="questChoice questDeviceCommand";
  if(hold)b.prepend(wardIcon("tap"));
  if(!hold)b.addEventListener("click",()=>{if(state?.nonce===boundNonce)emit(command);});
  else{
   b.addEventListener("pointerdown",e=>{if(e.button!==0||state?.nonce!==boundNonce)return;b.setPointerCapture(e.pointerId);startRawHold(command,"pointer:"+e.pointerId,b);});
   for(const event of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(event,e=>stopHold("pointer:"+e.pointerId));
   b.addEventListener("click",e=>{if(e.detail===0&&state?.nonce===boundNonce)emit(command);});
  }
  return b;
 }
 function syncDeviceState(){
  const c=state.control;
  if(!c)return;
  if(c.phase==="dial")syncDial(visual,c,orderedDeviceOptions(spec()));
  if(c.phase==="pipe"&&choices.dataset.revision!==String(c.revision)){
    updatePipes(choices,c,clue);choices.dataset.revision=String(c.revision);
  }
  if(c.phase==="work"){
    const progress=Math.round(100*Math.max(0,Math.min(1,1-state.remaining/state.duration)));
    if(panel.style.getPropertyValue("--held")!==progress+"%")panel.style.setProperty("--held",progress+"%");
    const label=visual.querySelector(".workPercent");
    if(label&&label.textContent!==progress+"%")label.textContent=progress+"%";
  }
 }
 function dragToChoice(handle){
  // Dragging a real cable/lever to a displayed terminal is an alternative
  // to the accessible tap/keyboard choice; no hidden answer is selected.
  const boundNonce=state.nonce;let pointer=null,initial,hover;
  const under=e=>doc.elementFromPoint(e.clientX,e.clientY)?.closest("#questChoices [data-option]");
  function end(){
    pointer=null;handle.classList.remove("dragging");handle.style.transform="";
    hover?.classList.remove("dropTarget");hover=null;
  }
  handle.addEventListener("pointerdown",e=>{
    if(e.button!==0||pointer!=null||state?.nonce!==boundNonce)return;
    pointer=e.pointerId;initial=e;handle.setPointerCapture(pointer);handle.classList.add("dragging");
  });
  handle.addEventListener("pointermove",e=>{
    if(e.pointerId!==pointer||state?.nonce!==boundNonce)return;
    const [dx,dy]=logicalDelta(e.clientX-initial.clientX,e.clientY-initial.clientY,doc.documentElement.classList.contains("turned"));
    handle.style.transform="translate("+dx+"px,"+dy+"px) scale(.86)";
    hover?.classList.remove("dropTarget");hover=under(e);hover?.classList.add("dropTarget");
  });
  handle.addEventListener("pointerup",e=>{
   if(e.pointerId!==pointer)return;
   const target=under(e);end();
   if(target&&state?.nonce===boundNonce)deviceChoice(Number(target.dataset.option));
  });
  for(const name of ["pointercancel","lostpointercapture"])handle.addEventListener(name,end);
 }
 function deviceVisual(type){
  const c=state.control,mode=c.mode,option=spec().find(o=>o.value===c.selected);
  visual.replaceChildren();visual.hidden=true;
  if(c.phase==="work"){
    visual.hidden=false;
    visual.append(part("questDeviceReceipt",wardIcon("check"),part("lockedValue",option?.label||"พร้อม"),part("workPercent","0%")));
    return;
  }
  if(c.phase==="pipe"){
    delete choices.dataset.revision;
    pipeGrid(visual,choices,c,rotatePipe);return;
  }
  if(c.phase==="dial"){
   visual.hidden=false;visual.replaceChildren();
   const dial=doc.createElement("div");dial.className="questDeviceDial";dial.setAttribute("role","img");dial.setAttribute("aria-label","หน้าปัดปรับค่า");
   const needle=doc.createElement("i");needle.id="questDeviceNeedle";dial.append(needle);
   dialReadout(visual,state,dial);
   const boundNonce=state.nonce;let angle=null,carry=0,pointer=null;
   function at(e){const p=logicalPoint(e.clientX,e.clientY,dial.getBoundingClientRect(),doc.documentElement.classList.contains("turned"));return Math.atan2(p.y-dial.clientHeight/2,p.x-dial.clientWidth/2);}
   dial.addEventListener("pointerdown",e=>{if(e.button!==0||state?.nonce!==boundNonce)return;pointer=e.pointerId;dial.setPointerCapture(pointer);angle=at(e);carry=0;});
   dial.addEventListener("pointermove",e=>{if(pointer!==e.pointerId||angle==null||state?.nonce!==boundNonce)return;const next=at(e);carry+=Math.atan2(Math.sin(next-angle),Math.cos(next-angle));angle=next;
    if(Math.abs(carry)>.42&&emit(carry>0?"dial-next":"dial-prev"))carry=0;});
   for(const event of ["pointerup","pointercancel","lostpointercapture"])dial.addEventListener(event,()=>{angle=null;pointer=null;carry=0;});
   syncDeviceState();return;
  }
  if(c.phase==="source"||c.phase==="select"&&mode==="match"){
   visual.hidden=false;visual.replaceChildren();
   const wire=doc.createElement("div");wire.className="questDeviceWire";
   const source=spec().find(o=>o.value===c.source),style=wireStyle(source?.label);
   if(style)wire.style.setProperty("--wire",style[1]);
   const plug=doc.createElement("span");plug.className="questWirePlug";plug.textContent=source?.label||"สายไฟ";
   plug.prepend(wardIcon("plug"));
   wire.append(part("wireLead"),plug);visual.append(wire);
   if(c.phase==="select"){plug.classList.add("draggable");dragToChoice(plug);}
   return;
  }
  if(c.phase==="select"&&mode==="lever"){
   visual.hidden=false;visual.replaceChildren();
   const handle=doc.createElement("div");handle.className="questLeverHandle";handle.textContent="↔  คันโยก";
   visual.append(handle);dragToChoice(handle);return;
  }
  if(digitPad(state)||type==="cctv")makeVisual(type,spec());
 }
 function rotatePipe(i){
  if(state?.control?.phase==="pipe")emit("rotate-"+i+"-cw-"+state.control.revision);
 }
 function renderDevice(type){
  const c=state.control,rule=deviceRule();if(!rule)return;
  panel.dataset.device=c.mode;panel.dataset.devicePhase=c.phase;
  panel.classList.toggle("deviceFault",!!state.notice);
  panel.classList.toggle("hasFeed",Number.isInteger(state.camera));
  const category=TYPES[type]?.[0]||"ภารกิจ";
  kind.replaceChildren(wardIcon(type),part("wardType",category),part("phaseTitle",c.phase==="work"?"ยืนยัน":rule.title));
  clue.hidden=!clue.textContent||c.phase==="work";
  if(c.phase==="pipe"){clue.hidden=false;clue.replaceChildren("หมุนท่อให้ครบ 9 ช่อง",waterGauge());}
  deviceVisual(type);
  if(c.phase==="pipe")return;
  if(c.phase==="dial"){
   choices.append(deviceButton("↶ ซ้าย","questDialPrev","dial-prev"),deviceButton("ขวา ↷","questDialNext","dial-next"),
    deviceButton("ยืนยันค่า","questDeviceConfirm","dial-lock"));return;
  }
  if(c.phase==="work"){
   const command=rule.work+"-"+c.selected;
   choices.append(deviceButton(rule.action,"questWorkAction",command,true));return;
  }
  const order=spec().map((opt,index)=>({opt,index}));
  if(digitPad(state))order.sort((a,b)=>digitOrder(a.opt.value)-digitOrder(b.opt.value));
  for(const {opt,index} of order)choices.append(deviceChoiceButton(opt,index));
  if(c.phase==="browse"){
   const b=deviceButton("ยืนยันกล้องที่เลือก","questDeviceConfirm","camera-lock");b.disabled=!c.selected;choices.append(b);
  }
 }
 function render(){
   const type=state.type,[label,glyph]=TYPES[type]||["ภารกิจ","◇"];
   const visualType=state.visual||type;panel.dataset.type=type;panel.dataset.visual=visualType==="keypad"&&!digitPad(state)?"record-id":visualType;title.textContent=text(state.title)||label;kind.textContent=glyph+"  "+label;
   prompt.textContent=text(state.prompt);clue.textContent=text(state.clue);clue.hidden=!clue.textContent||type==="documents";
   choices.replaceChildren();selected=-1;
   if(state.control){renderDevice(type);return;}
   delete panel.dataset.device;delete panel.dataset.devicePhase;panel.classList.remove("deviceFault","hasFeed");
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
  const sig=JSON.stringify([next.id,next.nonce,next.type,next.stage,next.steps,next.prompt,next.clue,next.options,next.camera,next.visual,next.notice,next.feedback,next.control?.mode,next.control?.phase,next.control?.selected]);
  if(sig!==signature){
    const hadFocus=choices.contains(doc.activeElement);
    if(state.control)stopHold();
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
  if((next.control||["fuse","wires","generator"].includes(next.type))&&typeof next.notice==="string"&&next.notice.includes("ไม่ตรงเบาะแส")&&mistakeNonce!==next.nonce){
    mistakeNonce=next.nonce;panel.classList.add("questSpark");
    if(sparkTimer!=null)clearTimeout(sparkTimer);
    sparkTimer=setTimeout(()=>{panel.classList.remove("questSpark");sparkTimer=null;},280);
    onMistake();
  }
  const ratio=Math.max(0,Math.min(1,Number(next.progress)||0));
  meter.value=ratio;stage.textContent=(Math.min(next.steps,next.stage+1))+" / "+next.steps;
  countdown.textContent=next.remaining>1e-8?Math.ceil(next.remaining*10)/10+" วิ":"พร้อม";
  syncDeviceState();syncReady();
 }
 function key(event){
   if(!state)return false;
   const code=event.code;
   if(event.target?.closest?.(".taskLinkAssistCancel")&&["Enter","Space"].includes(code))return false;
   if(code==="Escape"){event.preventDefault();if(!event.repeat)emit("cancel",true);return true;}
   // Preserve push-to-toggle microphone while the task window is open; all
   // movement/belt/attack keys otherwise belong to the panel.
   if(code==="KeyV")return false;
   if(state.control){
    const c=state.control;
    if(code==="Tab"){
      event.preventDefault();stopHold();
      const assist=panel.querySelector(".taskLinkAssist:not([hidden]) .taskLinkAssistCancel:not([hidden]):enabled");
      const list=[...choices.querySelectorAll("button:enabled"),cancel,...(assist?[assist]:[])];
      const i=list.indexOf(doc.activeElement);
      list[(i+list.length+(event.shiftKey?-1:1))%list.length].focus();return true;
    }
    if(code==="Enter"&&["dial","browse"].includes(c.phase)){
      event.preventDefault();if(!event.repeat)el("questDeviceConfirm")?.click();return true;
    }
    if(c.phase==="pipe"&&/^(Digit|Numpad)[1-9]$/.test(code)){
      event.preventDefault();if(!event.repeat)rotatePipe(Number(code.at(-1))-1);return true;
    }
    if(c.phase==="dial"&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(code)){
     event.preventDefault();if(!event.repeat)emit(code==="ArrowLeft"||code==="ArrowDown"?"dial-prev":"dial-next");return true;
    }
    if(c.phase==="work"&&["Space","Enter"].includes(code)){
     event.preventDefault();if(!event.repeat)startRawHold(deviceRule().work+"-"+c.selected,"key:"+code,el("questWorkAction"));return true;
    }
    if(/^Digit[0-9]$/.test(code)||/^Numpad[0-9]$/.test(code)){
     event.preventDefault();if(!event.repeat){const d=code.at(-1);deviceChoice(digitPad(state)?spec().findIndex(o=>o.value==="digit-"+d):Number(d)-1);}return true;
    }
    if(["Enter","Space","Tab"].includes(code))return true;
    // Let existing arrow focus handler below navigate actual device buttons.
   }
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
 let selected=null,enabled=false,tab="tasks",entries=[],rows=new Map(),lastHud="",suggested=null,viewer=null;
 const states={open:"ว่าง",working:"กำลังทำ",done:"เสร็จ",locked:"ล็อก"};
 const routeTask=t=>t.route!=null||String(t.id).startsWith("hospital:route:");
 const optionalTask=t=>!routeTask(t)&&!!t.optional;
 const requiredTask=t=>!routeTask(t)&&!t.optional;
 const trackable=t=>["open","working"].includes(t.status)||t.type==="exit"&&t.status==="done";
 const titleFor=t=>t.type==="exit"&&t.status==="done"?"หนีได้ · "+({"0":"ประตูหน้า","1":"ทางออกฉุกเฉิน","2":"ลานจอดรถ","3":"เฮลิคอปเตอร์"}[t.route]||t.title):t.title;
 const mainHeading=doc.createElement("h4"),routeHeading=doc.createElement("h4"),optionalHeading=doc.createElement("h4");
 mainHeading.className=routeHeading.className=optionalHeading.className="questTrackHeading";
 const recommend=doc.createElement("button");recommend.type="button";recommend.className="questRecommendation";recommend.hidden=true;recommend.onclick=()=>{if(suggested)select(suggested);};
 list.append(recommend,mainHeading,routeHeading,optionalHeading);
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
  if(!task||!trackable(task))return false;
  selected=selected===id?null:id;
  updateHud();updateRows();onTrack(selected);return true;
 }
 function updateHud(){
  const main=counts(entries.filter(requiredTask)),routes=counts(entries.filter(routeTask)),optional=counts(entries.filter(optionalTask)),exits=counts(entries.filter(t=>t.type==="exit"));
  const unlocked=main.total>0&&main.done===main.total||routes.open+routes.working+routes.done>0;
  const total="หลัก "+main.done+"/"+main.total+" · ว่าง "+main.open+" · ทำอยู่ "+main.working+" · ล็อก "+main.locked;
  if(summary.textContent!==total)summary.textContent=total;
  const heading="ภารกิจหลัก "+main.done+"/"+main.total;
  const routeTitle=unlocked?"เลือกทางหนี · เปิดแล้ว "+exits.done+"/"+exits.total:"ทางหนี · ล็อกจนภารกิจหลักครบ";
  const optTitle="หลักฐานเสริม (ไม่บังคับ) "+optional.done+"/"+optional.total;
  if(mainHeading.textContent!==heading)mainHeading.textContent=heading;
  if(routeHeading.textContent!==routeTitle)routeHeading.textContent=routeTitle;
  routeHeading.hidden=!routes.total;optionalHeading.hidden=!optional.total;if(optionalHeading.textContent!==optTitle)optionalHeading.textContent=optTitle;
  // Pure local suggestion, never reservation or automatic tracking.
  const available=entries.filter(t=>(t.status==="open"||t.type==="exit"&&t.status==="done")&&t.owner==null&&[t.x,t.z,t.floor].every(Number.isFinite));
  const distance=t=>Math.hypot(t.x-viewer.x,t.z-viewer.z)+Math.abs(t.floor-viewer.floor)*40;
  const nearest=viewer&&[viewer.x,viewer.z,viewer.floor].every(Number.isFinite)?available.sort((a,b)=>Number(optionalTask(a))-Number(optionalTask(b))||Number(b.type==="exit"&&b.status==="done")-Number(a.type==="exit"&&a.status==="done")||distance(a)-distance(b)||a.id.localeCompare(b.id))[0]:null;
  suggested=nearest?.id??null;recommend.hidden=!nearest;
  if(nearest){const value="แนะนำงานว่างใกล้คุณ · "+titleFor(nearest)+" · "+labelLocation(nearest);if(recommend.textContent!==value)recommend.textContent=value;}
  const chosen=entries.find(x=>x.id===selected);
  const value=chosen?titleFor(chosen)+" · "+labelLocation(chosen)+((chosen.status==="working"||chosen.type==="exit")&&chosen.status!=="done"?" · "+Math.min(99,Math.floor((chosen.progress||0)*100))+"%":""):
   unlocked&&routes.total?"ทางหนีเปิดแล้ว "+exits.done+"/"+exits.total+" · เลือกทางเดียวที่ต้องการ":
   heading+" · ว่าง "+main.open+" · ทำอยู่ "+main.working;
  if(value!==lastHud){lastHud=value;track.textContent=value;track.title=value+" · ดูทั้งหมด (M)";}
 }
 function initializeRow(task){
  const row=doc.createElement("button");row.type="button";row.className="questTrackRow";row.dataset.id=task.id;
  const title=doc.createElement("strong"),status=doc.createElement("span"),location=doc.createElement("small"),owner=doc.createElement("small"),meter=doc.createElement("progress"),reason=doc.createElement("small");
  reason.className="questLockReason";status.className="questRowStatus";owner.className="questRowOwner";location.className="questRowLocation";
  meter.max=1;meter.setAttribute("aria-label","ความคืบหน้าภารกิจ");
  row.append(title,status,location,owner,reason,meter);row.onclick=()=>select(task.id);
  const record={row,title,status,location,owner,meter,reason};rows.set(task.id,record);return record;
 }
 function updateRows(){
  const ids=new Set(entries.map(t=>t.id));
  for(const [id,r] of rows)if(!ids.has(id)){r.row.remove();rows.delete(id);}
  for(const t of entries){
   const r=rows.get(t.id)||initializeRow(t),progress=t.status==="done"?1:Math.max(0,Math.min(1,Number(t.progress)||0));
   const exit=t.type==="exit",status=exit&&t.status==="done"?"เปิดแล้ว":exit&&progress>0&&t.status==="open"?"พักงาน":states[t.status]||states.open;
   const values=[titleFor(t),status,labelLocation(t),t.owner!=null?"ผู้ทำ: "+labelOwner(t.owner):t.status==="open"?"ยังไม่มีผู้ทำ":"",t.status==="done"?100:Math.min(99,Math.floor(progress*100)),t.status==="locked"?text(t.lockReason):""];
   const sig=JSON.stringify([values,t.status,selected===t.id]);
   if(sig!==r.sig){
    r.sig=sig;r.title.textContent=values[0];r.status.textContent=values[1]+((t.status==="working"||exit&&t.status==="open")?" "+values[4]+"%":"");
    r.location.textContent=values[2];r.owner.textContent=values[3];r.meter.value=progress;r.reason.textContent=values[5];r.reason.hidden=!values[5];
    r.row.dataset.status=t.status;r.row.setAttribute("aria-pressed",String(selected===t.id));
    r.row.disabled=!trackable(t);
   }
  }
  const ordered=[...entries.filter(requiredTask),...entries.filter(routeTask),...entries.filter(optionalTask)];
  const nextOrder=JSON.stringify(ordered.map(t=>t.id));
  if(nextOrder!==rowOrder){
    rowOrder=nextOrder;list.append(recommend,mainHeading);
    for(const t of ordered.filter(requiredTask))list.append(rows.get(t.id).row);
    list.append(routeHeading);
    for(const t of ordered.filter(routeTask))list.append(rows.get(t.id).row);
    list.append(optionalHeading);for(const t of ordered.filter(optionalTask))list.append(rows.get(t.id).row);
  }
 }
 function update(next,isEnabled,actor=null){
  viewer=actor;enabled=!!isEnabled;hud.hidden=tabs.hidden=!enabled;
  if(!enabled){entries=[];selected=null;suggested=null;recommend.hidden=true;applyTab();updateRows();return;}
  entries=Array.isArray(next)?next.filter(q=>q&&typeof q.id==="string").slice(0,120):[];
  if(selected&&!entries.some(q=>q.id===selected&&trackable(q)))selected=null;
  applyTab();updateHud();updateRows();
 }
 function reset(){selected=null;tab="tasks";update([],false);}
 return {update,reset,select,get selected(){return selected;}};
}
