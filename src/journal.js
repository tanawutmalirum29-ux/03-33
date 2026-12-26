import { questCompletionNotices } from "./quest-completion.js";
import { dormJournal, dormRadar } from "./dorm-ui.js";
import { caseJournal,hospitalRadar } from "./hospital-journal.js";
import { listenPulse } from "./listen-perk.js";
import { bondTarget } from "./survivor-perks.js";
import { archiveRecords, archiveEvidenceComplete } from "./archive.js";
import { clueText } from "./investigation.js";
import { CONTROL_ROOM, feeds } from "./cameras.js";
import { itemTypes } from "./inventory.js";
import { stairs } from "./stairs.js";
import { searchedLocations, archiveShareChoices, pingText } from "./team-play.js";
import { revealed, wave, echoLocation } from "./echo.js";
import { exit, panel, radio, roomsOn, north, south, wings, together, walls, bells } from "./floor.js";
import { hideable } from "./storage.js";
import { discoveries } from "./narration.js";
import { chapters, stages, mission, notes, noteCount, noteDesk, records, valves, wingName } from "./story.js";

const $ = (id) => document.getElementById(id);
const X = (x) => 180 + (x - 7.1) * 11;
const Y = (z) => Math.min(330,Math.max(24,177 + (z + 9) * 10.5));
const svg = (tag, attrs, text = "") => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  el.textContent = text;
  $("plan").append(el);
  return el;
};

function drawPlan(floor) {
  $("plan").onclick=null;
  $("plan").setAttribute("viewBox","0 0 360 354");
  $("plan").replaceChildren();
  $("plan").setAttribute("aria-label", "แผนที่ชั้น " + floor);
  $("pauseTitle").textContent = "แผนที่ชั้น " + floor;
  const rooms = roomsOn(floor);
  const top = Y(north - 1.9);
  svg("rect", { x: X(-1.9), y: top, width: 198, height: Y(south + 1.9) - top, class: "route" });
  for (const { wing, side, number, z } of rooms) {
    const x = X(wing + side * 1.9), y = Y(z);
    const dx = side * 57.2;
    svg("path", {
      d: "M" + x + " " + (y - 9) + "v-27.75h" + dx + "v73.5h" + -dx + "v-27.75",
      id: "room" + number, class: "planRoom",
    });
    svg("text", { x: x + dx / 2, y: y - 12 }, number);
    const hide = hideable(number);
    svg("text", { x: x + dx / 2, y: y + 21, class: hide ? "planHide" : "planStore" }, number === CONTROL_ROOM ? "กล้อง" : hide ? "หลบ" : "ค้น");
  }
  for (const [index, wing] of wings.entries()) {
    svg("text", { x: X(wing), y: Y(north) + 5, class: "planWing" }, index ? "B" : "A");
  }
  const lower = floor === 2;
  const places = [["panel", panel, lower ? "ปั๊มน้ำ" : "ตู้ไฟ"], ["radio", radio, lower ? "แฟกซ์" : "เสียงตามสาย"],
    ["main", stairs[0], "บันไดหลัก"], ["fire", stairs[1], "บันไดหนีไฟ"]];
  if (lower) places.push(["exit",exit,"★ ทางออก"]);
  for (const [id, p, title] of places) {
    const y = p.z < 0 ? 15 : 347;
    svg("path", { d: "M" + (X(p.x) - 10) + " " + Y(p.z) + "h20", id: "mark" + id, class: "planMark" });
    svg("text", { x: X(p.x), y }, title);
  }
  svg("text", { x: 324, y: 36, class: "planWing" }, "↑ N");
  for (let i = 0; i < 5; i++) svg("circle", { id: "friend" + i, r: 4, class: "ally" });
  svg("circle", { id: "signal", r: 7, fill: "#ff4f2c", stroke: "white", "stroke-width": 1.8 });
  for (const [i, cam] of feeds.entries()) {
    if (cam.floor !== floor) continue;
    const mark = svg("path", { d: "M-4 3V-3L0-6L4-3V3Z", fill: "#89c8b2",
      transform: "translate(" + X(cam.x) + " " + Y(cam.z) + ") rotate(" + -cam.yaw * 180 / Math.PI + ")" });
    mark.append(svg("title", {}, "CAM 0" + (i + 1) + " · " + cam.name));
  }
  svg("g", { id: "groundItems" });
  svg("g", { id: "teamMarkers" });
  svg("path", { id: "you", d: "M0 -11 8 8 0 5 -8 8Z" });
}

