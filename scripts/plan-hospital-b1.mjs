// Usage: node scripts/plan-hospital-b1.mjs BASELINE OUT
// Draw both plans from their own host coordinates on the same metre grid.
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {writeFile,mkdir} from "node:fs/promises";
import * as current from "../src/hospital-plan.js";
const before=await import(pathToFileURL(resolve(process.argv[2],"src/hospital-plan.js")));
const out=process.argv[3];await mkdir(out,{recursive:true});
const ink="#1a3539",paper="#f4f1e8",sea="#347b79",gold="#d89043",blue="#497696",red="#b34f3c";
const palette=[gold,gold,gold,red,"#8d6c59",gold,sea,sea,blue,"#607286","#607286","#607286","#607286",red,"#8d6c59","#8d6c59"];
const names=["ไฟฟ้า","เครื่องกำเนิดไฟ","คลังช่าง","รถกู้ชีพ","ป้อมยาม","ปั๊มน้ำ","ชันสูตร","เก็บศพ","ซักรีด","คลัง 1","คลัง 2","คลัง 3","คลัง 4","ติดเชื้อ","ชาย","หญิง"];
const fmt=v=>+v.toFixed(3);
function draw({hospitalPlans,B,outlines},after){
  const plan=hospitalPlans[B],S=15.5,X=x=>fmt(1024+S*x),Y=z=>fmt(878+S*z);
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1724" width="2048" height="1724"><style>text{font-family:"Noto Sans Thai",Tahoma,sans-serif}</style>';
  const text=(x,y,caption,size=18,fill=ink,weight=700,anchor="middle")=>{
    svg+='<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" text-anchor="'+anchor+'" font-weight="'+weight+'">'+caption+'</text>';
  };
  const rect=(x,y,w,h,fill,style="")=>{svg+='<rect x="'+x+'" y="'+y+'" width="'+fmt(w)+'" height="'+fmt(h)+'" fill="'+fill+'" '+style+'/>';};
  const area=(x,z,w,d,fill,style="")=>rect(X(x-w/2),Y(z-d/2),S*w,S*d,fill,style);
  const line=(x,z,u,v,color,width,extra="")=>{
    svg+='<path d="M'+X(x)+' '+Y(z)+' L'+X(u)+' '+Y(v)+'" stroke="'+color+'" stroke-width="'+width+'" '+extra+'/>';
  };
  const dot=(x,z,r,col)=>{svg+='<circle cx="'+X(x)+'" cy="'+Y(z)+'" r="'+r+'" stroke="white" stroke-width="1.4" fill="'+col+'"/>';};
  rect(0,0,2048,1724,paper);
  rect(0,0,2048,145,ink);
  text(76,54,"03:33    /    โรงพยาบาลร้าง      •      DRAFT  #85",23,"#92c6b7",700,"start");
  text(76,112,"B1    "+(after?"หลังปรับห้องและทางสัญจร":"ก่อนปรับปรุง   ·   867c1d0"),45,"#fff8e8",700,"start");
  text(1968,70,"100 × 80 ม.   ·   16 ห้อง   ·   112 ช่องจอด",29,paper,700,"end");
  text(1968,110,"รถ 78 คัน     /     บันได 4     /     ลิฟต์ 4     /     ทางลาด 2",21,"#c5dad6",400,"end");
  svg+='<polygon points="'+outlines[B].map(([x,z])=>X(x)+','+Y(z)).join(" ")+'" fill="#e6e5dc" stroke="'+ink+'" stroke-width="5"/>';
  for(let x=-45;x<50;x+=5)line(x,-39.8,x,39.8,"#d7d8ce",1);
  for(let z=-35;z<40;z+=5)line(-49.8,z,49.8,z,"#d7d8ce",1);
  for(const r of plan.rooms){
    const col=palette[r.id],north=r.dir<0;
    area(r.x,r.z,r.w,r.d,after?col:"#ffeec9",'opacity="'+(after?.17:.42)+'"');
    const y=north?202:1551;
    text(X(r.x),y,r.code,19,ink);
    text(X(r.x),y+27,after&&r.id===3?"เตรียมกู้ชีพ":names[r.id],18,ink,500);
    const z=r.z+r.dir*r.d/2;
    line(r.x,z,r.x,north?-41.6:41.6,col,1.9);
    line(r.x-r.w*.4,north?-41.6:41.6,r.x+r.w*.4,north?-41.6:41.6,col,4);
  }
  if(after){
    const path=(x,z,u,v)=>{line(x,z,u,v,"#a4cbbe",22);line(x,z,u,v,sea,2,'stroke-dasharray="8 6"');};
    path(0,-25.55,0,28.22);
    for(const s of [-1,1]){
      path(0,-25.55,s*38,-25.55);path(0,28.22,s*38,28.22);
      path(s*10,28.22,s*10,22.84);path(s*10,22.84,s*17,22.84);
      path(s*40,-19.5,s*40,19.5);
    }
    line(10,-26.9,23,-26.9,sea,4);
    line(5,20.58,5,28.29,red,4);line(5,28.29,27,28.29,red,4);line(27,28.29,27,29.5,red,4);
  }
  for(const q of plan.bays){
    area(q.x,q.z,2.65,5.2,"#f5f3e9",'stroke="#b7b9aa" stroke-width="1.5"');
    if(after)text(X(q.x),Y(q.z-Math.sign(q.z)*3.04)+4,q.code,12,q.ambulance?red:ink,500);
  }
  for(const b of plan.walls)if(!b.edge)area(b.x,b.z,b.w,b.d,b.guard?blue:ink);
  for(const d of plan.doors)area(d.x,d.z,d.w,.205,gold);
  for(const p of plan.props){
    const {x,z,w,d,kind}=p;
    if(kind==="ramp"){
      area(x,z,w,d,"#c5d1ca",'stroke="'+ink+'" stroke-width="2"');
      for(let j=-12;j<=12;j+=2)line(x-3.4,j,x+3.4,j,"#9db2ae",1.8);
      area(x,0,6.76,3.32,ink);text(X(x),Y(0)+6,"ทางลาด",19,paper);
    }else if(kind==="stairwell"){
      area(x,z,w,d,ink);
      for(let i=-3;i<=3;i++)line(x-2.6,z+i,x+2.6,z+i,"#527173",1.8);
      text(X(x),Y(z)+11,plan.ports.find(q=>q.core?.x===x&&q.dir===p.dir).core.id,34,paper);
    }else if(kind==="lift"){
      area(x,z,w,d,blue);text(X(x),Y(z)+6,"L"+(plan.ports.find(q=>q.kind==="lift"&&q.x===x).id+1),19,paper);
    }else if(kind==="car"||kind==="ambulance"){
      area(x,z,w,d,kind==="ambulance"?red:"#708183",'rx="6"');
      area(x,z-p.dir*1.11,1.88,.64,"#364e50",'rx="2"');
      if(kind==="ambulance"){
        area(x,z+.64,.36,1.36,paper);area(x,z+.64,1.36,.36,paper);
      }
    }else area(x,z,w,d,kind==="station"?red:kind==="pillar"?ink:"#526567",'rx="0.7"');
  }
  for(const r of plan.rooms)dot(r.station.x,r.station.z,4.75,red);
  for(const q of plan.spots.filter(q=>q.shelter))dot(q.shelter.x,q.shelter.z,5.7,"#078779");
  for(const q of plan.ports)dot(q.x,q.z,5.2,blue);
  for(const s of [-1,1]){
    if(after)for(const k of [-1,1]){
      const zone=s>0?(k<0?"A":"B"):(k<0?"C":"D");
      text(X(k*18),Y(s*11.8)+10,zone+"  /  01–28",23,ink);
    }
    text(X(s*48),Y(.4),"B1",23,ink);
  }
  line(-2.5,39.9,2.5,39.9,red,6);text(X(0),Y(38.94),"EXIT",17,red);
  text(128,324,"↑ N",31);
  line(-60,37,-50,37,ink,4);for(const x of [-60,-55,-50])line(x,36.5,x,37.5,ink,3);
  text(X(-55),Y(35.72),"10 ม.",18);
  rect(78,1619,1892,2,"#c2cac1");
  for(const [i,[label,col]] of [["พื้นที่ชน", "#526567"],["สถานีงาน",red],["จุดซ่อน","#078779"],["ช่องประตู",gold],["เปลี่ยนชั้น",blue],["แนวคนเดิน","#a4cbbe"]].entries()){
    if(!after&&i===5)continue;
    rect(86+i*312,1661,24,24,col,'rx="4"');text(126+i*312,1681,label,22,ink,500,"start");
  }
  return svg+"</svg>";
}
for(const [name,source] of [["before",before],["after",current]])
  await writeFile(resolve(out,name+".svg"),draw(source,name==="after"));
