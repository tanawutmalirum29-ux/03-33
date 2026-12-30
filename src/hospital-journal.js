import {chaseSvg,palletKey,chaseLegend} from "./chase-marks.js";
import {characterName} from "./character-names.js";
import { hunterAllyPoint } from "./hunters.js";
import {roofLanes} from "./hospital-roof.js";
import { questMarkers,questFloorBadge,drawQuestMark } from "./quest-completion.js";
import { isCompact } from "./map-scope.js";
import { outlines,cores,F1,F2,pad,hospitalPlan,hospitalOutline,hospitalLevelsFor,hospitalStationLabel,levelName,levelCode,ROOF } from "./hospital-plan.js";
import { hospitalScenario,caseChapter,escapeTasks,hospitalEscapePlans,hospitalCaseComplete,hospitalCaseProgress,currentTasks,hospitalTaskId,hospitalQuestOverview,inCallStage,callOrder } from "./hospital.js";
import { revealed } from "./echo.js";
import { hospitalRouteStatus } from "./hospital-guide.js";

const $=id=>document.getElementById(id);
const path=points=>points.map(p=>p.join(",")).join(" ");
let last,selected,zoom,tracked;
export function caseJournal(game,p,yaw,opened,svg,entry,selectedQuestId=null){
  const overview=p===game.ghost||p===game.partner?[]:hospitalQuestOverview(game);
  const completions=p===game.ghost||p===game.partner?questMarkers(game,p):[];
  const target=overview.find(q=>q.id===selectedQuestId&&(["open","working"].includes(q.status)||q.type==="exit"&&q.status==="done"));
  if(opened||!selected){selected=target?.floor??completions.at(-1)?.floor??p.floor;zoom=false;}
  if(selectedQuestId!==tracked&&target){selected=target.floor;zoom=false;last=null;}
  tracked=selectedQuestId;
  const h=game.hospital,compact=isCompact(h),floors=hospitalLevelsFor(h);
  if(!floors.includes(selected))selected=p.floor;
  const floor=selected,ghost=p===game.ghost||p===game.partner,plan=hospitalPlan(h,floor),outline=hospitalOutline(h,floor);
  const warp=ghost&&p.type==="blackout";
  $("hospitalWarp").hidden=!warp;
  if(warp){
    $("warpNow").disabled=!p.active||!!(p.warpWait||p.stun||p.delay||p.power||p.frozen||p.transit||p.attack);
    $("warpNow").textContent=p.warpWait>0?"รอ "+Math.ceil(p.warpWait)+" วิ":"วาร์ป";
    const select=$("warpRoom");
    if(opened||select.dataset.floor!==String(floor)){
      select.dataset.floor=floor;
      select.value=plan.rooms[0].code;
      select.textContent=select.value+" · "+(plan.rooms[0].display??plan.rooms[0].name);
    }
  }
  const tabs=$("hospitalLevels");tabs.hidden=false;
  for(const button of tabs.children){
    const id=Number(button.value);
    button.hidden=!!id&&!floors.includes(id);
    if(button.hidden){button.onclick=null;continue;}
    button.setAttribute("aria-pressed",String(id?id===floor:!!zoom));
    if(id){const label=button.dataset.questBaseLabel??=button.textContent;button.textContent=label+(questFloorBadge(completions,id));}
    button.onclick=()=>{
      if(id){selected=id;zoom=false;}else{zoom=!zoom;selected=p.floor;}
      last=null;caseJournal(game,p,yaw,false,svg,entry,selectedQuestId);
    };
  }
  const xs=outline.map(q=>q[0]),zs=outline.map(q=>q[1]);
  const x0=(Math.min(...xs)+Math.max(...xs))/2,z0=(Math.min(...zs)+Math.max(...zs))/2;
  const scale=zoom?9.4:Math.min(410/(Math.max(...xs)-Math.min(...xs)),300/(Math.max(...zs)-Math.min(...zs)));
  const X=x=>180+(x-(zoom?p.x:x0))*scale,Y=z=>178+(z-(zoom?p.z:z0))*scale;
  const tasks=ghost?[]:currentTasks(game,p),routeStatus=ghost?[]:hospitalRouteStatus(game);
  const partner=hunterAllyPoint(game,p,floor);
  const dots=ghost?[]:Object.values(game.players).filter(q=>q!==p&&!q.eliminated);
  const pings=ghost?[]:Object.values(game.team?.pings||{});
  const version=[palletKey(game),h.profileId,plan.doors.map(d=>+!!h.closed[d.id]).join(""),completions.map(q=>q.inactive?"◇"+q.seq+":"+q.floor+":"+q.x.toFixed(1)+":"+q.z.toFixed(1):(q.failed?"!":"")+q.seq).join(),p.floor,floor,ghost,zoom,h.routes,JSON.stringify(h.routeProgress),routeStatus.map(r=>r.route+":"+r.phase+":"+r.owner),JSON.stringify(h.log),h.done,game.installed,tasks.map(t=>t.title),selectedQuestId,overview.map(q=>q.id+":"+q.status+":"+q.owner+":"+q.stage),
    game.drops.map(d=>d.item.id),pings.map(q=>q.sentAt)].join("|");
  if(opened||last!==version){
    last=version;
    $("plan").replaceChildren();
    $("plan").setAttribute("viewBox",zoom?"-64 18 488 320":floor===F1?"-6 18 372 320":"-42 18 444 320");
    $("plan").setAttribute("aria-label",levelName(floor));
    $("pauseTitle").textContent=levelName(floor);
    $("mapHint").textContent=compact?"Compact · ชั้น 1 · ไฟสำรอง "+game.installed+"/2":"คุณอยู่ "+levelCode(p.floor)+" · ลิฟต์ "+game.installed+"/2 · บันได A–D";
    $("legend").textContent=ghost?(completions.length?"▲ ตัวคุณ · ! งานพลาด · ● งานสำเร็จ · ◇ ไม่ช่วยงาน":compact?"▲ ตัวคุณ · ชั้น 1":"▲ ตัวคุณ · A–D บันได · L ลิฟต์"):"ทอง ภารกิจ · ส้ม ทางหนี · เขียว เปิดแล้ว · เส้นประ ท่อ";
    $("legend").textContent+=" · "+chaseLegend;
    if(ghost&&game.partner)$("legend").textContent+=" · ◉ เพื่อนชั้นเดียวกัน";
    $("journalName").textContent="เวรสุดท้ายของสายฝน ";
    const caseProgress=hospitalCaseProgress(h);$("noteTotal").textContent=caseProgress.done+"/"+caseProgress.total;
    svg("polygon",{points:path(outline.map(([x,z])=>[X(x),Y(z)])),class:"route"});
    if(floor===F1&&!compact)svg("polygon",{points:path(outlines[F1].map(([x,z])=>[X(x),Y(z)])),stroke:"#668d88",fill:"#16312e"});
    const label=(x,z,text,color="#e3efe8",size=10)=>svg("text",{x:X(x),y:Y(z)+3,style:"fill:"+color+";font-size:"+size+"px"},text);
    for(const w of plan.walls)if(!w.edge)svg("rect",{x:X(w.x-w.w/2),y:Y(w.z-w.d/2),width:Math.max(1.25,w.w*scale),height:Math.max(1.25,w.d*scale),fill:"#8caaa7"});
    for(const b of plan.props)svg("rect",{x:X(b.x-b.w/2),y:Y(b.z-b.d/2),width:b.w*scale,height:b.d*scale,fill:"#101d1c"});
    chaseSvg(svg,h,floor,game.pallets,{X,Y,scale});
    if(floor===ROOF)for(const [,zone,points] of roofLanes)
      svg("polyline",{points:path(points.map(([x,z])=>[X(x),Y(z)])),fill:"none",stroke:["#d6a452","#73cab4","#639ac8"][zone],"stroke-width":zoom?1.65:1,opacity:.72});
    for(const d of plan.doors)if(h.closed[d.id])
      svg("rect",{x:X(d.x-d.w/2),y:Y(d.z-d.d/2),width:Math.max(1.3,d.w*scale),height:Math.max(1.3,d.d*scale),fill:"#de8563"});
    for(const r of plan.rooms){
      const isGoal=tasks.some(q=>q.id===r.id&&q.floor===floor);
      if(floor===ROOF){
        const size=zoom?15:12.8,color=isGoal?"#ffda88":"#f0fffa";
        svg("text",{x:X(r.x),y:Y(r.z)+4-(zoom?7:0),style:"paint-order:stroke;stroke:#102221;stroke-width:3px;fill:"+color+";font-size:"+size+"px"},r.code);
        if(zoom)label(r.x,r.z+1.07,r.display,"#abcfcb",10.2);
        continue;
      }
      if(floor===F2&&!zoom&&r.name.startsWith("วอร์ด")){
        label(r.x,r.z,r.name.slice(-3),isGoal?"#ffda88":"#e3efe8",9.5);
        continue;
      }
      if(zoom||isGoal||r.id<5||r.style==="lobby"||r.name==="CCTV")
        label(r.x,r.z,zoom?r.name:r.name.replace("โถงประชาสัมพันธ์","โถง").replace("เครื่องกำเนิดไฟ","เครื่องไฟ").replace("เครื่องสำรอง","สำรอง").replace("ห้อง",""),isGoal?"#ffda88":"#e3efe8",zoom?12:9.8);
    }
    if(floor===ROOF){svg("circle",{cx:X(pad.x),cy:Y(pad.z),r:13.7*scale,stroke:"#d68246",fill:"none"});label(pad.x,pad.z,"H");}
    if(!compact)for(const q of cores)label(q.x,q.z+q.dir*3.5,q.id,"#93ffe3",11);
    for(const q of plan.ports){
      if(q.kind==="vent"){
        if(ghost||q.dir<0)continue;
        svg("line",{x1:X(q.x),y1:Y(q.z),x2:X(q.mate?.x??q.end.x-.6),y2:Y(q.end.z),stroke:"#7effe5","stroke-width":2,"stroke-dasharray":"3 2"});
      }else if(q.kind!=="stairs"||zoom)label(q.x,q.z,q.kind==="ramp"?"P":q.kind==="lift"?"L":q.to>floor?"▲":"▼","#83eff5",10);
    }
    for(const d of game.drops)if(!ghost&&d.floor===floor)svg("circle",{cx:X(d.x),cy:Y(d.z),r:3.3,fill:"#55dcff"});
    for(const t of tasks)if(t.floor===floor)svg("circle",{cx:X(t.x),cy:Y(t.z),r:5,stroke:"#ffce70","stroke-width":2,fill:"none"});
    if(!ghost&&target?.floor===floor)svg("circle",{cx:X(target.x),cy:Y(target.z),r:8,stroke:"#7dffe5","stroke-width":2,fill:"none"});
    if(!ghost)for(const t of escapeTasks(h))if(t.floor===floor)svg("circle",{cx:X(t.x),cy:Y(t.z),r:5,stroke:routeStatus.find(r=>r.route===t.route)?.phase==="ready"?"#90f2b7":"#ff8850","stroke-width":2,fill:"none"});
    if(!ghost&&hospitalCaseComplete(h))for(const [i,plan] of hospitalEscapePlans(h).entries())if(plan.exit.floor===floor){
      const ready=routeStatus[i]?.phase==="ready";
      label(plan.exit.x,plan.exit.z,ready?"✓":"↗",ready?"#90f2b7":"#ffac70",13);
    }
    for(const q of pings)if(q.floor===floor)label(q.x,q.z,q.kind==="danger"?"!":"◎","#ff9670",16);
    for(const q of completions.filter(q=>q.floor===floor))
      drawQuestMark(svg,q,X(q.x),Y(q.z));
    svg("g",{id:"caseActors"});
    $("records").replaceChildren();
    if(!ghost){
      if(inCallStage(h))entry("คิวเรียกหัวเตียง",callOrder(h)+(h.questMode?" · ทำกริ่งตามคิว งานอื่นทำคู่ขนานได้":" · ผิดลำดับต้องเริ่มชุดนี้ใหม่"));
      for(const t of tasks){
        const q=overview.find(q=>q.id===hospitalTaskId(game,t));
        const owner=q?.owner!=null?game.players[q.owner]?.name:null;
        const para=entry("◆ "+t.title,levelName(t.floor)+" · "+hospitalStationLabel(t)+(owner?" · "+owner:""));
        if(para&&q)para.dataset.hospitalWorkId=q.id;
      }
      if(h.questMode){
        // Explain why a specific objective is not yet actionable. Keep
        // actual map rings for ready work only, and retain the full tracker.
        const locked=overview.filter(q=>q.route==null&&!q.optional&&q.status==="locked");
        if(locked.length)entry("งานที่ยังล็อก "+locked.length+" จุด","เปิดตามหลักฐานหรือระบบที่เกี่ยวข้อง ไม่ต้องรอจบบททุกงาน");
        for(const q of locked.filter(q=>q.id===selectedQuestId||q.floor===floor).slice(0,8))
          entry("ล็อก · "+q.title,q.lockReason||"ต้องทำหลักฐานที่เกี่ยวข้องก่อน");
      }
      for(const r of routeStatus){
        const para=entry("ทางหนี · "+r.title,r.state+" · "+r.location+(r.destination&&r.destination!==r.location?" · จุดออก "+r.destination:""));
        if(para)para.dataset.escapeRoute=String(r.route);
      }
      entry("แผนหนีฉุกเฉิน","ทำคดีหลักครบ · เตรียมเฉพาะทางที่เลือก · ลงมือเปิดสะสม 50 วิ ทีละคน พักหรือถูกขัดจังหวะแล้วทำต่อได้ · เปิดแล้วทุกคนต้องมาหนีเอง");
      if(h.questMode?game.installed<2:h.chapter===2)for(const q of Object.values(game.players))if(q.items?.some(i=>i.type==="fuse"))entry("ผู้ถือฟิวส์",q.name);
      for(const [c,i] of [...h.log].reverse()){
        const t=caseChapter(h,c)[i];if(t)entry("✓ "+t.title,t.line);
      }
    }
    if(warp)entry(characterName("blackout"),"เลือกชั้นและห้องที่ไม่มีคนยืนใกล้จุดวาร์ป รอ 45 วินาทีก่อนใช้ซ้ำ");
    entry("03:33",hospitalScenario.intro);
    entry("การเดินทาง",compact?"ชั้น 1 เปิดเฉพาะเขตผู้ป่วยนอก ติดตั้งฟิวส์ 2 ตัวที่ห้องเก็บของ 2 แล้วดูกล้องได้ที่รอตรวจ 3 ใช้ท่อลมข้ามห้องตรวจหรือห้องเก็บของ":"เดินขึ้นลงบันได ▲ ▼ ได้โดยไม่กด E ลิฟต์ L เปิดหลังติดตั้งฟิวส์ 2 ตัว กด E เรียกด้านนอก รอประตูเปิดแล้วเดินเข้า กด E เลือกชั้นด้านใน ทั้งคนและผีขึ้นร่วมกันได้ 6 ตัว คนมุดท่อข้ามห้องที่ชั้น 1 และ 2 ได้");
    if(opened)$("records").scrollTop=0;
  }
  // Update the countdown in place, without redrawing the map or jumping the scroll.
  for(const r of routeStatus){
    const node=$("records").querySelector('[data-escape-route="'+r.route+'"]');
    if(node){const line=r.state+" · "+r.location+(r.destination&&r.destination!==r.location?" · จุดออก "+r.destination:"");if(node.textContent!==line)node.textContent=line;}
  }
  for(const t of tasks){
    const q=overview.find(q=>q.id===hospitalTaskId(game,t));if(!q)continue;
    const node=$("records").querySelector('[data-hospital-work-id="'+q.id+'"]');
    const owner=q.owner!=null?game.players[q.owner]?.name:null;
    if(node){const line=levelName(t.floor)+" · "+hospitalStationLabel(t)+(owner?" · "+owner+" "+Math.round((q.progress||0)*100)+"%":"");if(node.textContent!==line)node.textContent=line;}
  }
  const layer=$("caseActors");layer.replaceChildren();
  if(partner)for(const [r,fill] of [[5,"#61efdb"],[1.5,"#062625"]])
    layer.append(svg("circle",{cx:X(partner.x),cy:Y(partner.z),r,fill,stroke:"#062625","stroke-width":1}));
  for(const q of dots)if(q&&!q.transit&&q.floor===floor)
    layer.append(svg("circle",{cx:X(q.x),cy:Y(q.z),r:3.6,fill:q.downed?"#ff7b70":"#91e1cd"}));
  if(floor===p.floor)layer.append(svg("path",{d:"M0 -9 6 6 0 4 -6 6Z",id:"you",transform:"translate("+X(p.x)+" "+Y(p.z)+") rotate("+-yaw*180/Math.PI+")"}));
}

