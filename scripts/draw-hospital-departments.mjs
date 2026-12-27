// node scripts/draw-hospital-departments.mjs <base checkout> [output directory]
// Static, north-up orthographic plates. All coordinates below are metres.
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {B,F1,F2,ROOF,levels,hospitalPlans,grounds,outlines,pad,hospitalEscapeGates} from "../src/hospital-plan.js";
const base=await import(pathToFileURL(resolve(process.argv[2],"src/hospital-plan.js")));
const out=resolve(process.argv[3]||"docs/qa/hospital-departments");
await mkdir(out,{recursive:true});
const dark="#183040",blue="#006aad",amber="#b85400",red="#bf263a",green="#05634e",violet="#814eb2";
const num=n=>+n.toFixed(4);
const rect=({x,z,w,d,angle},color,extra="")=>
  `<rect x="${num(x-w/2)}" y="${num(z-d/2)}" width="${num(w)}" height="${num(d)}" fill="${color}"`+
  (angle?` transform="rotate(${num(-angle*180/Math.PI)} ${num(x)} ${num(z)})"`:"")+extra+"/>";
const line=(x,y,u,v,color,size=.2,extra="")=>
  `<path d="M${num(x)} ${num(y)}L${num(u)} ${num(v)}" stroke="${color}" stroke-width="${size}"${extra}/>`;
const label=(x,y,s,size=1.35,color=dark,anchor="middle",extra="")=>
  `<text x="${num(x)}" y="${num(y)}" font-size="${size}" fill="${color}" text-anchor="${anchor}"${extra}>${s}</text>`;
