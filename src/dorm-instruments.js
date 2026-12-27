// The bench renders only the player's public projection, never the host board.
import { zoneNames } from "./dorm-plan.js";

const glyphs={
  combination:"M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20M12 2v4M2 12h4m12 0h4M12 18v4M14 10l3-3m-2 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  match:"M4 7h16v10H4zM7 7v10m10-10v10M2 10v4m20-4v4M7 12h2l2-2 2 4 2-2h2",
  vent:"M12 10c-2-3-6-5-3-8 7-1 10 4 5 9m0 1c4-1 7-3 8 1-2 7-8 7-9 1m-2 0c-1 4-1 8-5 6-5-5-2-10 4-8M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  pins:"M5 3v8m0 4v6M2 11h6v4H2zM12 3v3m0 4v11M9 6h6v4H9zM19 3v12m0 4v2m-3-6h6v4h-6z",
  circuit:"M13 2 4 14h7l-1 8 10-13h-8z",
  register:"M5 3h15v18H5zM3 7h4m-4 5h4m-4 5h4m3-10h7m-7 4h7m-7 4h4",
  frames:"m3 4 18 6-3 6L1 10zM16 16l-2 4-6-2 2-4M4 12v6H2m19-7 2-1-2 7-2-2",
  splice:"M2 5h20v15H2zM5 20l2-5h10l2 5M8 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M19 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M10 10h4",
  pairs:"M6 3h15v15H6zM3 7v14h14M6 14l5-5 3 3 2-2 5 5M17 6h.5",
  echo:"M5 10a7 7 0 1 1 14 0c0 4 2 6 2 7H3c0-1 2-3 2-7M10 20q2 3 4 0M12 2V1",
  keypad:"M5 3h14v18H5zM8 7h8m-8 4h.1m3.9 0h.1m3.9 0h.1M8 15h.1m3.9 0h.1m3.9 0h.1M12 18h.1",
  tune:"M12 14v8m-2-10a2 2 0 1 1 4 0 2 2 0 1 1-4 0M8 7q-5 5 0 10M16 7q5 5 0 10M5 4q-8 8 0 16M19 4q8 8 0 16",
  timing:"M2 12h4l3-9 5 18 3-12 2 3h3",
  balance:"M4 19a10 10 0 1 1 16 0H4zM12 13l5-5m-7 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M12 5v2M5 12h1m12 0h1M7 7l1 1",
  smoke:"M3 19h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 0-3-3M3 6h5a2 2 0 1 0-2-2",
  replay:"M4 10a8 8 0 1 1 1 7M4 4v6h6",
  arrow:"M12 21V3M5 10l7-7 7 7",
  key:"M10 14l9-9 2 2m-5 1 2 2M11 17a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  flatKey:"M10 14l9-9 2 2m-5 1 2 2M2 16l4-4 6 6-4 4z",
  starKey:"M10 14l9-9 2 2m-5 1 2 2M3 12l4 2 4-2-1 5 1 4-4-2-4 2 1-4z",
  squareKey:"M10 14l9-9 2 2m-5 1 2 2M3 13h8v8H3z",
  sealed:"M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3zM4 4l1 1m14 0 1-1M4 20l1-1m14 0 1 1",
  clock:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2"
};
const ns="http://www.w3.org/2000/svg";
function svg(viewBox,cls){
  const el=document.createElementNS(ns,"svg");
  el.setAttribute("viewBox",viewBox);
  el.setAttribute("aria-hidden","true");
  el.setAttribute("class",cls);
  return el;
}
function path(el,d,cls){
  const p=document.createElementNS(ns,"path");
  p.setAttribute("d",d);p.setAttribute("class",cls);
  el.append(p);
}
export function workIcon(type){
  const el=svg("0 0 24 24","workIcon");
  path(el,glyphs[type],"outline");
  return el;
}
function part(cls,...children){
  const el=document.createElement("span");
  el.className=cls;el.append(...children);return el;
}
const row=(n,make)=>Array.from({length:n},(_,i)=>make(i));
const serial=n=>String(n).padStart(2,"0");
const colors={"●":"#a9efb6","▲":"#ffa66f","◆":"#85dafa","■":"#ffda7c"};
const arrows=["↑","→","↓","←"];
const ducts={"─":"ซ้าย ขวา","│":"บน ล่าง","└":"บน ขวา","┌":"ขวา ล่าง","┐":"ล่าง ซ้าย","┘":"ซ้าย บน"};
const photos={"★":"ดาว","☾":"จันทร์เสี้ยว","✿":"ดอกไม้","♜":"เรือ","△":"สามเหลี่ยม","◉":"วงกลม","◇":"ข้าวหลามตัด","✚":"กากบาท"};
const symbols=["วงกลม","สามเหลี่ยม","ข้าวหลามตัด"];

