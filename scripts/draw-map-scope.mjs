// Review sheet built from the profile's real geometry and station positions.
import {readFileSync,writeFileSync} from "node:fs";
import {hospitalCompact as scope} from "../src/map-scope.js";
import {hospitalPlan,F1} from "../src/hospital-plan.js";
import {hospitalDependencyTasks,hospitalEscapePlans} from "../src/hospital.js";

const h={profileId:scope.profileId,profileVersion:scope.profileVersion,questMode:true},plan=hospitalPlan(h,F1);
const jobs=hospitalDependencyTasks(h),exits=hospitalEscapePlans(h);
const ink="#e9f1ec",muted="#aec6c6",yellow="#ffcf77",colors=["#7ae5c2","#ffa390"];
const x=n=>+(60+(n+70)*9).toFixed(2),y=n=>+(160+(n+25)*9).toFixed(2);
const coords=points=>points.map(([a,b])=>x(a)+","+y(b)).join(" ");
const outline=coords(scope.outline);
const output=file=>new URL("../docs/qa/adaptive-map-scope/"+file,import.meta.url);
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="1560" height="980" viewBox="0 0 1560 980" font-family="Noto Sans Thai, Tahoma, sans-serif">
<title>โรงพยาบาลร้าง · Compact · ผังตรวจเส้นทางชั้น 1</title>
<defs><clipPath id="bounds"><polygon points="${outline}"/></clipPath></defs>
<rect width="1560" height="980" fill="#0c191f"/>
<path d="M1018 40V940 M58 118H965 M1060 118H1504" stroke="#40606a" stroke-width="2"/>`];
const add=s=>parts.push(s);
const label=(X,Y,msg,size=20,color=ink,weight=400,anchor="start")=>
  add(`<text x="${X}" y="${Y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${color}">${msg}</text>`);
const badge=(X,Y,id,color,r=15)=>{
  add(`<circle cx="${X}" cy="${Y}" r="${r}" fill="${color}" stroke="#10232b" stroke-width="2"/>`);
  label(X,Y+5,id,15,"#10232b",700,"middle");
};
const box=({x:a,z:b,w,d},fill,min=1)=>
  add(`<rect x="${x(a-w/2)}" y="${y(b-d/2)}" width="${Math.max(min,+(w*9).toFixed(2))}" height="${Math.max(min,+(d*9).toFixed(2))}" fill="${fill}"/>`);
const time=Math.floor(scope.seconds/60)+":"+String(scope.seconds%60).padStart(2,"0");
label(60,56,"03:33   /   โรงพยาบาลร้าง",32,ink,700);
label(60,94,`ห้องฝึก    ·    Compact v${scope.profileVersion}    /    ชั้น 1    /    ${plan.rooms.length} ห้อง    /    เวลา ${time} นาที`,21,muted);
label(965,67,"1F",44,colors[0],700,"end");
const layoutStart=parts.length;
add(`<polygon points="${outline}" fill="#213945" stroke="#91b1bb" stroke-width="4" stroke-linejoin="round"/><g clip-path="url(#bounds)">`);
for(const r of plan.rooms)box(r,"#304e5a");
for(const q of plan.props)if(q.w&&q.d)box(q,"#20333c");
for(const w of plan.walls)box(w,w.cover?"#a8b9bd":w.shutter?"#7c9aa6":"#96b4be",2);
for(const d of plan.doors)box(d,"#557e86",2);
const layout=parts.slice(layoutStart).join("\n")+"</g>";
for(const [i,z] of [-9.7,8.91].entries()){
  const pts=coords([[-47,0],[-47,z],[-12,z],[-12,0]]);
  add(`<polyline points="${pts}" stroke="${i?"#d7afec":"#80c8ff"}" stroke-width="4" stroke-dasharray="9 5" fill="none"/>`);
}
add(`<path d="M${x(-47)} ${y(0)}H${x(-12)}" stroke="#f6f2ea" stroke-width="4" stroke-dasharray="9 5"/></g>`);
label(1060,56,`งานคดีหลัก ${jobs.length} งาน`,28,ink,700);
label(1060,94,"หมายเลขใช้ระบุตำแหน่ง บางงานทำพร้อมกันได้",18,muted);
for(const [i,{task:t}] of jobs.entries()){
  const Y=155+i*47;
  badge(x(t.x),y(t.z),i+1,yellow);
  badge(1075,Y,i+1,yellow);
  label(1103,Y+7,t.title,19,ink,600);
  label(1504,Y+7,t.name,18,muted,400,"end");
}
add('<path d="M1060 628H1504" stroke="#40606a" stroke-width="2"/>');
label(1060,674,"เลือกทางหนีหลังจบคดี",25,ink,700);
for(const [i,r] of exits.entries()){
  const code="AB"[i],color=colors[i],Y=719+i*123;
  badge(x(r.exit.x),y(r.exit.z),code,color,20);
  badge(1075,Y,code,color);
  label(1103,Y+7,r.exit.name,21,color,700);
  label(1504,Y+7,`เปิดสะสม ${r.wait} วินาที`,17,muted,400,"end");
  for(const [j,t] of r.prep.entries()){
    const id=code+(j+1);
    badge(x(t.x),y(t.z),id,color,17);
    label(1103,Y+41+j*29,id+"   "+t.title,17);
    label(1504,Y+41+j*29,t.name,17,muted,400,"end");
  }
}
label(60,601,"ทางวนฝั่งตะวันตก",24,ink,700);
for(const [i,[color,title]] of [["#80c8ff","อ้อมด้านหลังห้องตรวจ"],["#d7afec","อ้อมด้านหลังห้องทำแผล"],["#f6f2ea","ทางเดินกลาง ใช้ร่วมกัน"]].entries()){
  add(`<path d="M60 ${644+i*40}h58" stroke="${color}" stroke-width="4" stroke-dasharray="9 5"/>`);
  label(137,651+i*40,title,19,muted);
}
label(60,812,"กรอบทึบแสดงเขตที่เปิดให้เดิน",19,ink);
label(60,848,"ไม่มีทางขึ้นลงชั้นอื่นในรอบนี้",19,muted);
add("</svg>");
writeFileSync(output("hospital-compact.svg"),parts.join("\n")+"\n");

