// Build a self-contained player map with the journal's own metre coordinates.
// No save data, live actors, room codes or network calls.
import {dormProfiles,scopeSummary} from "../src/map-scope.js";
import {dormPlan} from "../src/dorm-scope.js";
import {levelName} from "../src/dorm-plan.js";
import {drawDormFloor,dormProjection,dormDirections} from "../src/dorm-map-art.js";

const escape=value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
const panels=["compact","standard","full"];
function drawing(profile,f){
 const plan=dormPlan(profile,f),projection=dormProjection(plan,f),parts=[];
 const svg=(tag,attrs,text="")=>{
  const props=Object.entries(attrs).map(([key,v])=>key+'="'+escape(typeof v==="number"?+v.toFixed(3):v)+'"').join(" ");
  parts.push("<"+tag+" "+props+">"+escape(text)+"</"+tag+">");
 };
 drawDormFloor(svg,plan,f,projection,profile);
 const title=levelName(f),name=profile.profileId;
 const label=title+" · "+plan.rooms.length+" ห้อง";
 return `<article id="${name}-${f}" ${name==="compact"&&f===1?"":"hidden"}>
   <div class="sheet"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${projection.viewBox}" role="img" aria-label="${label}">${parts.join("")}</svg></div>
   <div class="notes"><h2>${label}</h2><p>${dormDirections(plan,f)}</p></div>
  </article>`;
}
export function dormGuide(){
 const layout=panels.map(id=>{
  const profile=dormProfiles[id],info=scopeSummary("dorm",id);
  return `<section id="${id}" ${id==="compact"?"":"hidden"}>
   <div class="meta"><span>${info.floors} ชั้น</span><span>${info.required} งาน</span><span>${info.routes} ทางออก</span><time>${info.time}</time></div>
   <nav aria-label="เลือกชั้น">${profile.floors.map(f=>`<button data-floor="${f}" aria-pressed="${f===1}">${levelName(f)}</button>`).join("")}</nav>
   ${profile.floors.map(f=>drawing(profile,f)).join("")}
   </section>`;
 }).join("");
 return `<!doctype html>
<html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>หอพักต้องห้าม · แผนผัง 03:33</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#071111;color:#dfe9df;font:16px/1.55 "Noto Sans Thai",Tahoma,sans-serif}
main{max-width:1110px;margin:auto;padding:clamp(14px,3vw,36px)}
header,.meta,nav,footer{display:flex;align-items:center;gap:.6em;flex-wrap:wrap}
header{justify-content:space-between;padding-bottom:14px;border-bottom:1px solid #435956}
h1,h2,p{margin:0}h1{font-size:clamp(21px,3vw,32px)}header b,time{font:700 20px monospace;letter-spacing:.09em;color:#85dfcb}
nav{margin:13px 0;gap:6px}button{background:#102322;color:#c4d6d0;border:1px solid #39504e;padding:.55em .95em;border-radius:5px;font:inherit;cursor:pointer}
button[aria-pressed=true]{background:#163a36;color:#9cf8e6;border-color:#77decc}
button:focus-visible{outline:3px solid #f5bc65}button small{color:#c7c8b9;display:block}
nav[aria-label="ขนาดแมพ"] button{flex:1;padding:.5em .2em;font-size:clamp(12px,2.2vw,16px)}
.meta{gap:1em;color:#bdceca;font-size:15px}.meta time{color:#f9c382;margin-left:auto;font-size:17px}
article:not([hidden]){display:grid;grid-template-columns:minmax(0,2.7fr) minmax(225px,1fr);gap:22px}
.sheet{display:grid;place-items:center;background:linear-gradient(#92fcc708 1px,transparent 1px),linear-gradient(90deg,#92fcc708 1px,transparent 1px),#081514;background-size:21px 21px;border:1px solid #36514d}
svg{width:100%;max-height:66vh;display:block}text{fill:#f3f2db;text-anchor:middle;font:bold 9px "Noto Sans Thai",Tahoma,sans-serif;paint-order:stroke;stroke:#081514;stroke-width:1.55}
.roomNumber{font:700 12px monospace}.stairLetter{font:bold 10px monospace}.gateName{fill:#9de9bf}.planWing{fill:#adc9b9}.notes{align-self:center;border-left:3px solid #477e72;padding-left:18px}
.notes h2{font-size:21px;margin-bottom:7px}.notes p{color:#bfcfca}footer{border-top:1px solid #334946;margin-top:18px;padding-top:13px;gap:.5em 1em;color:#9db8b2;font-size:14px}
.a{color:#77decc}.b{color:#edba76}.off{color:#e99986}
@media(max-width:700px){article:not([hidden]){display:block}.notes{margin-top:14px}.notes h2{font-size:17px}svg{max-height:none}}
</style>
<main><header><h1>ผังหอพักต้องห้าม</h1><b>03:33</b></header>
<nav aria-label="ขนาดแมพ"><button data-size="compact" aria-pressed="true">Compact<small>1–2 คน</small></button><button data-size="standard" aria-pressed="false">Standard<small>3–4 คน</small></button><button data-size="full" aria-pressed="false">Large / Full<small>5–8 คน หรือเต็มแมพ</small></button></nav>
${layout}
<footer><b class="a">A · ตะวันตก</b><b class="b">B · ตะวันออก</b><span>↔ ทางลัด</span><span>ฟ้า ปีน · เหลือง พับไม้</span><span class="off">× ปิดซ่อม</span><span>ตัวอักษรในกรอบคือบันได</span></footer>
</main>
<script>
for(const button of document.querySelectorAll("button")){
 button.addEventListener("click",()=>{
  for(const other of button.parentElement.children)other.setAttribute("aria-pressed",String(other===button));
  if(button.dataset.size){
   for(const page of document.querySelectorAll("section"))page.hidden=page.id!==button.dataset.size;
  }else{
   const page=button.closest("section");
   for(const item of page.querySelectorAll("article"))item.hidden=item.id!==page.id+"-"+button.dataset.floor;
  }
 });
}
</script></html>`;
}