function timeline(v){
  return part("workSlots",...row(v.total,i=>{
    const used=i<v.count, current=i===v.count;
    const text=used?v.buttons[v.marks[i]]:null;
    const label=v.type==="match"?(used?"✓":serial(i+1)):text?.slice(0,5)??"––:––";
    const cell=part(used?"done":current?"next":"",label);
    if(text)cell.title=text;
    return cell;
  }));
}
function ledgerPage(title,entries){
  return part("ledgerPage",part("pageTitle",title),...entries.map(r=>
    part("entryLine",part("roomNo",String(r.room)),r.name)));
}
export function waveform(strength){
  const el=svg("0 0 240 50","radioWave");
  el.setAttribute("preserveAspectRatio","none");
  let d="";
  for(let x=0;x<=240;x++){
    const noise=Math.sin(7.25*x)*Math.cos(x*3.59);
    const y=25+20*((1-strength)*noise+strength*Math.sin(x*.13));
    d+=(x?"L":"M")+x+" "+y.toFixed(1);
  }
  path(el,d,"trace");return el;
}

export function updateReadout(dock,v){
  const {type,readout,count,buttons}=v;
  dock.hidden=type==="pins"||type==="circuit"&&!!v.turns;
  dock.setAttribute("aria-label",readout);
  switch(type){
    case "combination":{
      let wheel=dock.querySelector(".vaultWheel");
      if(!wheel){
        wheel=part("vaultWheel",...row(8,i=>{
          const label=part("vaultDigit",String(i));
          label.style.setProperty("--a",i*45+"deg");return label;
        }),part("vaultPointer"));
        dock.replaceChildren(wheel,part("vaultGuide",part("vaultLabel","รหัสตามป้าย"),part("vaultDigits")));
      }
      const last=parseFloat(wheel.style.getPropertyValue("--a"))/45;
      const change=((v.position-last)%8+8)%8;
      const angle=Number.isFinite(last)?last+(change>4?change-8:change):v.position;
      wheel.style.setProperty("--a",angle*45+"deg");
      dock.querySelector(".vaultDigits").replaceChildren(...v.targets.map((t,i)=>part(i<count?"done":i===count?"next":"",String(t))));
      break;
    }
    case "vent":{
      const terminal=(cls,i,icon,label)=> {
        const marker=part(cls,workIcon(icon),part("terminalName",label));
        marker.style.gridRow=1+Math.floor(i/3);
        return marker;
      };
      dock.replaceChildren(terminal("inlet",v.inlet,"smoke",v.presentation?.ventLabels?.[0]??"ควันเข้า"),terminal("outlet",v.outlet,"vent",v.presentation?.ventLabels?.[1]??"พัดลม"));break;
    }
    case "match":{
      const target=buttons.find(s=>readout.endsWith(s));
      if(!target){dock.textContent=readout;break;}
      const socket=part("socket",part("socketLabel",readout.slice(0,-target.length)),part("targetPart",target));
      socket.style.setProperty("--tone",colors[target[0]]||"var(--amber)");
      dock.replaceChildren(socket,timeline(v));break;
    }
    case "frames":case "splice":
      dock.replaceChildren(part("sourceName",workIcon(type),readout.split(type==="frames"?"/":"·")[0].trim()),timeline(v));break;
    case "register":
      dock.replaceChildren(ledgerPage(v.presentation?.registerTitles?.[0]??"ทะเบียนผู้เช่า",[v.ledger.source]),ledgerPage(v.presentation?.registerTitles?.[1]??"รายชื่ออพยพ",v.ledger.records));break;
    case "tune":
      dock.replaceChildren(part("frequency",(90+v.dial/10).toFixed(1),part("unit","MHz")),waveform(v.strength/100));break;
    case "balance":
      dock.replaceChildren(part("pressure","แรงดัน ",part("value",String(v.pressure))," bar"),workIcon("balance"),
        part("pressure","เป้าหมาย ",part("value",String(v.goal))," bar"));break;
    case "keypad":
      if(!v.rooms){dock.textContent=readout;break;}
      dock.replaceChildren(part("roomList",v.presentation?.keypadHint??v.rooms.join(" › ")),
        part("codeDigits",...row(v.total,i=>part(i===count?"next":"",v.code[i]??"–"))));break;
    case "echo":
      if(!v.echoed){dock.textContent=readout;break;}
      dock.replaceChildren(...row(v.total,i=>{
        const playing=i===v.beat&&v.pulse>=0;
        return part(playing?"lit":i<count?"done":"",playing?buttons[v.pulse]:buttons[v.echoed?.[i]]??"·");
      }));break;
    case "timing":case "pairs":
      dock.replaceChildren(part("sourceName",readout.split("/")[0].trim()),
        part("workLights",...row(type==="timing"?v.total:v.total/2,i=>part((type==="timing"?count:count/2)>i?"done":""))));break;
    default:dock.textContent=readout;
  }
}

