import { levels, plans, levelName, zoneNames, flights, cameras } from "./dorm-plan.js";
import { tasks, objectives, target, pages, siteName, introduction, chapter, record, dormMission, available } from "./dorm-quests.js";
import { isCloaked } from "./ghost-powers.js";
import { distance, sight } from "./floor.js";

const $=id=>document.getElementById(id);
const marks=["ก","ข","ค","ง","จ","ฉ"];
export function workPanel(send,sound,open){
  const panel=$("dormWork"),keys=$("workKeys");
  let current=null,last="",waiting=false;
  function answer(button){
    if(!current||button!==-1&&(waiting||current.busy||!current.buttons[button]||current.marks.includes(button)))return;
    waiting=true;
    send({session:current.session,step:current.step,button});
  }
  $("workClose").onclick=()=>answer(-1);
  function keyboard(e){
    if(panel.hidden)return false;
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
    if(!v){current=null;last="";waiting=false;return;}
    const changed=v.session!==current?.session;
    if(changed){open();waiting=false;}
    const threat=g.ghost.active&&!isCloaked(g.ghost)&&!g.ghost.delay&&distance(p,g.ghost)<6&&sight(p,g.ghost,g);
    $("workWarning").textContent=threat?"ผีอยู่ใกล้ · พักแล้วหนีได้ทันที":"เวลายังเดินอยู่ · พักงานได้ทุกเมื่อ";
    $("workWarning").classList.toggle("danger",threat);
    const version=[v.session,v.step,v.readout,v.busy,v.buttons.join(),v.feedback].join("|");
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
    $("workReadout").textContent=v.readout;
    $("workMessage").textContent=v.feedback;
    $("workCount").textContent=v.count+" / "+v.total;
    $("workTrack").style.setProperty("--progress",v.count/v.total*100+"%");
    keys.dataset.count=v.buttons.length;
    keys.dataset.task=v.id;
    if(changed||keys.children.length!==v.buttons.length)keys.replaceChildren(...v.buttons.map((_,i)=>{
      const el=document.createElement("button");el.type="button";el.onclick=()=>answer(i);
      const label=document.createElement("span"),index=document.createElement("small");
      index.textContent=v.type==="keypad"?"":String(i+1);
      el.append(index,label);return el;
    }));
    v.buttons.forEach((s,i)=>{
      const el=keys.children[i],chosen=v.marks.indexOf(i);
      el.disabled=v.busy||chosen>=0||!s;
      el.classList.toggle("picked",chosen>=0);
      el.classList.toggle("lit",v.pulse===i);
      el.lastChild.textContent=s?(chosen>=0?"✓  ":"")+s:v.type==="circuit"?zoneNames[i]+" ✓":"—";
      if(v.type==="match")el.style.setProperty("--fuse",({"●":"#bde2ba","▲":"#eb986a","◆":"#83cbe5","■":"#ead171"})[s[0]]||"#ceb483");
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
  return focus&&!p?.work?{id:focus,target:target(game,focus),title:tasks[focus].title,hint:siteName(game,focus),why:tasks[focus].why}:dormMission(game,p);
}
export function dormJournal(game,who,yaw,opened,svg,entry,signal){
  const g=game.dorm,ghost=who===game.ghost;
  if(opened||!selected){selected=who.floor;previous=null;}
  const task=trackedMission(game,who),list=objectives(game);
  const f=selected,plan=plans[f],scale=f===1?5.65:6.7;
  const X=x=>180+scale*(x-(f===1?0:2)),Z=z=>180+scale*z;
  const label=(x,z,text,cls="")=>svg("text",{x:X(x),y:Z(z)+3,class:"dormLabel "+cls},text);
  const rect=(r,attrs)=>svg("rect",{x:X(r.x-r.w/2),y:Z(r.z-r.d/2),width:r.w*scale,height:r.d*scale,...attrs});
  const dot=(p,fill,r=3)=>svg("circle",{cx:X(p.x),cy:Z(p.z),r,fill,stroke:"#06110f","stroke-width":1});
  const version=[f,who.floor,ghost,task.id,g.done.join(),game.notes.join(),focus,JSON.stringify(game.team?.pings),game.drops.map(p=>p.item.id)].join("/");
  if(previous!==version){
    previous=version;
    $("pauseTitle").textContent="ผัง"+levelName(f);
    $("mapHint").textContent=ghost?"ตามเสียงที่ได้ยิน":task.title+" · "+task.hint;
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
      const points=new Set([...list,task.id,...["fireKey","rearKey"].filter(k=>available(game,k))]);
      for(const id of points){
        const at=target(game,id);
        if(at.floor!==f)continue;
        const q=at.id==="312-lock"?at.stand:at;
        dot(q,"#ffcb64",id===task.id?5.4:3);
        if(at.kind==="gate")label(q.x+(f===4?-4:5),q.z,at.id,"planStore");
      }
      for(const p of game.drops)if(p.floor===f)dot(p,"#51d2ef");
      for(const ping of Object.values(game.team?.pings||{}))if(ping.floor===f)label(ping.x,ping.z,"!","planStore");
    }
    label(-25,f===1?-21:-14,"↑ N","planWing");
    $("floorTabs").replaceChildren(...levels.map(level=>{
      const el=document.createElement("button");
      el.textContent=levelName(level)+(!ghost&&task.target.floor===level?" ◆":"");
      el.setAttribute("aria-pressed",String(level===f));
      el.onclick=()=>{selected=level;dormJournal(game,who,yaw,false,svg,entry,signal);};return el;
    }));
    $("noteTotal").textContent=ghost?"":game.notes.filter(Boolean).length+" / 5";
    $("records").replaceChildren();
    if(ghost)entry("เส้นทางล่า","บันได A และ B เชื่อมทุกชั้น บันได C ใช้ได้เมื่อทีมเปิดกลอน ลองค้นตู้และใต้เตียงเมื่อได้ยินเสียงใกล้ห้องพัก");
    else{
      entry(chapter(game)+" · "+task.title,task.why);
      const latest=g.done.findLast(id=>tasks[id]&&!tasks[id].optional&&!tasks[id].supply);
      if(latest)entry("เบาะแสล่าสุด",record(game,latest));
      const options=new Set([...list,...["fireKey","rearKey","breaker"].filter(k=>available(game,k))]);
      for(const id of options){
        const el=document.createElement("button");el.className="guideTask";
        el.setAttribute("aria-pressed",String(task.id===id));
        el.textContent=(task.id===id?"◆ ":"")+tasks[id].title+" · "+siteName(game,id);
        el.onclick=()=>{focus=id;selected=target(game,id).floor;dormJournal(game,who,yaw,false,svg,entry,signal);};
        $("records").append(el);
      }
      entry("ฟิวส์สำรอง "+g.spares+" · เปิดแล้ว "+game.installed+"/6",zoneNames.map((z,i)=>(g.power&(1<<i)?"✓ ":"○ ")+z).join("  "));
      entry("ทางหนีหลังส่งเทป","รั้วหน้าทางใต้ใช้ไฟส่วนกลาง • รั้วหลังทางเหนือใช้กุญแจจากครัว • ทางหนีดาดฟ้าใช้กุญแจห้องแม่บ้าน");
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