// The single-floor radar uses the same level geometry, without revealing
// other actors unless a real cane echo or listen scan currently permits it.
export function hospitalRadar(c,game,p,yaw,ghost){
  c.save();c.translate(360,176);c.scale(3.8,3.8);c.lineWidth=.35;
  c.strokeStyle="#b6dfdc";c.beginPath();
  for(const [x,z] of isCompact(game.hospital)?hospitalOutline(game.hospital,p.floor):outlines[p.floor])c.lineTo(x,z);
  c.closePath();c.stroke();
  c.fillStyle="#7e9898";
  for(const b of hospitalPlan(game.hospital,p.floor).walls)if(!b.edge)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  const dot=(q,color)=>{c.beginPath();c.arc(q.x,q.z,1.15,0,2*Math.PI);c.fillStyle=color;c.fill();};
  if(ghost){
    for(const q of p.listenMarks||[])if(q.ttl>0&&q.floor===p.floor)dot(q,"#b6edfc");
  }else for(const q of [game.ghost,game.partner,...Object.values(game.players)])if(q&&q!==p&&revealed(game,p,q))dot(q,q.job?"#88bbae":"#ff7247");
  c.translate(p.x,p.z);c.rotate(-yaw);c.fillStyle="#fff";c.beginPath();c.moveTo(0,-1.6);c.lineTo(.9,1);c.lineTo(-.9,1);c.fill();
  c.restore();c.fillStyle="#ccc";c.font="bold 32px monospace";c.fillText(levelCode(p.floor),18,44);
}