export function pipe(tile){
  const el=svg("0 0 100 100","duct");
  const straight="─│".includes(tile);
  const d=straight?"M0 50H100":"M50 0V26Q50 50 74 50H100";
  for(const cls of ["rim","steel","bore","smoke"])path(el,d,cls);
  path(el,straight?"M9 31V69M91 31V69":"M31 9H69M91 31V69","joint");
  return el;
}
// Monochrome contact prints for the three archived feeds. The illustrations
// use only the caption on that clip, never live actor positions.
function cameraStill(phase,caption){
  const el=svg("0 0 84 44","cameraStill");
  path(el,"M0 0h84v44H0z","wall");
  path(el,"M0 0h84L54 13H30zM0 44l30-16h24l30 16z","shade");
  path(el,"M4 3l13 5v28L4 43zM21 10l6 2v19l-6 3zM80 3 67 8v28l13 7zM63 10l-6 2v19l6 3z","dark");
  path(el,"M32 2h20l-4 3H36zM38 9h8l-1 1h-6zM7 10l7 2v4l-7-1zM70 12l7-2v5l-7 1z","light");
  if(phase===0){
    path(el,"M29 12h26v17H29z","dark");
    path(el,"M30 17h24v1H30zM30 20h24v1H30zM30 23h24v1H30zM30 26h24v1H30z","wall");
  }else{
    path(el,"M34 11h16v18H34z","dark");
    path(el,"M36 13h12v15H36z","shade");
  }
  if(phase===2||caption.includes("ดาว"))path(el,"M42 13l1.3 3.6H47l-3 2.2 1 3.7-3-2.2-3 2.2 1-3.7-3-2.2h3.7z","light");
  if(caption.includes("ควัน"))path(el,"M5 41q6-13 18-10t2-6q8-10 18-3t16 4q19-13 25 14z","mist");
  if(caption.includes("โซ่"))path(el,"M12 22l54 4v2l-54-4zM17 28l52-8v2l-52 8z","light");
  if(/แม่|รปภ|คน/.test(caption)){
    const x=caption.includes("วิ่ง")?51:30;
    path(el,"M0 0a3 3 0 1 1 .1 0L5 13H2l1 7H1l-2-6-2 6h-2l2-7h-2z","dark");
    el.lastChild.setAttribute("transform","translate("+x+" 17)");
  }
  if(/เมย์|เด็ก/.test(caption))path(el,"M44 24a2.5 2.5 0 1 1 .1 0l4 9h-2v4h-1v-4h-2v4h-1v-4h-2z","dark");
  return el;
}
const lines=Array.from({length:24},(_,i)=>Math.round(2+10*Math.abs(Math.sin(i*4.3)*Math.sin(i*.3))));
function clip(v,label,i){
  const art=v.type==="frames"?(v.presentation?part("cameraStill",workIcon("frames")):cameraStill(v.phaseIndex,label)):part("tapeSignal",...lines.map((_,j)=>{
    const bar=part("");bar.style.height=lines[(i*5+j)%lines.length]+"px";return bar;
  }));
  return part("clip",part("clipTime",label.slice(0,5),art),part("clipNote",label.slice(5).trim()));
}
// Use the shortest quarter-turn across the 270° to 0° boundary.
export function orient(el,index,straight=false){
  const last=parseInt(el.style.getPropertyValue("--angle"))/90;
  if(Number.isFinite(last)){
    const period=straight?2:4;
    const change=((index-last)%period+period)%period;
    index=last+(change===3?-1:change);
  }
  el.style.setProperty("--angle",index*90+"deg");
}
function hardware(v,i){
  const s=v.buttons[i];
  switch(v.type){
    case "match":
      if(v.presentation?v.presentation.variant==="key":v.id==="rearKey"){
        const shape={"02":"key","05":"flatKey","07":"starKey","09":"squareKey"}[s.slice(-2)];
        return [workIcon(shape??"key"),part("partLabel",s)];
      }
      if(v.presentation?.variant==="audit"||!v.presentation&&v.id.startsWith("audit"))return [part("tagShape",s[0]),part("partLabel",s.slice(1).trim())];
      if(v.presentation?.matchStyle==="tags")return [workIcon("match"),part("partLabel",s)];
      return [part("fuseGlass",part("wire")),part("partLabel",s)];
    case "pins":return [part("pinScale",part("pinSlot",part("pinTarget"),part("pinGrip"))),
      part("pinNumbers",part("pinValue")," / ",part("pinGoal",String(v.goal[i])))];
    case "circuit":
      if(!v.turns)return [part("breaker"),part("partLabel",s??(v.presentation?.zoneLabels?.[i]??zoneNames[i]??"วงจร "+(i+1))+" ✓")];
      if(i===v.turns.length)break;
      return [part("bearing",arrows[v.goal[i]]),part("knob",workIcon("arrow"))];
    case "vent":return [pipe(s)];
    case "frames":case "splice":return [clip(v,s,i)];
    case "pairs":return [part("print")];
    case "echo":return i<3?[part("lamp",s)]:[workIcon("replay"),s];
    case "keypad":return [s];
    case "balance":if(i!==2)return [part("valve"),s];break;
    case "timing":return [workIcon("circuit"),s];
  }
  return [part("partLabel",s)];
}

