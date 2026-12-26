// Usage: node scripts/plan-hospital-f1.mjs BASELINE OUT
// Draw both plans from their own host coordinates on the same metre grid.
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {writeFile,mkdir} from "node:fs/promises";
import {outpatientPaths as paths} from "../src/hospital-outpatients.js";
import * as current from "../src/hospital-plan.js";
const before=await import(pathToFileURL(resolve(process.argv[2],"src/hospital-plan.js")));
const out=process.argv[3];await mkdir(out,{recursive:true});
const ink="#1a3539",paper="#f4f1e8",sea="#347b79",gold="#d89043",blue="#497696",red="#b34f3c";
const fmt=v=>+v.toFixed(3);
function draw({hospitalPlans,F1,outlines,grounds},after){
  const plan=hospitalPlans[F1],S=15,X=x=>fmt(1130+S*x),Y=z=>fmt(1090+S*z);
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2260 2180" width="2260" height="2180"><style>text{font-family:"Noto Sans Thai",Tahoma,sans-serif}</style>';
  const text=(x,y,caption,size=18,fill=ink,weight=700,anchor="middle")=>{
    svg+='<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" text-anchor="'+anchor+'" font-weight="'+weight+'">'+caption+'</text>';
  };
  const rect=(x,y,w,h,fill,style="")=>{svg+='<rect x="'+x+'" y="'+y+'" width="'+fmt(w)+'" height="'+fmt(h)+'" fill="'+fill+'" '+style+'/>';};
  const area=(x,z,w,d,fill,style="")=>rect(X(x-w/2),Y(z-d/2),S*w,S*d,fill,style);
  const line=(x,z,u,v,color,width,extra="")=>{
    svg+='<path d="M'+X(x)+' '+Y(z)+' L'+X(u)+' '+Y(v)+'" stroke="'+color+'" stroke-width="'+width+'" '+extra+'/>';
  };
  const dot=(x,z,r,col)=>{svg+='<circle cx="'+X(x)+'" cy="'+Y(z)+'" r="'+r+'" stroke="white" stroke-width="1.4" fill="'+col+'"/>';};
  rect(0,0,2260,2180,paper);
  rect(0,0,2260,147,ink);
  text(80,53,"03:33   /   โรงพยาบาลร้าง      •      DRAFT  #85",23,"#8fd4c8",700,"start");
  text(80,112,"F1    "+(after?"แผนกผู้ป่วยนอกและลานรับส่ง":"ก่อนปรับปรุง   ·   d64c32d"),44,"#fff8e8",700,"start");
  text(2180,65,"พื้นที่ 140 × 120 ม.     อาคาร 100 × 80 ม.",29,paper,700,"end");
  text(2180,109,"49 ห้อง     /     78 ประตู     /     50 จุดซ่อน     /     49 สวิตช์",23,"#c5dad6",400,"end");
  const zone=(points,bg,border)=>{svg+='<polygon points="'+points.map(([x,z])=>X(x)+','+Y(z)).join(" ")+'" fill="'+bg+'" stroke="'+ink+'" stroke-width="'+border+'"/>';};
  zone(grounds,"#e7e7dc",4);
  if(after){
    for(const s of [-1,1]){
      area(0,47*s,124,7,"#c8ccc6");area(60*s,-32,6,36,"#c8ccc6");area(60*s,32,6,36,"#c8ccc6");
      area(s*61.25,0,3.5,28,"#c8ccc6");
      line(s*61.52,-46,s*61.52,46,paper,3,'stroke-dasharray="32 24"');
      for(let i=0;i<8;i++)area(s*2.34,43.41+i*.935,3.76,.38,paper);
    }
  }
  zone(outlines[F1],"#fffdf4",2);
  for(let x=-65;x<70;x+=5)line(x,-59.8,x,59.8,"#253e3d",.8,'opacity=".11"');
  for(let z=-55;z<60;z+=5)line(-69.8,z,69.8,z,"#253e3d",.8,'opacity=".11"');
  const ward=n=>[5,17,18,42,43,44].includes(n)?red:[1,10,11].includes(n)?blue:
    [3,8,12,16,23].includes(n)?"#87639c":[4,15].includes(n)?sea:[6,9,19,20,26,27].includes(n)?gold:
    n>=30&&n<=41?"#439684":"#768489";
  for(const r of plan.rooms)area(r.x,r.z,r.w,r.d,ward(r.id+1),'opacity=".20"');
  for(const q of plan.walls)if(!q.edge&&q.cos==null)area(q.x,q.z,q.w,q.d,ink);
  for(const d of plan.doors)area(d.x,d.z,Math.max(.22,d.w),Math.max(.22,d.d),gold);
  for(const q of plan.props){
    const {kind,x,z,w,d}=q;
    if(kind==="tree"){dot(x,z,14,"#80a28a");dot(x,z,6,"#466d57");continue;}
    const col=kind==="station"?ink:kind==="ramp"?"#b4c2c5":kind==="ambulance"?"#fffdf5":
      ["stairwell","lift"].includes(kind)?"#405965":kind==="bench"?"#689a99":"#81908c";
    area(x,z,w,d,col,'stroke="'+(kind==="ambulance"?red:ink)+'" stroke-width="'+(kind==="ambulance"?3:.85)+'"');
    if(kind==="stairwell"||kind==="ramp"){
      const steps=kind==="ramp"?32:11;
      for(let j=0;j<steps;j++)line(x-w*.45,z-d/2+(j+.5)*d/steps,x+w*.45,z-d/2+(j+.5)*d/steps,paper,2);
      if(kind==="ramp")text(X(x),Y(z)+6,"↕  B1",21);
    }
    if(kind==="lift")text(X(x),Y(z)+6,"L"+(plan.props.filter(p=>p.kind==="lift"&&p.x<x).length+1),17,paper);
    if(kind==="ambulance"){area(x,z,1.56,.48,red);area(x,z,.48,1.56,red);}
  }
  for(const d of plan.devices.filter(q=>q.kind!=="glass"))area(d.x,d.z,d.w,d.d,"#9d614a");
  for(const q of plan.ports)dot(q.x,q.z,q.kind==="vent"?6:7,q.kind==="vent"?"#774b92":"#2c6489");
  if(after){
    const trace=(list,col)=>{
      for(const [i,[x,z]] of list.entries())if(i+1<list.length)line(x,z,...list[i+1],col,4.2);
    };
    trace(paths.registration,gold);trace(paths.triage,gold);
    trace(paths.ambulance,red);trace(paths.emergency,red);trace(paths.west,red);
    trace(paths.imaging,blue);trace(paths.ct,blue);
    trace(paths.laboratory,"#87639c");trace(paths.pharmacy,sea);
    trace(paths.left,sea);trace(paths.right,sea);
    text(X(-55),Y(-22.8),"จุดรับเปล",20,red);
  }
  for(const r of plan.rooms){
    const code=r.code.slice(-3);
    const caption=r.id===8?"009   โถงกลาง":code;
    const y=r.id===8?-2.6:0;
    const width=r.id===8?10:3.06;
    area(r.x,r.z+y,width,1.65,"#fffcf0",'rx="5"');
    text(X(r.x),Y(r.z+y)+6,caption,18);
    if(r.w>=10&&r.d>=8&&r.id!==8){
      const width=Math.min(r.w-3,8);
      area(r.x,r.z-1.458*r.dir,width,1.24,"#fffcf0",'rx="4"');
      text(X(r.x),Y(r.z-1.458*r.dir)+5,r.name,15,ink,600);
    }
  }
  for(const [x,z,title] of [[-62.9,-7,"หนีฉุกเฉิน"],[0,54,"หนีประตูหน้า"],[11,53,"ป้อมยาม"],[0,-42,"ทางเข้าหลัง"]])
    text(X(x),Y(z),title,20,title.startsWith("หนี")?red:ink);
  for(const {x,z,dir,id} of current.cores){
    area(x,z+dir*3.5,4.78,1.79,"#405965");
    text(X(x),Y(z+dir*3.5)+6,"บันได "+id,16,paper);
  }
  text(135,272,"N ↑",29,ink,700,"start");
  line(-65,55,-55,55,ink,6);
  for(const x of [-65,-60,-55])line(x,54.5,x,55.5,ink,4);
  text(X(-60),Y(57.4),"10 ม.",20);
  rect(0,2033,2260,147,ink);
  for(const [i,[label,col]] of [["ฉุกเฉิน",red],["ลงทะเบียน / คัดกรอง",gold],["รังสี",blue],["แล็บ","#87639c"],["ตรวจ / รับยา",sea],["ช่องลม","#ae82cc"],["จุดเดินทาง","#64a8c3"]].entries()){
    const x=[80,345,800,1030,1270,1640,1915][i];
    rect(x,2070,30,20,col);text(x+46,2089,label,24,paper,600,"start");
  }
  text(80,2140,"เลขสามหลักเป็นรหัสห้อง F1   •   ผนัง ประตู และขอบเขตอุปกรณ์อ้างอิงพิกัดโฮสต์   •   ตาราง 5 เมตร",21,"#b8d7ce",400,"start");
  text(2180,2140,"รถคันใกล้สุดถึงศูนย์กลางฉุกเฉิน   "+(after?"23.26":"62.70")+" ม.   (แนวตรง)",21,paper,500,"end");
  return svg+"</svg>\n";
}
for(const [name,source] of [["before",before],["after",current]])
  await writeFile(resolve(out,name+".svg"),draw(source,source===current));