// Replay the measured points without running any AI or changing the layout.
if(process.argv.includes("--hits")){
  const [header,...rows]=readFileSync(output("bot-rounds.csv"),"utf8").trim().split(/\r?\n/).map(s=>s.split(","));
  const value=(row,name)=>row[header.indexOf(name)];
  const fill=t=>t<60?"#ff8678":t<120?yellow:"#91d9ff";
  parts.length=0;
  add(`<svg xmlns="http://www.w3.org/2000/svg" width="1560" height="980" viewBox="0 0 1560 980" font-family="Noto Sans Thai, Tahoma, sans-serif">
<title>โรงพยาบาล Compact · ตำแหน่งที่ถูกโจมตีครั้งแรก</title>
<defs><clipPath id="bounds"><polygon points="${outline}"/></clipPath><g id="plan">${layout}</g></defs>
<rect width="1560" height="980" fill="#0c191f"/>
<path d="M780 142V920 M55 120H1505 M55 852H1505" stroke="#40606a" stroke-width="2"/>`);
  label(56,57,"ตำแหน่งที่ถูกโจมตีครั้งแรก",34,ink,700);
  label(56,94,"โรงพยาบาล Compact    /    Warden 1 ตัว    /    30 รอบต่อกลุ่ม    /    seed 1–30",20,muted);
  for(const [i,msg] of ["ต่ำกว่า 1 นาที","1 ถึงไม่ถึง 2 นาที","ตั้งแต่ 2 นาที"].entries()){
    add(`<circle cx="${862+i*223}" cy="67" r="9" fill="${fill(i*60)}"/>`);
    label(884+i*223,74,msg,20);
  }
  for(const n of [1,2]){
    const offset=(n-1)*770;
    const group=rows.filter(r=>value(r,"profile")==="compact"&&+value(r,"survivors")===n);
    if(group.length!==30)throw Error("Expected 30 Compact runs per group");
    const times=group.map(r=>+value(r,"firstHit")).sort((a,b)=>a-b);
    label(56+offset,185,`บอทผู้รอดชีวิต ${n} คน`,26,ink,700);
    label(736+offset,185,"มัธยฐาน "+((times[14]+times[15])/2).toFixed(2)+" วินาที",20,muted,400,"end");
    add(`<g transform="translate(${10+offset} 118) scale(.75)"><use href="#plan"/>`);
    for(const row of group){
      const a=value(row,"firstHitX"),b=value(row,"firstHitZ"),t=value(row,"firstHit");
      if(!a||!b||!t||![a,b,t].every(v=>Number.isFinite(+v)))throw Error("Missing first hit");
      add(`<circle cx="${x(+a)}" cy="${y(+b)}" r="10" fill="${fill(+t)}" fill-opacity=".88" stroke="#0c191f" stroke-width="1.7"><title>seed ${+value(row,"seed")} · ${+t} วินาที</title></circle>`);
    }
    add("</g>");
    label(56+offset,900,`ถูกโจมตีภายในนาทีแรก ${times.filter(t=>t<60).length} จาก 30 รอบ`,22,ink,600);
  }
  label(56,950,"จุดละ 1 รอบ ตำแหน่งอาจทับกันได้ เวลานับจากเริ่มรอบจนผู้ล่าโจมตีโดนคนแรกในทีม",18,muted);
  add("</svg>");
  writeFileSync(output("first-hit.svg"),parts.join("\n")+"\n");
}