export function updateKey(el,v,i,build){
  const {type,buttons,turns,goal,pins}=v,s=buttons[i],picked=v.marks.includes(i);
  const complete=picked||pins&&pins[i]===goal[i]||turns&&i<turns.length&&turns[i]===goal[i];
  const confirm=(type==="combination"&&i===2)||(turns&&i===turns.length)||(type==="tune"&&i===4)||(type==="balance"&&i===2)||(type==="keypad"&&i===11)||type==="timing";
  const ready=type==="combination"?v.position===v.targets[v.count]:turns?v.count===v.total:type==="keypad"?v.count===v.total:v.strength===100||type==="balance"&&v.pressure===goal;
  const label=s??(v.presentation?.zoneLabels?.[i]??zoneNames[i]??"วงจร "+(i+1))+" เปิดแล้ว";
  const shortcut=type==="keypad"?(i===11?"Enter":i===9?"Backspace":s):String(i+1);
  if(build||type==="circuit"&&!turns&&el.dataset.zone!==label){
    const key=document.createElement("kbd");key.textContent=shortcut;key.hidden=type==="keypad";
    el.replaceChildren(key,...hardware(v,i));
    el.style.touchAction=v.gestures[i]==="tap"?"manipulation":"none";
    el.setAttribute("aria-keyshortcuts",shortcut);
    if(type==="circuit"&&!turns)el.dataset.zone=label;
  }
  // aria-disabled keeps focus on a key during brief host cooldowns. Permanent
  // locks also use disabled so Tab skips already docked parts.
  el.disabled=picked||!s;
  el.setAttribute("aria-disabled",String(el.disabled||v.busy));
  el.classList.toggle("picked",picked);
  el.classList.toggle("aligned",!!complete);
  el.classList.toggle("confirm",!!confirm);
  el.classList.toggle("ready",!!(confirm&&ready));
  el.classList.toggle("lit",v.pulse===i);
  let name=label;
  if(type==="match")el.style.setProperty("--tone",colors[s[0]]||"var(--amber)");
  if(type==="pins"){
    el.style.setProperty("--pin",pins[i]*20+"%");
    el.style.setProperty("--goal",goal[i]*20+"%");
    el.querySelector(".pinValue").textContent=pins[i];
    name="สลัก "+(i+1)+" ระดับ "+pins[i]+" เป้าหมาย "+goal[i];
  }
  if(type==="circuit"&&turns&&i<turns.length){
    orient(el,turns[i]);
    name="ขั้ว "+(i+1)+" "+arrows[turns[i]]+" เป้าหมาย "+arrows[goal[i]];
  }
  if(type==="vent"){
    const lit=v.flow.includes(i);
    el.classList.toggle("flow",lit);
    const straight="─│".includes(s);
    orient(el,(straight?"─│":"└┌┐┘").indexOf(s),straight);
    name="ท่อ "+(i+1)+" "+ducts[s]+(lit?" มีควัน":"");
  }
  if(type==="pairs"){
    const face=el.querySelector(".print");
    el.classList.toggle("faceUp",s!=="?");
    if(s==="?")face.replaceChildren(workIcon("sealed"));else face.textContent=s;
    name="รูป "+(i+1)+" "+(photos[s]||"คว่ำอยู่");
  }
  if(type==="echo"&&i<3)name=symbols[i];
  el.setAttribute("aria-label",name+(complete?" ✓":""));
}

