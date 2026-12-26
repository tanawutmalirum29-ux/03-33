import { dormTaskClaims } from "./dorm-task-focus.js";
import { questCompletionNotices } from "./quest-completion.js";
import { levels, plans, levelName, zoneNames, flights, cameras, sites } from "./dorm-plan.js";
import { tasks, recommendationObjectives, target, pages, siteName, introduction, chapter, record, dormMission, available, escapeReady, completedWork, pendingEvidence, plannedWork } from "./dorm-quests.js";
import { isCloaked } from "./ghost-powers.js";
import { distance, sight } from "./floor.js";
import { hunters } from "./hunters.js";

const $=id=>document.getElementById(id);
const marks=["ก","ข","ค","ง","จ","ฉ","ช","ซ"];
export function workPanel(send,sound,open){
  const panel=$("dormWork"),keys=$("workKeys"),dock=$("workReadout");
  let current=null,last="",waiting=false,pendingAt=0,drag=null,blockNativeUntil=0;
  // The same host packet serves drag, keyboard and one-tap accessible controls.
  // Only a single detent or one dropped piece can be submitted, not a whole board.
  function answer(button,gesture){
    if(!current||button!==-1&&(waiting||current.busy||!current.buttons[button]||current.marks.includes(button)))return;
    waiting=true; pendingAt=performance.now();
    send({session:current.session,step:current.step,button,...(gesture?{gesture}:{})});
  }
  const phase=document.createElement("div");
  phase.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:.45em;color:var(--jade);font-size:.78em;margin:.3em 0";
  const phaseTitle=document.createElement("span"),phaseHint=document.createElement("span");
  phaseHint.style.textAlign="right";phase.append(phaseTitle,phaseHint);
  dock.before(phase);
  const assembly=document.createElement("div");
  assembly.setAttribute("aria-label","ตำแหน่งประกอบชิ้นส่วน");
  assembly.style.cssText="display:flex;gap:3px;flex-wrap:nowrap;margin:3px 0 7px;font-size:.73em";
  dock.after(assembly);
  function updateAssembly(v){
    const docking=v.gestures?.includes("dock"),wiring=v.type==="circuit"&&v.turns?.length;
    assembly.style.display=docking||wiring||v.ledger?"flex":"none";
    if(v.ledger){
      // The source record is on the readout; these are the four competing
      // evacuation records. Text and colour never reveal which is correct.
      assembly.style.flexWrap="wrap";
      const cells=v.ledger.records.map(({room,name})=>{
        const cell=document.createElement("span");
        cell.style.cssText="flex:1 1 42%;min-width:0;padding:3px 6px;border:1px solid #736b59;background:#d7cfba;color:#292b27;text-align:left;overflow-wrap:anywhere";
        cell.textContent=room+" · "+name;
        return cell;
      });
      assembly.replaceChildren(...cells);return;
    }
    assembly.style.flexWrap="nowrap";
    if(!docking&&!wiring){assembly.replaceChildren();return;}
    const arrows=["↑","→","↓","←"];
    const cells=Array.from({length:wiring?v.turns.length:v.total},(_,i)=>{
      const el=document.createElement("span");
      const completed=wiring?v.turns[i]===v.goal[i]:i<v.marks.length;
      el.style.cssText="flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;text-align:center;padding:3px 1px;border:1px solid "+(completed?"#79bca4":"#5b6b63")+";background:"+(completed?"#193e33":"#0b1916")+";color:"+(completed?"#c8f4e2":"#b7bbaa");
      if(wiring){
        el.textContent=(completed?"✓ ":"")+arrows[v.turns[i]]+" ─ "+arrows[v.goal[i]];
        el.title="ขั้ว "+(i+1)+(completed?" ตรงวงจร":" ยังไม่ตรงวงจร");
      }else{
        const label=completed?v.buttons[v.marks[i]]:"";
        el.textContent=completed?(v.type==="frames"?label.slice(0,5):"✓ "+(i+1)):"○ "+(i+1);
        if(label)el.title=label;
      }
      return el;
    });
    assembly.replaceChildren(...cells);
  }
  function endDrag(){
    if(!drag)return;
    drag.el.style.transform="";drag.el.style.outline="";drag.el.setAttribute("aria-grabbed","false");
    dock.style.outline="";dock.style.backgroundColor="";
    drag=null;
  }
  const inside=(e,el)=>{const r=el.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;};
  function bindPhysical(el,i){
    let tap=null;
    const suppressNative=()=>{
      // Some mobile browsers omit the synthetic click immediately after a
      // drag; others deliver it late. One stationary pointer-up is enough,
      // and a following native click must not submit the next ledger row.
      // Keep suppression on the whole panel: phase replacement can create a
      // new button under the finger before the synthetic click arrives.
      blockNativeUntil=performance.now()+600;
    };
    const touch=e=>e.pointerType==="touch"||e.pointerType==="pen";
    el.onclick=e=>{
      if(e.detail!==0&&performance.now()<blockNativeUntil)return;
      answer(i);
    };
    el.onpointerdown=e=>{
      if(e.button!==0||!current||el.disabled||i!==-1&&(current.busy||waiting))return;
      const kind=current.gestures?.[i]||"tap";
      if(!touch(e))blockNativeUntil=0;
      tap=null;
      if(kind==="tap"){
        if(touch(e))tap={session:current.session,step:current.step,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
        return;
      }
      endDrag();
      drag={el,i,kind,x:e.clientX,y:e.clientY,pointer:e.pointerId,session:current.session,step:current.step,moved:false};
      el.setPointerCapture?.(e.pointerId);
      el.setAttribute("aria-grabbed","true");
    };
    el.onpointermove=e=>{
      if(tap?.pointer===e.pointerId&&(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>9))tap.moved=true;
      if(drag?.el!==el||drag.pointer!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)<9&&!drag.moved)return;
      drag.moved=true;
      if(drag.kind==="dock"){
        el.style.transform="translate("+Math.max(-18,Math.min(18,dx))+"px,"+Math.max(-18,Math.min(18,dy))+"px)";
        dock.style.outline="2px "+(inside(e,dock)?"solid":"dashed")+" var(--amber)";
      }else{
        el.style.outline="2px solid var(--amber)";
        el.style.transform=drag.kind==="turn"?"rotate("+Math.max(-10,Math.min(10,dx/4))+"deg)":"translateY("+Math.max(-12,Math.min(12,dy/3))+"px)";
      }
    };
    el.onpointerup=e=>{
      if(tap?.pointer===e.pointerId){
        const t=tap;tap=null;suppressNative();
        if(!t.moved&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<10&&inside(e,el)&&current?.session===t.session&&current.step===t.step)answer(i);
        return;
      }
      if(drag?.el!==el||drag.pointer!==e.pointerId)return;
      const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
      endDrag();
      if(!d.moved){
        if(touch(e)){
          suppressNative();
          if(inside(e,el)&&current?.session===d.session&&current.step===d.step)answer(i);
        }
        return; // mouse or assistive click uses the native path
      }
      suppressNative();
      if(!current||current.session!==d.session||current.step!==d.step)return;
      if(d.kind==="dock"){if(inside(e,dock))answer(i,{kind:"dock"});return;}
      if(d.kind==="lift"){if(Math.abs(dy)>=12)answer(i,{kind:"lift",direction:dy<0?1:-1});return;}
      if(d.kind==="turn"){
        if(Math.abs(dx)<12)return;
        const direction=dx>0?1:-1;
        const index=current.type==="tune"?(direction<0?(Math.abs(dx)>55?0:1):(Math.abs(dx)>55?3:2)):i;
        answer(index,{kind:"turn",direction});return;
      }
      if(d.kind==="pump"&&Math.abs(dy)>=12)answer(i,{kind:"pump"});
    };
    el.onpointercancel=()=>{
      if(tap){tap=null;suppressNative();}
      if(drag?.el===el)endDrag();
    };
    el.onlostpointercapture=()=>{if(drag?.el===el)endDrag();};
  }
  bindPhysical($("workClose"),-1);
  function keyboard(e){
    if(panel.hidden||!current)return false;
    if(e.key==="Escape")answer(-1);
    else if(!e.repeat){
      if(current.type==="keypad"){
        if(e.key==="Enter")answer(11);
        if(e.key==="Backspace")answer(9);
        if(/^[0-9]$/.test(e.key))answer(current.buttons.indexOf(e.key));
      }else if(/^[1-9]$/.test(e.key))answer(Number(e.key)-1);
    }
    return true;
  }
  function update(g,p){
    const v=p?.work;
    panel.hidden=!v;
    if(!v){endDrag();current=null;last="";waiting=false;return;}
    const changed=v.session!==current?.session;
    const phaseChanged=changed||v.phaseIndex!==current?.phaseIndex||v.type!==current?.type;
    if(changed){open();waiting=false;}
    if(changed||v.step!==current?.step)endDrag();
    // A packet racing a host-side cooldown must not wedge the touch panel.
    if(waiting&&!v.busy&&performance.now()-pendingAt>900)waiting=false;
    const threat=hunters(g).some(h=>h.active&&!isCloaked(h)&&!h.delay&&distance(p,h)<6&&sight(p,h,g));
    $("workWarning").textContent=threat?"ผีอยู่ใกล้ · พักแล้วหนีได้ทันที":"เวลายังเดินอยู่ · พักงานได้ทุกเมื่อ";
    $("workWarning").classList.toggle("danger",threat);
    const version=[v.session,v.step,v.phaseIndex,v.type,v.readout,v.busy,v.buttons.join(),v.feedback].join("|");
    const meter=$("workMeter");
    if(v.type==="timing"){
      meter.style.setProperty("--needle",v.needle+"%");
      meter.style.setProperty("--zone",v.goal+"%");
    }
    if(last===version)return;
    if(!changed&&v.step!==current.step){waiting=false;sound(v.errors>current.errors?"wrong":"switch");}
    if(v.pulse>=0&&v.pulse!==current?.pulse)sound(["switch","cameraChannel","bell"][v.pulse]);
    current=v;last=version;
    panel.dataset.type=v.type;
    $("workTitle").textContent=tasks[v.id].title;
    $("workSite").textContent=siteName(g,v.id);
    $("workInstruction").textContent=v.instruction;
    $("workReadout").textContent=v.ledger?"สมุดทะเบียน "+v.ledger.source.room+" · "+v.ledger.source.name+"\nเทียบกับรายการอพยพด้านล่าง":v.readout;
    $("workMessage").textContent=v.feedback;
    const totalPhases=v.phaseTotal||1,part=v.phaseIndex||0;
    phaseTitle.textContent=(totalPhases>1?"ขั้น "+(part+1)+"/"+totalPhases+" · ":"")+v.phaseLabel;
    const kinds=new Set(v.gestures||[]);
    phaseHint.textContent=kinds.has("dock")?"ลากเข้าช่อง หรือแตะ":kinds.has("lift")?"เลื่อนขึ้น/ลง หรือแตะ":kinds.has("turn")?"ลากซ้าย/ขวา หรือแตะ":kinds.has("pump")?"เลื่อนคันโยก หรือแตะ":"แตะเลือก";
    dock.style.borderStyle=kinds.has("dock")?"dashed":"solid";
    updateAssembly(v);
    $("workCount").textContent=v.count+" / "+v.total;
    $("workTrack").style.setProperty("--progress",((part+Math.max(0,Math.min(1,v.count/v.total)))/totalPhases)*100+"%");
    keys.dataset.count=v.buttons.length;
    keys.dataset.task=v.id;
    keys.style.gridTemplateColumns=v.type==="pins"?"repeat(3,minmax(0,1fr))":v.type==="pairs"?"repeat(4,minmax(0,1fr))":["frames","splice"].includes(v.type)?"repeat(2,minmax(0,1fr))":"";
    if(phaseChanged||keys.children.length!==v.buttons.length)keys.replaceChildren(...v.buttons.map((_,i)=>{
      const el=document.createElement("button");el.type="button";bindPhysical(el,i);
      const label=document.createElement("span"),index=document.createElement("small");
      index.textContent=v.type==="keypad"?"":String(i+1);
      el.append(index,label);return el;
    }));
    v.buttons.forEach((s,i)=>{
      const el=keys.children[i],chosen=v.marks.indexOf(i);
      el.disabled=v.busy||chosen>=0||!s;
      el.style.touchAction=(v.gestures?.[i]||"tap")==="tap"?"manipulation":"none";
      el.classList.toggle("picked",chosen>=0);
      el.classList.toggle("lit",v.pulse===i);
      el.lastChild.textContent=s?(chosen>=0?"✓  ":"")+s:v.type==="circuit"?zoneNames[i]+" ✓":"—";
      if(v.type==="match")el.style.setProperty("--fuse",({"●":"#bde2ba","▲":"#eb986a","◆":"#83cbe5","■":"#ead171"})[s?.[0]]||"#ceb483");
      if(v.type==="pins"){
        el.style.setProperty("--pin",v.pins[i]*16+"%");
        el.style.setProperty("--goal",v.goal[i]*16+"%");
      }
      if(v.type==="pairs")el.setAttribute("aria-label","รูป "+marks[i]+" "+s);
    });
    meter.hidden=!["tune","balance","splice","frames","timing"].includes(v.type);
    if(!meter.hidden&&v.type!=="timing")meter.style.setProperty("--needle",(v.dial!=null?v.dial/30:v.pressure!=null?v.pressure/14:v.count/4)*100+"%");
  }
  return {update,keyboard};
}