const shifted=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)>.0001;
const cross=(x,z)=>[-1,1].map(k=>line(x-.56,z-.56*k,x+.56,z+.56*k,red,.36)).join("");
const box=(x,z,w,d,color)=>rect({x,z,w,d},color);
const poly=(points,color)=>`<polygon points="${points.join(" ")}" fill="${color}"/>`;
function plate(f,after){
  const old=base.hospitalPlans[f],now=hospitalPlans[f],p=after?now:old;
  const code=p.rooms[0].code.slice(0,2),half=f===F1?74:f===B?64:55,depth=f===F1?60:40;
  const title=["ลานจอดรถและห้องระบบ","ผู้ป่วยนอก","ผู้ป่วยใน","ลานเครื่องจักรและกู้ภัย"][f-B];
  const status=after?"หลังปรับ":"ก่อนปรับ",h=2*depth+24;
  const a=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-half} ${-depth-12} ${2*half} ${h}" width="${32*half}" height="${16*h}" font-family="Arial, Noto Sans Thai, sans-serif" font-weight="600">`,
    `<title>03:33 · ${code} · ${title} · ${status}</title>`,
    box(0,0,2*half,h,"#edf1f3"),box(0,-depth-7.5,2*half,9,dark),
    label(-half+3,-depth-6,`${code}   /   ${title}`,3.4,"white","start"),
    label(half-3,-depth-6.4,`${status}  ·  ${p.rooms.length} ห้อง  ·  ${p.doors.length} ประตู`,2.1,"#c2f5df","end")];
  if(f===F1)a.push(poly(grounds,"#dfe9df"));
  a.push(poly(outlines[f],"#ffffff"));
  if(f===ROOF)a.push(`<circle cx="${pad.x}" cy="${pad.z}" r="8" stroke="#a4b8be" fill="#f3f6f4" stroke-width=".23"/>`,label(pad.x,pad.z+2,"H",6,"#91a9b2"));
  for(const b of p.bays)a.push(box(b.x,b.z,2.58,5.55,"#e2e9ec"));
  for(const r of p.rooms)a.push(rect(r,r.style==="lobby"?"#f2ede0":"#e3eef3"));
  for(const q of [...p.props,...p.devices]){
    if(!q.w||!q.d)continue;
    const lift=q.kind==="lift",stair=q.kind==="stairwell";
    a.push(rect(q,lift||stair?"#8695aa":q.kind==="ramp"?"#cdd6d1":q.kind==="tree"?"#aac9ba":"#b2c3ce"));
    if(stair)for(let j=-3;j<=3;j++)a.push(line(q.x-2.55,q.z+j*.8,q.x+2.55,q.z+j*.8,"#e8efef",.23));
    if(lift)a.push(label(q.x,q.z+.55,"L",1.6,"white"));
    if(q.kind==="ramp")a.push(label(q.x,q.z,"R",2.3));
  }
  for(const wall of p.walls)a.push(rect(wall,wall.cover?"#6c7880":dark));
  for(const gate of hospitalEscapeGates.filter(g=>g.floor===f))a.push(rect(gate,green));
  for(const v of p.ports.filter(q=>q.kind==="vent"&&q.x<q.end.x)){
    a.push(line(v.x-1,v.z,v.end.x,v.end.z,violet,.35,' stroke-dasharray=".45 .23"'));
  }
  for(const d of p.doors){
    const peer=(after?old:now).doors.find(q=>q.id===d.id);
    const color=!peer?red:shifted(d,peer)?amber:blue;
    const w=d.w>d.d?d.w:.48,depth=d.w>d.d?.48:d.d;
    a.push(`<g><title>${d.id} · ${num(d.x)}, ${num(d.z)}</title>`,box(d.x,d.z,w,depth,color),"</g>");
    if(!peer)a.push(cross(d.x,d.z));
  }
  // Place closure symbols on the corresponding new partition. The first
  // plate retains the exact old coordinates, even when a whole bay moved.
  if(after)for(const d of old.doors.filter(d=>!p.doors.some(t=>t.id===d.id))){
    const r=p.rooms.find(q=>q.code===d.roomCode);
    if(d.w>d.d)a.push(cross(r.x,r.z+r.dir*r.d/2));
    else a.push(cross(d.x,d.z));
  }
  for(const r of p.rooms){
    const z=r.style==="lobby"?-2:r.z;
    a.push(`<g><title>${r.code} · ${r.name}</title>`,box(r.x,z,3.55,1.83,"#fff"),
      label(r.x,z+.54,r.code.slice(-3),1.54),"</g>");
  }
  for(const v of now.passages){
    const l=p.rooms.find(r=>r.code===v.from),r=p.rooms.find(r=>r.code===v.to);
    const left=l.x+l.w/2+.085,right=r.x-r.w/2-.085,x=(left+right)/2;
    const top=Math.max(l.z-l.d/2,r.z-r.d/2),bottom=Math.min(l.z+l.d/2,r.z+r.d/2),z=(top+bottom)/2;
    a.push(rect({x,z,w:right-left,d:bottom-top},"#59d7b0",' opacity=".5"'),
      line(x,top-.48,x,bottom+.48,green,.18),
      `<g transform="translate(${num(x)} ${num(z)}) rotate(-90)">`,
      box(0,0,3.72,1.36,green),label(0,.42,(right-left).toFixed(2),1.15,"white"),"</g>");
  }
  if(f===ROOF)a.push(line(33,18.1,33,23.9,green,.2),box(33,21,4.12,1.6,green),label(33,21.43,"5.83",1.28,"white"));
  const y=depth+4.8;
  for(const [i,[color,text]] of [[blue,"ประตูเดิม"],[amber,"ย้ายตำแหน่ง"],[red,"ปิดถาวร ×"],[green,"ช่องผ่าน (ม.)"],[violet,"ท่อลม"]].entries()){
    const x=-half+4+i*(2*half-6)/5;
    a.push(box(x,y,2,.62,color),label(x+1.85,y+.56,text,1.55,dark,"start"));
  }
  a.push(line(-half+3,y+4,-half+13,y+4,dark,.32),label(-half+14,y+4.5,"10 m",1.38,dark,"start"),
    label(half-3,y+4.5,"N ↑    ·    L  ลิฟต์    R  ทางลาด    ·    เลขห้องใช้รหัสชั้นนำหน้า",1.38,dark,"end"),"</svg>");
  return a.join("\n");
}
for(const f of levels)for(const after of [false,true]){
  const name=hospitalPlans[f].rooms[0].code.slice(0,2)+"-"+(after?"after":"before")+".svg";
  await writeFile(resolve(out,name),plate(f,after)+"\n");
}
