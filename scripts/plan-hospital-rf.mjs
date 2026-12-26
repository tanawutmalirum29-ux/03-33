// node scripts/plan-hospital-rf.mjs ../rf-base docs/qa/rf-evidence/before.svg
// node scripts/plan-hospital-rf.mjs . docs/qa/rf-evidence/after.svg
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const [, ,root,out]=process.argv;
const source=file=>import(pathToFileURL(resolve(root,"src",file+".js")));
const {hospitalPlans,ROOF,outlines,cores,pad}=await source("hospital-plan");
const p=hospitalPlans[ROOF],masts=p.props.filter(q=>q.kind==="mast"),before=!masts.length;
const lanes=before?[]:(await source("hospital-roof")).roofLanes;
const n=t=>+t.toFixed(3),X=x=>n(1060+x*20),Y=z=>n(946+z*20);
const ink="#132d3a",warm="#f8f7ef",mint="#79e5bc",gold="#ffbe4b",blue="#76ccef";
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="2120" height="1960" viewBox="0 0 2120 1960"><style>text{font-family:"Noto Sans Thai",Tahoma,sans-serif;font-weight:600}</style>';
function label(x,y,t,size,color=ink,anchor="middle"){
  svg+='<text x="'+n(x)+'" y="'+n(y)+'" font-size="'+size+'" fill="'+color+'" text-anchor="'+anchor+'">'+t+'</text>';
}
const pts=arr=>arr.map(([x,z])=>X(x)+","+Y(z)).join(" ");
function box(q,color,attrs=""){
  svg+='<rect x="'+X(q.x-q.w/2)+'" y="'+Y(q.z-q.d/2)+'" width="'+n(q.w*20)+'" height="'+n(q.d*20)+'" fill="'+color+'" '+attrs+'/>';
}
function path(arr,color,w,extra=""){
  svg+='<polyline points="'+pts(arr)+'" stroke="'+color+'" fill="none" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" '+extra+'/>';
}
function circle(x,z,r,fill,stroke="none",width=2){
  svg+='<circle cx="'+X(x)+'" cy="'+Y(z)+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
}
svg+='<rect width="2120" height="1960" fill="'+ink+'"/>';
label(100,64,"03:33   /   เวรสุดท้ายของสายฝน       •       PR 85     /     RF",29,mint,"start");
label(100,130,before?"ก่อนปรับดาดฟ้า  ·  334c59a":"ดาดฟ้าโรงพยาบาล  ·  ผังตรวจรับ",49,warm,"start");
label(2010,74,"9 ห้อง     15 ประตู     4 บันได     4 ลิฟต์",29,warm,"end");
label(2010,128,"ตาราง 5 เมตร    /    +X ขวา    +Z ลง",25,blue,"end");
svg+='<polygon points="'+pts(outlines[ROOF])+'" fill="#254454" stroke="#b1c7cc" stroke-width="7"/>';
for(let i=-45;i<=45;i+=5){
  path([[i,-36],[i,34]],warm,1,'opacity=".12"');
  label(X(i),183,i,16,"#a8c1c9");
}
for(let i=-35;i<=35;i+=5){
  path([[-47,i],[47,i]],warm,1,'opacity=".12"');
  label(63,Y(i)+6,i,16,"#a8c1c9");
}
circle(pad.x,pad.z,13.7*20,"#214549",gold,6);
label(X(pad.x),Y(pad.z)+42,"H",178,warm);
label(X(pad.x),Y(pad.z)+115,"−19, −9    /    R 13.7",24,mint);
for(const r of p.rooms)box(r,"#eff0e6");
for(const w of p.walls.filter(q=>!q.edge))box(w,w.cover?"#849da6":"#c7ddda");
for(const q of p.props){
  box(q,({mast:"#ff714f",tank:"#539bbe",station:"#d18a42",shelf:"#498573",stairwell:"#112c39",lift:"#112c39"})[q.kind]??"#98afb2");
  if(q.kind==="tank")circle(q.x,q.z,35,"none","#d0f1f5",3);
}
for(const [,zone,route] of lanes)path(route,[gold,mint,blue][zone],4);
for(const d of p.doors)box({...d,d:.31},"#35b38b");
for(const r of p.rooms){
  label(X(r.x),Y(r.z)-4,r.code,22);
  label(X(r.x),Y(r.z)+18,r.display??r.name,r.w<9?14:17);
  circle(r.station.x,r.station.z,6,"#c94b27","#fff");
  for(const q of r.hides)circle(q.x,q.z,7,"#0b7761","#fff");
}
for(const c of cores)label(X(c.x),Y(c.z+3.5*c.dir)+12,c.id,37,warm);
for(const q of p.ports.filter(q=>q.kind==="lift"))label(X(q.x),Y(25.3)+7,"L"+(q.id+1),21,warm);
for(const q of before?[{x:-36,z:-12},{x:36,z:-12}]:masts){
  const {x,z}=q;
  circle(x,z,21,"none","#ff775c",4);
  for(const k of [-1,1])path([[x-.67,z-k*.67],[x+.67,z+k*.67]],"#ff775c",5);
  const v=before?-17.9:-15.3;
  path([[x,z-1.19],[x,v+.38]],"#ff9c83",2);
  label(X(x),Y(v),x+", "+z,20,"#ffb09b");
}
for(const [i,[c,t]] of [[gold,"ทางไปลาน ฮ."],[mint,"วิทยุและคลัง"],[blue,"ทางช่าง"]].entries()){
  if(before)break;
  svg+='<rect x="'+(110+i*345)+'" y="1817" width="65" height="8" fill="'+c+'"/>';
  label(192+i*345,1830,t,25,c,"start");
}
if(before)label(108,1830,"เสาวงสีแดงเป็นโมเดลเดิมที่เดินทะลุได้",27,"#ffb09b","start");
label(2010,1830,"วงแดง   เสาอากาศ       •       จุดส้ม   จุดยืนทำงาน       •       จุดเขียว   ตู้ซ่อน",25,warm,"end");
label(108,1903,before?"เสาใน RF-002 อยู่เยื้องจากแกนกลาง 1 เมตร":"เสาใหม่อยู่คนละด้านของ RF-002 ฐาน 1.8 × 1.8 เมตร สายส่งลอดเข้าผนังเหนือทางเดิน",24,"#b7d3d7","start");
label(2010,1903,"พื้นที่อาคาร 6,723 ตร.ม.    /    ห้อง 840 ตร.ม.",23,"#b7d3d7","end");
await writeFile(out,svg+"</svg>\n");