let selected,previous,focus;
export function resetDormGuide(){selected=previous=focus=null;}
export function trackedMission(game,p){
  if(focus&&!available(game,focus))focus=null;
  const task=dormMission(game,p,focus);
  if(focus&&!p?.work&&task.id!==focus)focus=null;
  return task;
}
export function dormJournal(game,who,yaw,opened,svg,entry,signal){
  const g=game.dorm,ghost=who===game.ghost||who===game.partner;
  const completions=ghost?questCompletionNotices(game):[];
  if(opened||!selected){selected=who.floor;previous=null;}
  const task=trackedMission(game,who),list=recommendationObjectives(game);
  const claims=dormTaskClaims(game,id=>available(game,id));
  const owners=new Map(claims.map(([slot,id,working])=>[id,{name:game.players[slot]?.name,working}]));
  const labelOwner=id=>{const owner=owners.get(id);return owner?" · "+(owner.name||"เพื่อน")+(owner.working?" กำลังทำ":" กำลังไปทำ"):"";};
  const early=!ghost&&g.done.includes("report")&&!escapeReady(game);
  const f=selected,plan=plans[f],scale=f===1?5.65:6.7;
  const X=x=>180+scale*(x-(f===1?0:2)),Z=z=>180+scale*z;
  const label=(x,z,text,cls="")=>svg("text",{x:X(x),y:Z(z)+3,class:"dormLabel "+cls},text);
  const rect=(r,attrs)=>svg("rect",{x:X(r.x-r.w/2),y:Z(r.z-r.d/2),width:r.w*scale,height:r.d*scale,...attrs});
  const dot=(p,fill,r=3)=>svg("circle",{cx:X(p.x),cy:Z(p.z),r,fill,stroke:"#06110f","stroke-width":1});
  const version=[completions.map(q=>q.seq).join(),f,who.floor,ghost,task.id,task.title,list.join(),JSON.stringify([...owners]),g.done.join(),game.notes.join(),focus,JSON.stringify(game.team?.pings),game.drops.map(p=>p.item.id)].join("/");
  if(previous!==version){
    previous=version;
    $("pauseTitle").textContent="ผัง"+levelName(f);
    $("mapHint").textContent=ghost?(completions.length?"จุดสีส้ม · ภารกิจที่สำเร็จล่าสุด":"ตามเสียงที่ได้ยิน"):task.title+" · "+task.hint;
    $("legend").textContent=ghost?"ลูกศรขาวคือตัวคุณ · แตะผังเพื่อขยาย":"ทอง • งาน　ฟ้า • ของ　ขาว • คุณ　แตะผังเพื่อขยาย";
    $("plan").setAttribute("aria-label","หอพัก "+levelName(f));
    const map=$("plan");
    const full=f===1?"3 31 354 298":"0 65 360 230";
    map.setAttribute("viewBox",full);
    map.onclick=e=>{
      if(map.getAttribute("viewBox")!==full){map.setAttribute("viewBox",full);return;}
      const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());
      const left=Math.min(194,Math.max(0,pt.x-83)),top=Math.min(266,Math.max(0,pt.y-46));
      map.setAttribute("viewBox",[left,top,166,92].join(" "));
    };
    $("plan").replaceChildren();
    rect({x:0,z:0,w:46,d:32},{fill:"#18302f"});
    rect({x:0,z:0,w:12,d:16},{fill:f===1?"#293f32":"#081312"});
    label(0,0,f===1?"ลานกลาง":"ช่องเปิด");
    for(const r of plan.rooms){
      rect(r,{fill:r.id===312?"#633433":"#132221"});
      label(r.x,r.z,String(r.id),typeof r.id==="number"?"roomNumber":"");
    }
    for(const wall of plan.walls)rect(wall,{fill:"#aabeb4"});
    for(const s of flights){
      rect({x:s.x,z:s.z-3.5,w:s.w,d:7},{fill:"#4a5b56"});
      label(s.x,s.z-3.5,s.id,"planHide");
    }
    for(const c of cameras.filter(c=>c.floor===f))dot(c,"#88b2af",1.9);
    if(!ghost){
      const points=new Set([...list,...(task.id?[task.id]:[]),...["frontKey","fireKey","rearKey"].filter(k=>available(game,k))]);
      for(const id of points){
        const at=target(game,id);
        if(at.floor!==f)continue;
        const q=at.id==="312-lock"?at.stand:at;
        dot(q,"#ffcb64",id===task.id?5.4:3);
        if(at.kind==="gate")label(q.x+(f===4?-4:5),q.z,at.id,"planStore");
      }
      if(early)pages.forEach(([id],i)=>{
        const at=sites[id];if(!game.notes[i]&&at?.floor===f){
          dot(at.stand,"#c7a4ff",3.4);label(at.stand.x,at.stand.z-.65,"บันทึก","planStore");
        }
      });
      for(const p of game.drops)if(p.floor===f)dot(p,"#51d2ef");
      for(const ping of Object.values(game.team?.pings||{}))if(ping.floor===f)label(ping.x,ping.z,"!","planStore");
    }
    for(const q of completions.filter(q=>q.floor===f))
      svg("circle",{cx:X(q.x),cy:Z(q.z),r:6,fill:"#ff7950",stroke:"#fff4d0","stroke-width":2,"data-quest-completion":q.seq});
    label(-25,f===1?-21:-14,"↑ N","planWing");
    $("floorTabs").replaceChildren(...levels.map(level=>{
      const el=document.createElement("button");
      el.textContent=levelName(level)+(!ghost&&task.target?.floor===level?" ◆":completions.some(q=>q.floor===level)?" ●":"");
      el.setAttribute("aria-pressed",String(level===f));
      el.onclick=()=>{selected=level;dormJournal(game,who,yaw,false,svg,entry,signal);};return el;
    }));
    $("noteTotal").textContent=ghost?"":game.notes.filter(Boolean).length+" / 5";
    $("records").replaceChildren();
    if(ghost)entry("เส้นทางล่า","บันได A และ B เชื่อมทุกชั้น บันได C ใช้ได้เมื่อทีมเปิดกลอน ลองค้นตู้และใต้เตียงเมื่อได้ยินเสียงใกล้ห้องพัก");
    else{
      entry(chapter(game)+" · "+task.title,task.why);
      if(Number.isInteger(g.requiredTasks)){
        // Reuse the host work accounting, never count optional repeat
        // preparations or inactive audit units as required work.
        entry("งานตามคดี "+completedWork(game)+" / "+plannedWork(game),
          "เริ่มรอบ "+g.humanCount+" ผู้รอดชีวิต (รวมบอท) · หลักฐานเพิ่มเหลือ "+pendingEvidence(game).length+" จุด · จำนวนงานไม่ลดเมื่อคนออก");
        entry("งานที่พร้อม "+list.length,"ทีมทำ/กำลังไป "+list.filter(id=>owners.has(id)).length+" · ว่าง "+list.filter(id=>!owners.has(id)).length);
      }
      if(early){
        entry("เตรียมตัวระหว่างทางหนี","ทางออกยังเปิดไม่ได้จนถึง 09:17 ของเวลารอบจริง ช่วยเพื่อน เปิดทางหนีสำรอง เก็บไฟ/ยันต์ที่มีอยู่ และหาบันทึกที่เหลือเพื่อจบเรื่องเมย์ให้ครบ");
        pages.forEach(([id],i)=>{
          if(game.notes[i])return;
          const at=sites[id];if(!at)return;
          const el=document.createElement("button");el.className="guideTask";
          el.textContent="บันทึกที่ยังขาด · "+levelName(at.floor)+" · "+(typeof id==="number"?"ห้อง "+id:id);
          el.onclick=()=>{selected=at.floor;dormJournal(game,who,yaw,false,svg,entry,signal);};
          $("records").append(el);
        });
      }
      const latest=g.done.findLast(id=>tasks[id]&&!tasks[id].optional&&!tasks[id].supply);
      if(latest)entry("เบาะแสล่าสุด",record(game,latest));
      const options=new Set([...list,...["frontKey","fireKey","rearKey","breaker"].filter(k=>available(game,k))]);
      for(const id of options){
        const el=document.createElement("button");el.className="guideTask";
        el.setAttribute("aria-pressed",String(task.id===id));
        el.textContent=(task.id===id?"◆ ":"")+tasks[id].title+" · "+siteName(game,id)+labelOwner(id);
        el.onclick=()=>{focus=id;selected=target(game,id).floor;dormJournal(game,who,yaw,false,svg,entry,signal);};
        $("records").append(el);
      }
      entry("ฟิวส์สำรอง "+g.spares+" · เปิดแล้ว "+game.installed+"/6",zoneNames.map((z,i)=>(g.power&(1<<i)?"✓ ":"○ ")+z).join("  "));
      entry("ทางหนีหลังส่งเทป","รั้วหน้าทางใต้ตรวจแผงฉุกเฉินและไฟส่วนกลาง • รั้วหลังทางเหนือใช้กุญแจจากครัว • ทางหนีดาดฟ้าใช้กุญแจห้องแม่บ้าน · เริ่มหนีได้หลัง 09:17 ของรอบและหลักฐานครบ");
      for(const id of g.done.slice().reverse())if(id!==latest)entry(id.startsWith("zone")?"ตู้ไฟ":tasks[id].title,record(game,id));
      entry("ภารกิจของพยาบาล",introduction);
      pages.forEach(([room,text],i)=>{if(game.notes[i])entry("เมย์ · หน้า "+(i+1)+" · "+room,text);});
    }
    svg("g",{id:"dormPeople"});
  }
  const people=$("dormPeople");people.replaceChildren();
  if(!ghost)for(const ally of Object.values(game.players))if(ally!==who&&ally.floor===f&&!ally.eliminated)people.append(dot(ally,ally.downed?"#ff6259":"#95f5cf",4));
  if(signal?.floor===f)people.append(dot(signal,"#eb5145",6));
  if(who.floor===f)people.append(svg("path",{id:"you",d:"M0 -9 7 7 0 4 -7 7Z",transform:"translate("+X(who.x)+" "+Z(who.z)+") rotate("+-yaw*180/Math.PI+")"}));
}