export function instrumentStatus(v){
  let {count,total}=v;
  if(v.type==="pairs"){count/=2;total/=2;}
  const fraction=count/total;
  if(v.type==="tune")return ["สัญญาณ "+v.strength+"%",v.strength/100];
  if(v.type==="balance")return [v.pressure===v.goal?"พอดีแล้ว":"ปรับแรงดัน",1-Math.abs(v.pressure-v.goal)/14];
  if(v.type==="circuit"&&!v.turns)return ["เลือกโซน",0];
  const unit={vent:" ช่อง",register:" คน",pairs:" คู่",frames:" ภาพ",splice:" ชิ้น"}[v.type]||"";
  return [count+" / "+total+unit,fraction];
}
export function gestureHint(v){
  if(v.type==="combination")return "ลากซ้าย–ขวา หรือกด ← → · Enter";
  if(v.type==="timing")return "แตะ หรือกด Space";
  if(v.type==="keypad")return "กดตัวเลข · Enter ยืนยัน";
  if(v.type==="echo"&&v.beat!=null)return "รอให้ไฟกะพริบครบ";
  return {turn:v.type==="tune"?"แตะ หรือลากซ้าย–ขวา":"แตะเพื่อหมุน หรือลากซ้าย–ขวา",
    lift:"แตะเพื่อยก หรือลากขึ้น–ลง",pump:"แตะ หรือเลื่อนขึ้น–ลง",dock:"แตะ หรือลากเข้าราง",tap:"แตะ หรือกดเลขบนปุ่ม"}[v.gestures[0]];
}