function entry(heading, body) {
  const title = document.createElement("b");
  title.textContent = heading;
  const para = document.createElement("p");
  para.textContent = body;
  $("records").append(title, para);
  return para;
}

let previous, drawn, classicSelected;
export function updateJournal(game, me, yaw, opened = false, share = null, selectedQuestId = null) {

  const ghost = game.ghost.slot === me;
  const p = ghost ? game.ghost : game.players[me];
  if(game.hospital){drawn=previous=classicSelected=null;$("floorTabs").hidden=true;return caseJournal(game,p,yaw,opened,svg,entry,selectedQuestId);}
  $("hospitalLevels").hidden=true;$("hospitalWarp").hidden=true;$("journalName").textContent="บันทึกของเมย์";
  $("floorTabs").hidden=!game.dorm&&!ghost;
  if(game.dorm){
    drawn=previous=classicSelected=null;
    return dormJournal(game,p,yaw,opened,svg,entry,ghost?null:echoLocation(game,p));
  }
  const completions=ghost?questCompletionNotices(game):[];
  if(!ghost)classicSelected=null;
  else if(opened||![2,3].includes(classicSelected))classicSelected=completions.at(-1)?.floor??p.floor;
  const floor=ghost?classicSelected:p.floor;
  if (floor !== drawn) {
    drawn = floor;
    previous=null;
    drawPlan(drawn);
  }
  const rooms = roomsOn(drawn);
  const signal = ghost ? null : echoLocation(game,p);
  $("legend").textContent = ghost ? "ลูกศรคือตัวคุณ · ฟังทิศเสียงในหน้าจอเล่น" : signal ? (ghost ? "จุดเสียงเคาะ" : "ตรวจพบผี") + " · ชั้น " + signal.floor :
    !ghost && game.drops.some((d) => d.floor === p.floor)
      ? "สีฟ้าคือของบนพื้น · สีทองคือจุดหมาย" : "ลูกศรคือตัวคุณ · สีทองคือจุดหมาย";
  $("signal").style.display = signal && signal.floor === p.floor ? "" : "none";
  if (signal) {
    $("signal").setAttribute("cx", X(signal.x));
    $("signal").setAttribute("cy", Y(signal.z));
  }
  $("you").style.display=p.floor===drawn?"":"none";
  $("you").setAttribute("transform", "translate(" + X(p.x) + " " + Y(p.z) + ") rotate(" + -yaw * 180 / Math.PI + ")");
  for (let i = 0; i < 5; i++) {
    const ally = !ghost && i !== me && !game.players[i]?.eliminated && game.players[i], marker = $("friend" + i);
    marker.style.display = ally && together(ally,p) ? "" : "none";
    marker.classList.toggle("bondDown",!!ally&&bondTarget(p,ally));
    if (ally) {
      marker.setAttribute("cx", X(ally.x));
      marker.setAttribute("cy", Y(ally.z));
    }
  }
  const task = mission(game,p);
  const drops = ghost ? [] : game.drops.filter((d) => d.floor === p.floor);
  const pings=ghost?[]:Object.values(game.team?.pings||{}).filter(p=>p.kind!=="archive"||!!share);
  const shareable=share?archiveShareChoices(game,me):[];
  const searched=ghost?[]:searchedLocations(game);
  const version = [completions.map(q=>q.seq).join(),drawn,JSON.stringify(searched),ghost,p.floor, task.hint, JSON.stringify(pings), game.notes.join(), JSON.stringify(archiveRecords(game)), JSON.stringify(shareable), game.fuses.map((f) => f.taken).join(),
    ...drops.map((d) => [d.item.id, d.x, d.z].join())].join();
  if (!opened && previous === version) return;
  previous = version;
  if(ghost)$("floorTabs").replaceChildren(...[3,2].map(level=>{
    const el=document.createElement("button");el.type="button";
    el.textContent="ชั้น "+level+(completions.some(q=>q.floor===level)?" ●":"");
    el.setAttribute("aria-pressed",String(level===drawn));
    el.onclick=()=>{classicSelected=level;updateJournal(game,me,yaw,false,share);};return el;
  }));
  const markers = $("groundItems");
  markers.replaceChildren();
  for (const d of drops) {
    const mark = svg("circle", { cx: X(d.x), cy: Y(d.z), r: 5.3, fill: "#50e1ff", stroke: "#0d333f", "stroke-width": 1.5 });
    mark.append(svg("title", {}, itemTypes[d.item.type].name));
    markers.append(mark);
  }
  const pingLayer=$("teamMarkers");pingLayer.replaceChildren();
  for(const ping of pings){
    if(ping.floor!==drawn)continue;
    const icon=ping.kind==="archive"?String(ping.clip+1):ping.kind==="danger"?"!":ping.kind==="item"?"◆":"◎";
    const mark=svg("text",{x:X(ping.x),y:Y(ping.z)-4,fill:ping.kind==="archive"?"#ffdb92":ping.kind==="danger"?"#ff8066":ping.kind==="item"?"#68c8ff":"#9fe9a8",class:"teamPing"},icon);
    mark.append(svg("title",{},(game.players[ping.owner]?.name||"เพื่อน")+" · "+ping.room));
    pingLayer.append(mark);
  }
  for(const q of completions.filter(q=>q.floor===drawn)){
    const marker=svg("circle",{cx:X(q.x),cy:Y(q.z),r:7,fill:"#ff7950",stroke:"#fff4d0","stroke-width":2,"data-quest-completion":q.seq});
    marker.append(svg("title",{},"จุดที่ภารกิจสำเร็จ"));pingLayer.append(marker);
  }
  $("mapHint").textContent = ghost ? (completions.length?"จุดสีส้ม · ภารกิจที่สำเร็จล่าสุด":"ใช้แผนที่ดูทางเดินเท่านั้น · เสียงจะบอกทิศทาง") : task.hint;
  for (const { number } of rooms) {
    const search = task.target === "fuses" && game.fuses.some(f=>!f.taken && Math.floor(f.room/100)===drawn && wingName(f.room)===wingName(number)) && number!==CONTROL_ROOM;
    const bell = task.target==="bells" && bells.includes(number) && game.order.indexOf(number)>=game.rung;
    const evidence = task.target === "evidence" && game.evidenceRooms.some((n,i) => number === n && !game.found[i]);
    const water = task.target === "valves" && valves.some((n,i) => number === n && !game.water[i]);
    $("room" + number).classList.toggle("archiveMarked",pings.some(p=>p.kind==="archive"&&p.roomNumber===number&&p.floor===drawn));
    $("room" + number).classList.toggle("searched",searched.some(s=>s.room===number));
    $("room" + number).classList.toggle("target", !ghost && (search || bell || evidence || water || number === task.target));
  }
  for (const id of ["panel", "radio", "exit", "main", "fire"]) {
    const path = id === "main" || (id === "fire" && game.stage !== "search");
    $("mark" + id)?.classList.toggle("target", !ghost && (id === task.target || (task.target === "stairs" && path)));
  }
  $("noteTotal").textContent = noteCount(game) + " / " + notes.length;
  $("records").replaceChildren();
  const completed=archiveRecords(game);
  if(!ghost&&completed.length){
    const title=document.createElement("b");title.textContent="ภาพย้อนหลัง 03:33";$("records").append(title);
    if(shareable.length){
      const list=document.createElement("div");list.className="archiveJournalShare";list.setAttribute("aria-label","ส่งเบาะแสกริ่ง");
      for(const record of shareable){
        const button=document.createElement("button");button.type="button";button.className="archiveJournalPing";
        button.textContent="ส่ง "+(record.index+1)+" · "+record.room;
        button.setAttribute("aria-label","ส่งกริ่งช่วง "+(record.index+1)+" ห้อง "+record.room);
        const current=game.team?.pings?.[me];button.setAttribute("aria-pressed",String(current?.kind==="archive"&&current.clip===record.index));
        button.onclick=()=>share(record.index);list.append(button);
      }
      $("records").append(list);
    }
    const para=document.createElement("p");
    para.textContent=completed.map(c=>"ช่วง "+(c.index+1)+" · ห้อง "+c.room).join(" → ");$("records").append(para);
  }
  if(!ghost)for(const ping of pings)entry(pingText(ping)+" · "+(game.players[ping.owner]?.name||"เพื่อน"),"ชั้น "+ping.floor+" · "+ping.room);
  const index = stages.indexOf(game.stage);
  if(game.archiveMode&&game.stage==="bells"&&!ghost)entry(chapters[index][0],"ห้องกล้อง 210 มีภาพเก่าของแม่บ้าน ดูภาพย้อนหลังครบสามช่วง แล้วกดกริ่งตามลำดับที่บันทึกไว้");
  else entry(...chapters[index]);
  if(!ghost&&searched.length)entry("ทีมค้นแล้ว (เฉพาะช่วงภารกิจนี้)",searched.map(s=>"ห้อง "+s.room+" "+({drawers:"ลิ้นชักบน",lowerDrawers:"ลิ้นชักล่าง",cupboards:"ตู้",files:"แฟ้ม "+(s.index+1)})[s.type]).join(" · ")+" · ตรวจซ้ำได้เมื่อภารกิจเปลี่ยน");
  if(!ghost&&archiveEvidenceComplete(game))entry("พบภาพเพิ่มเติม","หนีออกจากหอให้สำเร็จ แล้วเลือกดูภาพพิเศษในหน้าสรุปผล");
  if(!ghost)for(const clue of (game.investigation?.records||[]).slice().reverse())entry(clue.title+" · ห้อง "+clue.room,clueText(game,clue));
  game.found.forEach((found, i) => {
    if (found) entry("หลักฐาน · ห้อง " + game.evidenceRooms[i], discoveries[i].text);
  });
  for (const [i, note] of notes.entries()) {
    const text = game.notes[i] ? note : "ยังไม่พบ · ลองดูห้อง " + (i < 3 ? noteDesk(game,i).number : records[i - 3]);
    entry("หน้าที่ " + (i + 1), text);
  }
  for (let i = index - 1; i >= 0; i--) entry(...chapters[i]);
  if (opened) $("records").scrollTop = 0;
}

