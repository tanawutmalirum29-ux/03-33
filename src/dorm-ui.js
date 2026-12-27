import { logicalDelta } from "./landscape.js";
import { gestureHint, instrumentStatus, updateKey, updateReadout, workIcon } from "./dorm-instruments.js";
import { dormTaskClaims } from "./dorm-task-focus.js";
import { questMarkers,questFloorBadge,drawQuestMark } from "./quest-completion.js";
import {dormPlan,dormLevelsFor,dormFeedsFor} from "./dorm-scope.js";
import { levelName, zoneNames, flights, sites } from "./dorm-plan.js";
import { tasks, recommendationObjectives, target, dormPages, dormTask, dormPowerMask, siteName, introduction, chapter, record, dormMission, available, dormRoutes, completedWork, pendingEvidence, plannedWork } from "./dorm-quests.js";
import { isCloaked } from "./ghost-powers.js";
import { distance, sight } from "./floor.js";
import { hunters, hunterAllyPoint } from "./hunters.js";
import { exitProgress,exitRouteInfo,exitStateText } from "./exit-ui.js";

const $=id=>document.getElementById(id);

export function workPanel(send,sound,open,presentation={}){
  const panel=$("dormWork"),keys=$("workKeys"),dock=$("workReadout");
  let current=null,last="",waiting=false,pendingAt=0,drag=null,blockNativeUntil=0;
  // The same host packet serves drag, keyboard and one-tap accessible controls.
  // Only a single detent or one dropped piece can be submitted, not a whole board.
  function answer(button,gesture){
    if(!current||button!==-1&&(waiting||current.busy||!current.buttons[button]||current.marks.includes(button)))return;
    waiting=true; pendingAt=performance.now();
    send({session:current.session,step:current.step,button,...(gesture?{gesture}:{})});
  }
  function endDrag(){
    if(!drag)return;
    drag.el.style.transform="";drag.el.classList.remove("heldPart");
    dock.classList.remove("dropReady","dropActive");
    drag=null;
  }
  const inside=(e,el)=>{const r=el.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;};
  // A touch may finish a drill and reveal a menu button under the finger
  // before the browser dispatches its compatibility click. Discard only that
  // click. A new pointer-down or keyboard activation is always independent.
  document.addEventListener("pointerdown",()=>{blockNativeUntil=0;},true);
  document.addEventListener("click",e=>{
    if(e.detail&&performance.now()<blockNativeUntil){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  function bindPhysical(el,i){
    let tap=null,blocked=false,pressedSession=null,pressedStep=null;
    const suppressNative=()=>{
      // Some mobile browsers omit the synthetic click immediately after a
      // drag; others deliver it late. One stationary pointer-up is enough,
      // and a following native click must not submit the next ledger row.
      blockNativeUntil=performance.now()+600;
    };
    const touch=e=>e.pointerType==="touch"||e.pointerType==="pen";
    el.onclick=e=>{if(!e.detail||!blocked&&current?.session===pressedSession&&current?.step===pressedStep)answer(i);};
    el.onpointerdown=e=>{
      // A press started during playback must not count when the lights go out.
      blocked=e.button!==0||!current||el.disabled||i!==-1&&(current.busy||waiting);
      if(blocked)return;
      pressedSession=current.session;pressedStep=current.step;
      const kind=current.gestures?.[i]||"tap";
      tap=null;
      if(kind==="tap"){
        if(touch(e))tap={session:current.session,step:current.step,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
        return;
      }
      endDrag();
      drag={el,i,kind,turned:document.documentElement.classList.contains("turned"),x:e.clientX,y:e.clientY,pointer:e.pointerId,session:current.session,step:current.step,moved:false};
      el.setPointerCapture?.(e.pointerId);
    };
    el.onpointermove=e=>{
      if(tap?.pointer===e.pointerId&&(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>9))tap.moved=true;
      if(drag?.el!==el||drag.pointer!==e.pointerId)return;
      const [dx,dy]=logicalDelta(e.clientX-drag.x,e.clientY-drag.y,drag.turned);
      if(Math.hypot(dx,dy)<9&&!drag.moved)return;
      drag.moved=true;el.classList.add("heldPart");
      if(drag.kind==="dock"){
        el.style.transform="translate("+dx+"px,"+dy+"px) scale(.83)";
        dock.classList.add("dropActive");dock.classList.toggle("dropReady",inside(e,dock));
      }else{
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
      const d=drag,[dx,dy]=logicalDelta(e.clientX-d.x,e.clientY-d.y,d.turned);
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
  // Swiping the face sends the same single detent as a direction key.
  let swipe=null;
  dock.onpointerdown=e=>{
    if(current?.type!=="combination"||!e.target.closest(".vaultWheel")||e.button!==0||waiting||current.busy)return;
    swipe={id:e.pointerId,x:e.clientX,y:e.clientY,session:current.session,step:current.step};
    dock.setPointerCapture(e.pointerId);
  };
  dock.onpointerup=e=>{
    if(swipe?.id!==e.pointerId)return;
    const start=swipe;swipe=null;
    if(current?.session!==start.session||current.step!==start.step||current.type!=="combination")return;
    const [dx]=logicalDelta(e.clientX-start.x,e.clientY-start.y,document.documentElement.classList.contains("turned"));
    if(Math.abs(dx)>=12)answer(dx>0?1:0);
  };
  dock.onlostpointercapture=dock.onpointercancel=()=>{swipe=null;};
  const close=$("workClose"),desk=$("workDesk"),meter=$("workMeter");
  bindPhysical(close,-1);
  function keyboard(e){
    if(panel.hidden||!current)return false;
    const active=document.activeElement;
    if(active?.closest?.(".taskLinkAssistCancel")&&(e.key===" "||e.key==="Enter"))return false;
    if(e.key==="Tab"){
      const assist=desk.querySelector(".taskLinkAssist:not([hidden]) .taskLinkAssistCancel:not([hidden]):enabled");
      const options=[...keys.querySelectorAll("button:enabled"),close,...(assist?[assist]:[])];
      const index=options.indexOf(active);
      options[(index<0?(e.shiftKey?options.length-1:0):index+(e.shiftKey?-1:1)+options.length)%options.length].focus();
    }else if(e.key==="Escape")answer(-1);
    else if(!e.repeat){
      if(e.key===" "&&current.type==="timing"&&active!==close)answer(0);
      else if((e.key===" "||e.key==="Enter")&&active===close)answer(-1);
      else if(current.type==="combination"&&["ArrowLeft","ArrowRight","Enter"].includes(e.key))
        answer(["ArrowLeft","ArrowRight","Enter"].indexOf(e.key));
      else if(current.type==="keypad"&&e.key==="Enter")answer(11);
      else if((e.key===" "||e.key==="Enter")&&keys.contains(active))active.click();
      else if(current.type==="keypad"){
        if(e.key==="Backspace")answer(9);
        if(/^[0-9]$/.test(e.key))answer(current.buttons.indexOf(e.key));
      }else if(/^[1-9]$/.test(e.key))answer(Number(e.key)-1);
    }
    return true;
  }
  const clock=$("workClock"),clockText=document.createElement("span");
  clock.append(workIcon("clock"),clockText);
  function updateStatus(g,p){
    const seconds=Math.ceil(g.seconds);
    const time=Number.isFinite(seconds)?[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,"0")).join(":"):"";
    if(clockText.textContent!==time){
      clockText.textContent=time;
      clock.classList.toggle("urgent",seconds<30);
    }
    const threat=hunters(g).some(h=>h.active&&!isCloaked(h)&&!h.delay&&distance(p,h)<6&&sight(p,h,g));
    const warning=$("workWarning"),message=g.drill?"โหมดฝึก · ไม่มีผี":threat?"ผีอยู่ใกล้ · พักงานแล้วหนี":"เวลายังเดินอยู่";
    if(warning.textContent!==message){
      warning.textContent=message;
      warning.classList.toggle("danger",threat);
      panel.classList.toggle("danger",threat);
    }
  }
  function update(g,p){
    const v=p?.work;
    panel.hidden=!v;
    if(!v){endDrag();current=null;last="";waiting=false;return;}
    const changed=v.session!==current?.session;
    const phaseChanged=changed||v.phaseIndex!==current?.phaseIndex||v.type!==current?.type||!!v.turns!==!!current?.turns;
    if(changed){open();waiting=false;}
    if(changed||v.step!==current?.step)endDrag();
    // A packet racing a host-side cooldown must not wedge the touch panel.
    if(waiting&&!v.busy&&performance.now()-pendingAt>900)waiting=false;
    updateStatus(g,p);
    // Animate only the needle between host revisions, never rebuild the buttons.
    if(v.type==="timing"){
      meter.style.setProperty("--needle",v.needle+"%");
      meter.classList.toggle("onTarget",Math.abs(v.needle-v.goal)<=12);
    }
    const version=[v.session,v.step,v.phaseIndex,v.type,v.readout,v.beat,v.buttons.join(),v.feedback].join("|");
    if(last===version){
      if(v.busy!==current.busy){
        for(const el of keys.children)el.setAttribute("aria-disabled",String(el.disabled||v.busy));
        current=v;
      }
      return;
    }
    if(!changed&&v.step!==current.step){
      const effect={match:"fuse",register:"paper",frames:"cameraChannel",pairs:"fileOpen",balance:"valve"};
      sound(v.errors>current.errors?(g.drill?"wrong":"questFail"):phaseChanged?"pickup":effect[v.type]||"switch");
      waiting=false;
    }
    if(v.pulse>=0&&(v.beat!==current?.beat||v.pulse!==current?.pulse||changed))sound(["switch","cameraChannel","bell"][v.pulse]);
    current=v;last=version;
    const track=$("workTrack"),part=v.phaseIndex;
    if(phaseChanged){
      panel.dataset.type=v.type;
      panel.classList.toggle("wiring",!!v.turns);
      desk.scrollTop=0;
      $("workTitle").textContent=v.title??presentation.title?.(g,v)??dormTask(g,v.id)?.title??v.id;
      $("workIcon").replaceChildren(workIcon(v.type));
      $("workSite").textContent=v.site??presentation.site?.(g,v)??(tasks[v.id]?siteName(g,v.id)+(v.zone!=null?" · "+zoneNames[v.zone]:""):"");
      $("workPhase").textContent=(v.phaseTotal>1?"ขั้น "+(part+1)+"/"+v.phaseTotal+" · ":"")+v.phaseLabel;
      close.querySelector("span").textContent=g.drill?"กลับ":"พักงาน";
      clock.hidden=!Number.isFinite(g.seconds);
      track.replaceChildren(...Array.from({length:v.phaseTotal},(_,i)=>{
        const bar=document.createElement("span");
        bar.className=i<part?"done":i===part?"active":"";
        return bar;
      }));
      meter.hidden=!["tune","balance","timing"].includes(v.type);
      keys.dataset.task=v.id;
      keys.style.setProperty("--columns",v.turns?.length||v.buttons.length);
      keys.replaceChildren(...v.buttons.map((_,i)=>{
        const el=document.createElement("button");
        el.type="button";bindPhysical(el,i);return el;
      }));
      desk.focus({preventScroll:true});
    }
    const [count,fraction]=instrumentStatus(v);
    $("workInstruction").textContent=v.instruction;
    $("workCount").textContent=count;
    track.style.setProperty("--progress",fraction*100+"%");
    $("workMessage").textContent=v.feedback;
    $("workHint").textContent=gestureHint(v);
    panel.classList.toggle("questFault",!!v.feedback);
    updateReadout(dock,v);
    if(v.type==="timing")meter.style.setProperty("--zone",v.goal+"%");
    if(v.type==="balance")meter.style.setProperty("--zone",v.goal/14*100+"%");
    if(v.type==="tune"||v.type==="balance")meter.style.setProperty("--needle",(v.type==="tune"?v.dial/30:v.pressure/14)*100+"%");
    v.buttons.forEach((s,i)=>updateKey(keys.children[i],v,i,phaseChanged));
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
  const levels=dormLevelsFor(g),routes=dormRoutes(game),pages=dormPages(g),cameras=dormFeedsFor(g);
  const completions=ghost?questMarkers(game):[];
  if(opened||!levels.includes(selected)){selected=completions.at(-1)?.floor??who.floor;previous=null;}
  const task=trackedMission(game,who),list=recommendationObjectives(game);
  const claims=dormTaskClaims(game,id=>available(game,id));
  const owners=new Map(claims.map(([slot,id,working])=>[id,{name:game.players[slot]?.name,working}]));
  const labelOwner=id=>{const owner=owners.get(id);return owner?" · "+(owner.name||"เพื่อน")+(owner.working?" กำลังทำ":" กำลังไปทำ"):"";};
  const afterReport=!ghost&&g.done.includes("report");
  const routeStates=ghost?[]:routes.map(id=>({id,...exitProgress(game,id)}));
  const f=selected,plan=dormPlan(g,f),scale=f===1?5.65:6.7;
  const X=x=>180+scale*(x-(f===1?0:2)),Z=z=>180+scale*z;
  const label=(x,z,text,cls="")=>svg("text",{x:X(x),y:Z(z)+3,class:"dormLabel "+cls},text);
  const rect=(r,attrs)=>svg("rect",{x:X(r.x-r.w/2),y:Z(r.z-r.d/2),width:r.w*scale,height:r.d*scale,...attrs});
  const dot=(p,fill,r=3)=>svg("circle",{cx:X(p.x),cy:Z(p.z),r,fill,stroke:"#06110f","stroke-width":1});
  const version=[g.profileId,completions.map(q=>(q.failed?"!":"")+q.seq).join(),f,who.floor,ghost,task.id,task.title,list.join(),JSON.stringify([...owners]),g.done.join(),routeStates.map(r=>r.id+":"+r.open+":"+r.owner),game.notes.join(),focus,JSON.stringify(game.team?.pings),game.drops.map(p=>p.item.id)].join("/");
  if(previous!==version){
    previous=version;
    $("pauseTitle").textContent="ผัง"+levelName(f);
    $("mapHint").textContent=ghost?(completions.length?"! งานพลาด · ● งานสำเร็จ":"ตามเสียงที่ได้ยิน"):task.title+" · "+task.hint;
    $("legend").textContent=ghost?(game.partner?"▲ ตัวคุณ · ◉ เพื่อนชั้นเดียวกัน · แตะเพื่อขยาย":"ลูกศรขาวคือตัวคุณ · แตะผังเพื่อขยาย"):"ทอง • งาน　เขียว • ทางเปิด　ฟ้า • ของ　ขาว • คุณ";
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
      if(s.id==="C"&&!routes.includes("fire"))continue;
      rect({x:s.x,z:s.z-3.5,w:s.w,d:7},{fill:"#4a5b56"});
      label(s.x,s.z-3.5,s.id,"planHide");
    }
    for(const c of cameras.filter(c=>c.floor===f))dot(c,"#88b2af",1.9);
    if(!ghost){
      const points=new Set([...list,...(task.id?[task.id]:[]),...["frontKey","fireKey","rearKey"].filter(k=>available(game,k))]);
      for(const id of points){
        const at=target(game,id);
        if(at?.floor!==f)continue;
        const q=at.id==="312-lock"?at.stand:at;
        const opened=routes.includes(id)&&exitProgress(game,id).open;
        dot(q,opened?"#90f2b7":"#ffcb64",id===task.id?5.4:3);
        if(at.kind==="gate")label(q.x+(f===4?-4:5),q.z,(opened?"✓ ":"")+at.id,"planStore");
      }
      if(afterReport)pages.forEach(([id],i)=>{
        const at=sites[id];if(!game.notes[i]&&at?.floor===f){
          dot(at.stand,"#c7a4ff",3.4);label(at.stand.x,at.stand.z-.65,"บันทึก","planStore");
        }
      });
      for(const p of game.drops)if(p.floor===f)dot(p,"#51d2ef");
      for(const ping of Object.values(game.team?.pings||{}))if(ping.floor===f)label(ping.x,ping.z,"!","planStore");
    }
    for(const q of completions.filter(q=>q.floor===f))
      drawQuestMark(svg,q,X(q.x),Z(q.z));
    label(-25,f===1?-21:-14,"↑ N","planWing");
    $("floorTabs").replaceChildren(...levels.map(level=>{
      const el=document.createElement("button");
      el.textContent=levelName(level)+(!ghost&&task.target?.floor===level?" ◆":questFloorBadge(completions,level));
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
          "เริ่มรอบ "+g.humanCount+" ผู้รอดชีวิต (รวมบอท) · หลักฐานเสริมเลือกทำได้ "+pendingEvidence(game).length+" จุด");
        entry("งานที่พร้อม "+list.length,"ทีมทำ/กำลังไป "+list.filter(id=>owners.has(id)).length+" · ว่าง "+list.filter(id=>!owners.has(id)).length);
      }
      if(afterReport){
        entry("เตรียมทางหนี","เลือกทางออกที่พร้อมแล้วลงมือเปิดสะสม 50 วิ ทีละคน พักงานได้ทันที เพื่อนทำต่อจากเดิมได้");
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
        el.textContent=(task.id===id?"◆ ":"")+dormTask(game,id).title+" · "+siteName(game,id)+labelOwner(id);
        el.onclick=()=>{focus=id;selected=target(game,id).floor;dormJournal(game,who,yaw,false,svg,entry,signal);};
        $("records").append(el);
      }
      const zones=zoneNames.filter((_,i)=>dormPowerMask(g)&(1<<i));
      entry("ฟิวส์สำรอง "+g.spares+" · เปิดแล้ว "+game.installed+"/"+zones.length,zones.map((z,i)=>(g.power&(1<<i)?"✓ ":"○ ")+z).join("  "));
      entry("ทางหนีหลังส่งเทป","เลือกเตรียมแค่ทางที่ต้องการ ลงมือเปิดสะสม 50 วิ แล้วแต่ละคนมาหนีด้วยตนเอง");
      for(const r of routeStates){
        const info=exitRouteInfo(game,r.id);
        const para=entry("ทางหนี · "+info.name,exitStateText(game,r.id));
        if(para)para.dataset.dormExitRoute=r.id;
      }
      for(const id of g.done.slice().reverse())if(id!==latest)entry(id.startsWith("zone")?"ตู้ไฟ":dormTask(game,id).title,record(game,id));
      entry("ภารกิจของพยาบาล",introduction);
      pages.forEach(([room,text],i)=>{if(game.notes[i])entry("เมย์ · หน้า "+(i+1)+" · "+room,text);});
    }
    svg("g",{id:"dormPeople"});
  }
  for(const r of routeStates){
    const node=$("records").querySelector('[data-dorm-exit-route="'+r.id+'"]');
    if(!node)continue;
    const ready=available(game,r.id)||r.elapsed>0||r.open;
    const line=ready?exitStateText(game,r.id):"ล็อก · ต้องทำคดีหลักและเตรียมทางนี้ก่อน";
    if(node.textContent!==line)node.textContent=line;
  }
  const people=$("dormPeople");people.replaceChildren();
  const partner=hunterAllyPoint(game,who,f);
  if(partner)people.append(dot(partner,"#61efdb",5),dot(partner,"#062625",1.5));
  if(!ghost)for(const ally of Object.values(game.players))if(ally!==who&&ally.floor===f&&!ally.eliminated)people.append(dot(ally,ally.downed?"#ff6259":"#95f5cf",4));
  if(signal?.floor===f)people.append(dot(signal,"#eb5145",6));
  if(who.floor===f)people.append(svg("path",{id:"you",d:"M0 -9 7 7 0 4 -7 7Z",transform:"translate("+X(who.x)+" "+Z(who.z)+") rotate("+-yaw*180/Math.PI+")"}));
}

export function dormRadar(c,g,p,yaw,pulse,signal){
  for(const f of dormLevelsFor(g.dorm)){
    c.save();c.translate(180+360*((f-1)%2),96+195*Math.floor((f-1)/2));
    c.fillStyle=p.floor===f?"white":"#9cbebc";c.font="bold 22px monospace";c.fillText("0"+f,-162,-58);
    c.scale(3.8,3.8);
    for(const w of dormPlan(g.dorm,f).walls)c.fillRect(w.x-w.w/2,w.z-w.d/2,Math.max(.3,w.w),Math.max(.3,w.d));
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
