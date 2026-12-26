import { outlines,hospitalPlans,levelName,levelCode,ROOF } from "./hospital-plan.js";
import { hospitalScenario,chapters,currentTasks,taskTotal,inCallStage,callOrder } from "./hospital.js";
import { revealed } from "./echo.js";

const $=id=>document.getElementById(id);
const path=points=>points.map(p=>p.join(",")).join(" ");
let last;
export function caseJournal(game,p,yaw,opened,svg,entry){
  const h=game.hospital,ghost=p===game.ghost,plan=hospitalPlans[p.floor],outline=outlines[p.floor];
  const xs=outline.map(q=>q[0]),zs=outline.map(q=>q[1]);
  const x0=(Math.min(...xs)+Math.max(...xs))/2,z0=(Math.min(...zs)+Math.max(...zs))/2;
  const scale=Math.min(330/(Math.max(...xs)-Math.min(...xs)),302/(Math.max(...zs)-Math.min(...zs)));
  const X=x=>180+(x-x0)*scale,Y=z=>178+(z-z0)*scale;
  const tasks=ghost?[]:currentTasks(game,p);
  const dots=ghost?[game.partner]:Object.values(game.players).filter(q=>q!==p&&!q.eliminated);
  const pings=ghost?[]:Object.values(game.team?.pings||{});
  const version=[p.floor,ghost,h.log.length,h.done,game.installed,tasks.map(t=>t.title),
    game.drops.map(d=>d.item.id),pings.map(q=>q.sentAt)].join("|");
  if(opened||last!==version){
    last=version;
    $("plan").replaceChildren();
    $("plan").setAttribute("aria-label",levelName(p.floor));
    $("pauseTitle").textContent=levelName(p.floor);
    $("mapHint").textContent="ลิฟต์ "+game.installed+"/2 · บันไดริมทางเดินทั้งสองฝั่ง";
    $("legend").textContent=ghost?"▲ ตำแหน่งคุณ · + บันได · L ลิฟต์":"ทอง ภารกิจ · ฟ้า ของตก · เส้นประ ทางมุดท่อ";
    $("journalName").textContent="เวรสุดท้ายของสายฝน ";
    $("noteTotal").textContent=h.log.length+"/"+taskTotal;
    svg("polygon",{points:path(outline.map(([x,z])=>[X(x),Y(z)])),class:"route"});
    const label=(x,z,text,color="#e3efe8",size=10)=>svg("text",{x:X(x),y:Y(z)+3,style:"fill:"+color+";font-size:"+size+"px"},text);
    for(const w of plan.walls)if(!w.edge)svg("rect",{x:X(w.x-w.w/2),y:Y(w.z-w.d/2),width:Math.max(1.25,w.w*scale),height:Math.max(1.25,w.d*scale),fill:"#8caaa7"});
    for(const b of plan.props)svg("rect",{x:X(b.x-b.w/2),y:Y(b.z-b.d/2),width:b.w*scale,height:b.d*scale,fill:"#101d1c"});
    for(const r of plan.rooms)label(r.x,r.z,r.name);
    if(p.floor===ROOF)label(0,16,"ลาน ฮ.");
    for(const q of plan.ports){
      if(q.kind==="vent"){
        if(ghost||q.dir<0)continue;
        svg("line",{x1:X(q.x),y1:Y(q.z),x2:X(q.end.x-.6),y2:Y(q.end.z),stroke:"#7effe5","stroke-width":2,"stroke-dasharray":"3 2"});
      }else label(q.x,q.z,q.kind==="lift"?"L":q.to>p.floor?"▲":"▼","#83eff5",12);
    }
    for(const d of game.drops)if(!ghost&&d.floor===p.floor)svg("circle",{cx:X(d.x),cy:Y(d.z),r:3.3,fill:"#55dcff"});
    for(const t of tasks)if(t.floor===p.floor)svg("circle",{cx:X(t.x),cy:Y(t.z),r:5,stroke:"#ffce70","stroke-width":2,fill:"none"});
    for(const q of pings)if(q.floor===p.floor)label(q.x,q.z,q.kind==="danger"?"!":"◎","#ff9670",16);
    svg("g",{id:"caseActors"});
    $("records").replaceChildren();
    if(!ghost){
      if(inCallStage(h))entry("คิวเรียกหัวเตียง",callOrder(h)+" · ผิดลำดับต้องเริ่มชุดนี้ใหม่");
      for(const t of tasks)entry("◆ "+t.title,levelName(t.floor)+" · "+t.name);
      if(h.chapter===2)for(const q of Object.values(game.players))if(q.items?.some(i=>i.type==="fuse"))entry("ผู้ถือฟิวส์",q.name);
      for(const [c,i] of [...h.log].reverse()){
        const t=chapters[c][i];entry("✓ "+t.title,t.line);
      }
    }
    entry("03:33",hospitalScenario.intro);
    entry("การเดินทาง","กด E ที่ประตูบันได ▲ ขึ้น ▼ ลง หรือ L ลิฟต์หลังติดตั้งฟิวส์ 2 ตัว คนมุดท่อข้ามห้องที่ชั้น 1 และ 2 ได้");
    if(opened)$("records").scrollTop=0;
  }
  const layer=$("caseActors");layer.replaceChildren();
  for(const q of dots)if(q&&!q.transit&&q.floor===p.floor)
    layer.append(svg("circle",{cx:X(q.x),cy:Y(q.z),r:3.6,fill:q.downed?"#ff7b70":"#91e1cd"}));
  layer.append(svg("path",{d:"M0 -9 6 6 0 4 -6 6Z",id:"you",transform:"translate("+X(p.x)+" "+Y(p.z)+") rotate("+-yaw*180/Math.PI+")"}));
}

// The single-floor radar uses the same level geometry, without revealing
// other actors unless a real cane echo or listen scan currently permits it.
export function hospitalRadar(c,game,p,yaw,ghost){
  c.save();c.translate(360,176);c.scale(7,7);c.lineWidth=.35;
  c.strokeStyle="#b6dfdc";c.beginPath();
  for(const [x,z] of outlines[p.floor])c.lineTo(x,z);
  c.closePath();c.stroke();
  c.fillStyle="#7e9898";
  for(const b of hospitalPlans[p.floor].walls)if(!b.edge)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  const dot=(q,color)=>{c.beginPath();c.arc(q.x,q.z,1.15,0,2*Math.PI);c.fillStyle=color;c.fill();};
  if(ghost){
    for(const q of p.listenMarks||[])if(q.ttl>0&&q.floor===p.floor)dot(q,"#b6edfc");
  }else for(const q of [game.ghost,game.partner,...Object.values(game.players)])if(q&&q!==p&&revealed(game,p,q))dot(q,q.job?"#88bbae":"#ff7247");
  c.translate(p.x,p.z);c.rotate(-yaw);c.fillStyle="#fff";c.beginPath();c.moveTo(0,-1.6);c.lineTo(.9,1);c.lineTo(-.9,1);c.fill();
  c.restore();c.fillStyle="#ccc";c.font="bold 32px monospace";c.fillText(levelCode(p.floor),18,44);
}
