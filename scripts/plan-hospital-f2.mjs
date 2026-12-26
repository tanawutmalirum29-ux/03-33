// node scripts/plan-hospital-f2.mjs /path/to/checkout output.svg [before|after]
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const [, ,root,path,edition]=process.argv;
const source=name=>import(pathToFileURL(resolve(root,"src",name+".js")));
const {hospitalPlans,F2,outlines,cores}=await source("hospital-plan");
const {caseChapter,chapters,questEscapePlans}=await source("hospital");
const p=hospitalPlans[F2],before=edition==="before";
const work=[...chapters.flatMap((_,c)=>caseChapter({questMode:true,extra:42},c)),...questEscapePlans.flatMap(q=>q.prep)].filter(q=>q.floor===F2);
for(const r of p.rooms.filter(r=>["ฆ่าเชื้อ","คลังผ้า"].includes(r.name)))work.push(r.station);
const n=x=>+x.toFixed(3),X=x=>n(1640+x*30),Z=z=>n(1450+z*30);
const ink="#19353e",cream="#fcfaf2",grey="#81939a",green="#087454",red="#bd3930",gold="#dc8622",purple="#754ca8",blue="#206a9c";
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="3280" height="2860" viewBox="0 0 3280 2860"><style>text{font-family:"Noto Sans Thai",Tahoma,sans-serif;font-weight:600}</style>';
const box=(x,y,w,h,color,extra="")=>svg+='<rect x="'+x+'" y="'+y+'" width="'+n(w)+'" height="'+n(h)+'" fill="'+color+'" '+extra+'/>';
const rect=({x,z,w,d},color,extra)=>box(X(x-w/2),Z(z-d/2),30*w,30*d,color,extra);
const label=(x,y,t,size=21,c=ink,anchor="middle")=>svg+='<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+c+'" text-anchor="'+anchor+'">'+t+'</text>';
const line=(ps,c,width,dash="")=>svg+='<polyline fill="none" points="'+ps.map(([x,z])=>X(x)+","+Z(z)).join(" ")+'" stroke="'+c+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>';
const dot=({x,z},rad,c)=>svg+='<circle cx="'+X(x)+'" cy="'+Z(z)+'" r="'+rad+'" fill="'+c+'" stroke="white" stroke-width="2"/>';
box(0,0,3280,2860,"#e6eae5");box(0,0,3280,168,ink);
label(104,63,"03:33     /     เวรสุดท้ายของสายฝน      •      PR 85     /     F2",31,"#a2dfcd","start");
label(104,128,before?"ก่อนปรับปรุง   ·   9d057c4":"หลังปรับปรุง   ·   หอผู้ป่วยและแผนกผ่าตัด",46,cream,"start");
label(3176,72,"60 ห้อง    /    "+p.doors.length+" ประตู    /    "+p.spots.filter(s=>s.kind==="hide").length+" จุดซ่อน    /    4 คู่ท่อ",34,cream,"end");
label(3176,122,"พิกัดศูนย์กลาง X, Z   •   ขนาดกว้าง × ลึก (ม.)   •   ตาราง 5 ม.   •   เหนือ ↑",26,"#a2dfcd","end");
svg+='<polygon fill="'+cream+'" points="'+outlines[F2].map(([x,z])=>X(x)+","+Z(z)).join(" ")+'" stroke="'+ink+'" stroke-width="8"/>';
for(let x=-50;x<=50;x+=5){line([[x,-40],[x,40]],"#c8d1cb",1);label(X(x),218,x);}
for(let z=-40;z<=40;z+=5){line([[-50,z],[50,z]],"#c8d1cb",1);label(80,Z(z)+7,z);}
for(const r of p.rooms)rect(r,/ผ่าตัด|พักฟื้น/.test(r.name)?"#c1dfda":/ICU|ไอซียู|แยก/.test(r.name)?"#f6dbb4":/จิตเวช/.test(r.name)?"#e6d9ea":/วอร์ด|รวม|VIP/.test(r.name)?"#d4e6ee":"#ebe5cb");
for(const a of p.walls)if(!a.edge)rect(a,ink);
for(const a of p.props){
  const core=["stairwell","lift"].includes(a.kind);
  rect(a,core?ink:a.kind==="station"?"#485c67":grey);
  if(a.kind==="stairwell")for(let i=-5;i<=5;i++)line([[a.x-2.3,a.z+i*.53],[a.x+2.3,a.z+i*.53]],cream,2);
}
for(const a of p.devices)rect(a,"#916860");
for(const a of p.doors)rect({...a,w:Math.max(a.w,.31),d:Math.max(a.d,.31)},gold);
for(const r of p.rooms){
  const y=Z(r.z),x=X(r.x),w=Math.min(r.w*30-24,185);
  box(x-w/2,y-30,w,60,cream,'rx="8" opacity=".94"');
  label(x,y-5,r.code.slice(-3)+"  "+r.name,19);
  label(x,y+20,[n(r.x),n(r.z)].join(", ")+"  ·  "+n(r.w)+"×"+n(r.d),15);
}
for(const q of p.ports){
  if(q.kind==="vent"){line([[q.x,q.z],[q.end.x,q.end.z]],purple,6,"7 3");dot(q,9,purple);}
  else if(q.kind==="lift")label(X(q.x),Z(25.5),q.name,19,cream);
  if(q.kind!=="vent")dot(q,10,blue);
}
for(const {x,z,id,dir} of cores){box(X(x)-57,Z(z+3.5*dir)-21,114,42,ink);label(X(x),Z(z+3.5*dir)+9,"บันได "+id,23,cream);}
for(const s of p.spots.filter(q=>q.kind==="hide"))dot(s,8,green);
for(const t of work)dot(t,10,red);
if(!before){
  const {routes}=await source("hospital-inpatients");
  for(const path of routes)line(path.points,path.color,6,"14 6");
}
for(const [x,z,t] of [[-21,-25,"201 – 210   /   ทิศเหนือ"],[21,28.5,"211 – 220   /   ทิศใต้"],[-17,0,"ทางเดินกลาง"],[31,21.6,"หอผู้ป่วยรวม"],[-18,-9.45,"ทางส่งเปล"],[27,-26,"ทางบริการ"]])label(X(x),Z(z)+7,t,21);
box(0,2700,3280,160,ink);
for(const [i,[t,c]] of [["ประตู",gold],["จุดซ่อน",green],["ปากท่อ",purple],["จุดเดินทาง",blue],["ภารกิจ",red],["เปล / ICU","#168fa3"],["อุปกรณ์สะอาด","#75942b"],["ส่งคืนของใช้แล้ว","#ab6554"]].entries()){
  box(95+i*389,2737,34,24,c);label(145+i*389,2760,t,26,cream,"start");
}
label(96,2820,"สีเทาแสดงขอบชนอุปกรณ์   •   โต๊ะสีเข้ม   •   ทางส่งของและเปลแสดงในผังหลังปรับ   •   หมายเลขสามหลักต่อจาก F2-   •   จุดภารกิจรวมทีม 8 คนและการเตรียมทางหนี",24,"#b6d5cf","start");
await writeFile(path,svg+"</svg>\n");
