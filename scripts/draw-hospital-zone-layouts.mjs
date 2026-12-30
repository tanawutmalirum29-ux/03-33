// Native coordinates from the authoritative map, not a guessed illustration.
import {writeFileSync,mkdirSync} from "node:fs";
import {hospitalProfiles} from "../src/map-scope.js";
import {hospitalPlan,hospitalOutline,hospitalPlans,grounds,outlines} from "../src/hospital-plan.js";
import {hospitalDependencyTasks,hospitalEscapePlans} from "../src/hospital.js";
import {bakeHospitalGrid} from "../src/hospital-bot.js";
const out="docs/qa/hospital-zones";mkdirSync(out,{recursive:true});
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;");
for(const [id,profile] of Object.entries(hospitalProfiles)){
 const h={...profile,questMode:true},floors=profile.floors,width=1000,height=130+(floors.length>2?2:1)*390;
 let parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#14232b"/><g font-family="Noto Sans Thai, Tahoma, sans-serif" fill="#eef7f1">`];
 const area=floors.reduce((a,f)=>a+bakeHospitalGrid(f,h).filter(Boolean).length,0),count={compact:"1–2",standard:"3–4",large:"5–6",full:"7–9"}[id];
 const tasks=hospitalDependencyTasks(h).map(n=>n.task),exits=hospitalEscapePlans(h);
 parts.push(`<text x="30" y="36" font-size="25" font-weight="bold">${id.toUpperCase()} · ${count} ผู้รอดชีวิต · ${area.toLocaleString("en-US")} ช่องเดินได้ (ประมาณ ตร.ม.)</text><text x="30" y="65" font-size="16">ผังทางเดินทดลอง · ${profile.required} งานหลัก · ${profile.routes.length} ทางหนี · คงอาคารเดิม: ตอกแผงปิดเขตที่ไม่ใช้</text>`);
 for(const [i,f] of floors.entries()){
  const ox=25+(i%2)*490,oy=88+Math.floor(i/2)*390,scale=3.05,X=x=>ox+(x+70)*scale,Y=z=>oy+30+(z+60)*scale;
  const poly=points=>points.map(([x,z])=>`${X(x)},${Y(z)}`).join(" ");
  const plan=hospitalPlan(h,f),original=f===11?grounds:outlines[f],active=hospitalOutline(h,f);
  parts.push(`<text x="${ox}" y="${oy+18}" font-size="17">${({10:"B1",11:"ชั้น 1",12:"ชั้น 2",13:"ดาดฟ้า"})[f]} · ${plan.rooms.length} ห้อง · ${bakeHospitalGrid(f,h).filter(Boolean).length.toLocaleString()} ช่องเดิน</text>`,
   `<polygon points="${poly(original)}" fill="#4e3d43" stroke="#87949a" stroke-dasharray="5 5"/><polygon points="${poly(active)}" fill="#36534f" stroke="#e7c16c" stroke-width="2"/>`);
  for(const r of plan.rooms)parts.push(`<rect x="${X(r.x-r.w/2)}" y="${Y(r.z-r.d/2)}" width="${r.w*scale}" height="${r.d*scale}" fill="#446879" stroke="#253843" stroke-width=".6"/>`);
  for(const w of plan.walls){const color=w.zoneBoundary||w.shutter?"#ffd17d":"#a7c1ca";if(w.cos!=null){parts.push(`<line x1="${X(w.x-w.cos*w.w/2)}" y1="${Y(w.z-w.sin*w.w/2)}" x2="${X(w.x+w.cos*w.w/2)}" y2="${Y(w.z+w.sin*w.w/2)}" stroke="${color}" stroke-width="1"/>`);}else parts.push(`<rect x="${X(w.x-w.w/2)}" y="${Y(w.z-w.d/2)}" width="${Math.max(.9,w.w*scale)}" height="${Math.max(.9,w.d*scale)}" fill="${color}"/>`);}
  for(const q of tasks.filter(t=>t.floor===f))parts.push(`<circle cx="${X(q.x)}" cy="${Y(q.z)}" r="3.7" fill="#f7ad55" stroke="#18272b"/>`);
  for(const {prep,exit} of exits){for(const q of prep.filter(t=>t.floor===f))parts.push(`<circle cx="${X(q.x)}" cy="${Y(q.z)}" r="3" fill="#e1bbfd"/>`);if(exit.floor===f)parts.push(`<circle cx="${X(exit.x)}" cy="${Y(exit.z)}" r="6" fill="#70f5c6" stroke="#12242b"/><text x="${X(exit.x)+7}" y="${Y(exit.z)-7}" font-size="11" paint-order="stroke" stroke="#14232b" stroke-width="2">${esc(exit.name)}</text>`);}
  for(const q of plan.ports.filter(q=>["stairs","lift","ramp"].includes(q.kind)))parts.push(`<rect x="${X(q.x)-2.5}" y="${Y(q.z)-2.5}" width="5" height="5" fill="${q.kind==="ramp"?"#cfeb74":"#6ed5fe"}"/>`);
 }
 parts.push(`<text x="30" y="${height-19}" font-size="14">แดงเข้ม = เขตปิด · เหลือง = แนวแผงกั้น · ส้ม = งานหลัก · ม่วง = งานเปิดทางหนี · เขียว = ทางหนี · ฟ้า = บันได/ลิฟต์</text></g></svg>`);
 writeFileSync(`${out}/${id}.svg`,parts.join("\n"));
}
