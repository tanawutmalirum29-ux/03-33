import { mkdirSync, writeFileSync } from "node:fs";
import { plans, levels, flights, sites, storey } from "../src/dorm-plan.js";
const out=process.argv[2]||"docs/qa/dorm-v2-pr88";
mkdirSync(out,{recursive:true});
const scale=8, blockW=550,blockH=475;
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const rect=(x,y,w,h,attrs="")=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" ${attrs}/>`;
function floor(f){
  let svg="",oX=275,oY=242;
  const X=x=>oX+x*scale,Y=z=>oY+z*scale;
  const R=(r,attrs)=>rect(X(r.x-r.w/2),Y(r.z-r.d/2),r.w*scale,r.d*scale,attrs);
  const txt=(x,y,t,cls="label")=>`<text x="${X(x)}" y="${Y(y)}" class="${cls}">${esc(t)}</text>`;
  svg+=R({x:0,z:0,w:f===1?60:46,d:f===1?48:32},'fill="#1d3434" stroke="#859b91" stroke-width="1.2"');
  svg+=R({x:0,z:0,w:12,d:16},`fill="${f===1?"#3a5547":"#121c21"}" stroke="#7b9386" stroke-dasharray="3 2"`);
  for(const room of plans[f].rooms){
    svg+=R(room,`fill="${room.id===312?"#824443":"#346061"}" stroke="#a1b9ad" stroke-width=".8"`);
    if(room.bathroom)svg+=R(room.bathroom,'fill="#325d79" stroke="#94b5c7" stroke-width=".7"');
    svg+=txt(room.x,room.z+.3,room.id,"room");
  }
  for(const wall of plans[f].walls)svg+=R(wall,`fill="${wall.kind==="window"?"#8ce1f7":wall.kind==="bath-door"?"#e8ce8b":"#abc0b7"}"`);
  for(const prop of plans[f].props)svg+=R(prop,`fill="${prop.walkable?"#597d91":"#747c6e"}" opacity=".75"`);
  for(const door of plans[f].doors)svg+=R(door,'fill="#ffc56a"');
  for(const s of flights){
    svg+=R({x:s.x,z:s.z-3.5,w:s.w,d:7},'fill="#4c6269" stroke="#a9bac2"');
    svg+=txt(s.x,s.z-3.7,s.id,"room");
  }
  for(const q of Object.values(sites).filter(q=>q.floor===f))svg+=`<circle cx="${X(q.stand.x)}" cy="${Y(q.stand.z)}" r="2.1" fill="#ffdd6f" stroke="#192b2c"/>`;
  svg+=txt(0,0,f===1?"ลานกลาง 12 × 16 m":"ช่องเปิด 12 × 16 m","dim");
  svg+=txt(0,-26,f===1?"ขอบเขตลาน 60 × 48 m":"อาคารหลัก 46 × 32 m","dim");
  svg+=`<path d="M ${X(-25)} ${Y(26)} h ${scale*5}" stroke="#ffdd6f" stroke-width="2"/>`+txt(-22.5,27.6,"5 m","dim");
  svg+=txt(29,-26,"N ↑","dim");
  return svg;
}
let outSvg=`<svg xmlns="http://www.w3.org/2000/svg" width="${blockW*2}" height="${blockH*2+80}" viewBox="0 0 ${blockW*2} ${blockH*2+80}"><style>text{font-family:Arial,sans-serif;fill:#f5ead3;text-anchor:middle}.label{font-size:9px}.room{font-size:8px;font-weight:bold}.dim{font-size:10px;fill:#ffdd6f}.floor{font-size:20px;font-weight:bold}</style><rect width="100%" height="100%" fill="#122226"/><text x="550" y="26" font-size="20" font-weight="bold">03:33 · หอพัก V2 — แผนผังตามหน่วยเมตร</text><text x="550" y="48" font-size="12">8 px/m · ห้องพัก 5.5 × 4 m · ห้องน้ำ 2.4 × 1.95 m · ระยะชั้นต่อชั้น ${storey} m · จุดทอง = ตำแหน่งยืนทำงาน</text>`;
for(const f of levels){const x=(f-1)%2*blockW,y=Math.floor((f-1)/2)*blockH+60;outSvg+=`<g transform="translate(${x},${y})"><text x="275" y="19" class="floor">${f===4?"ดาดฟ้า":"ชั้น "+f}</text>${floor(f)}</g>`;}
outSvg+=`<text x="550" y="${blockH*2+67}" font-size="12">ผนังสีอ่อน · ช่องน้ำเงิน = ห้องน้ำ · ประตูทอง · เฟอร์นิเจอร์สีเทา · 24 ห้องพัก / 46 ห้องทั้งหมด</text></svg>`;
writeFileSync(out+"/plan-meters.svg",outSvg);