export function dormRadar(c,g,p,yaw,pulse,signal){
  for(const f of levels){
    c.save();c.translate(180+360*((f-1)%2),96+195*Math.floor((f-1)/2));
    c.fillStyle=p.floor===f?"white":"#9cbebc";c.font="bold 22px monospace";c.fillText("0"+f,-162,-58);
    c.scale(3.8,3.8);
    for(const w of plans[f].walls)c.fillRect(w.x-w.w/2,w.z-w.d/2,Math.max(.3,w.w),Math.max(.3,w.d));
    if(pulse&&pulse.floor===f){
      c.beginPath();c.arc(pulse.x,pulse.z,pulse.radius,0,Math.PI*2);c.strokeStyle="#83e7cf";c.stroke();
    }
    for(const at of p===g.ghost?p.listenMarks||[]:[signal]){
      if(at?.floor!==f)continue;
      c.beginPath();c.arc(at.x,at.z,2,0,Math.PI*2);c.fillStyle="#ff784d";c.fill();
    }
    if(p.floor===f){
      c.translate(p.x,p.z);c.rotate(-yaw);c.fillStyle="white";c.beginPath();
      c.moveTo(0,-3);c.lineTo(2,2);c.lineTo(-2,2);c.fill();
    }
    c.restore();
  }
}