// An overhead view follows the same expanding wave as the world shader.
export function radar(game, p, yaw) {
  const canvas = $("radar");
  const ghost=game.ghost===p;
  const pulse = ghost?listenPulse(p):wave(p,p);
  const signal = ghost?null:echoLocation(game,p);
  canvas.hidden = !!p.hidden || !(pulse || signal);
  if (canvas.hidden) return;
  const c = canvas.getContext("2d");
  c.clearRect(0,0,720,390);
  if(game.dorm)return dormRadar(c,game,p,yaw,pulse,signal);
  if(game.hospital)return hospitalRadar(c,game,p,yaw,ghost);
  const target = signal;
  for (const floor of [3,2]) {
    c.save();
    c.translate(floor === 3 ? 0 : 360,0);
    c.font = "bold 38px monospace";
    c.fillStyle = floor === p.floor ? "#fff" : "#a1a5a8";
    c.fillText("0"+floor,18,45);
    c.translate(0,35);
    const circle = (at,r,color) => {
      c.beginPath();
      c.arc(X(at.x),Y(at.z),r,0,2*Math.PI);
      c.fillStyle = color;
      c.fill();
    };
    c.save();
    if (pulse) {
      c.beginPath();
      c.arc(X(pulse.x),Y(pulse.z),Math.max(3,pulse.radius*10.75),0,Math.PI*2);
      c.strokeStyle = "#fff";
      c.lineWidth = 4;
      c.stroke();
      if(!ghost)c.clip();
    }
    c.fillStyle = ghost?(floor===p.floor?"#879d9f":"#617578"):(floor === p.floor ? "#cbd7d8" : "#7e8989");
    for (const wall of walls)
      c.fillRect(X(wall.x-wall.w/2),Y(wall.z-wall.d/2),Math.max(4,wall.w*11),Math.max(4,wall.d*10.5));
    if (pulse&&!ghost) for (const friend of Object.values(game.players))
      if (!friend.eliminated && friend.floor === floor && friend !== p && revealed(game,p,friend)) circle(friend,8,"#9aa3a5");
    c.restore();
    if(ghost&&pulse)for(const mark of p.listenMarks||[])if(mark.floor===floor&&mark.ttl>0){
      c.save();c.globalAlpha=Math.min(1,mark.ttl*2);circle(mark,13,"#b6edfc");circle(mark,6,"#152831");c.restore();
    }
    if (target && target.floor === floor) {
      circle(target,20,pulse ? "#fff" : "#ff5d43");
      circle(target,10,"#131313");
    }
    if (floor === p.floor) {
      c.translate(X(p.x),Y(p.z));
      c.rotate(-yaw);
      c.beginPath();
      c.moveTo(0,-19); c.lineTo(13,12); c.lineTo(0,7); c.lineTo(-13,12);
      c.fillStyle = "white";
      c.fill();
    }
    c.restore();
  }
}
