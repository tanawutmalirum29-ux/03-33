import { liftStaticBarriers,liftCollisionBarriers,liftDoorBlocksSegment } from "./hospital-lifts.js";
import {roofMasts,roofEquipment} from "./hospital-roof.js";
import {inpatientEquipment,newService,serviceOffset} from "./hospital-inpatients.js";
import {outpatientLayout} from "./hospital-outpatients.js";
import {basementEquipment,parkingZone} from "./hospital-basement.js";
// One metre per unit. The renderer, navigation, journal and host use the
// same coordinates. A room's station, entry and warp point are free space.
export const B=10,F1=11,F2=12,ROOF=13;
export const levels=[B,F1,F2,ROOF];
export const isHospitalFloor=floor=>levels.includes(floor);
export const levelName=floor=>["B1 ลานจอดรถ","ชั้น 1","ชั้น 2","ดาดฟ้า"][floor-B];
export const levelCode=floor=>["B1","1F","2F","RF"][floor-B];
export const elevation=floor=>[-4,0,4.8,9,12.5][floor-B];
export const ceiling=floor=>elevation(floor+1)-elevation(floor);
export const pad={x:-19,z:-9,floor:ROOF};
// Real gate apertures share dimensions with the rendered exterior gates.
// The authored escape interact point remains inside the playable rim.
export const hospitalEscapeGates=[
  {route:0,floor:F1,x:0,z:59.7,w:7.5,d:.26,rimSegment:2},
  {route:1,floor:F1,x:-69.7,z:-10,w:.26,d:7.5,rimSegment:3},
  {route:2,floor:B,x:0,z:40,w:5,d:.26,rimSegment:8},
];
export const grounds=[[-70,-60],[70,-60],[70,60],[-70,60]];
export const outlines={
  [B]:[[-47,-40],[47,-40],[50,-37],[50,-20],[60,-20],[60,15],[50,15],[50,37],[47,40],[-47,40],[-50,37],[-50,15],[-60,15],[-60,-20],[-50,-20],[-50,-37]],
  [F1]:[[-50,-40],[50,-40],[50,34],[44,40],[-44,40],[-50,34]],
  [F2]:[[-45,-40],[45,-40],[45,-31],[50,-26],[50,26],[45,31],[45,40],[3,40],[3,30],[-3,30],[-3,40],[-45,40],[-45,31],[-50,26],[-50,-26],[-45,-31]],
  [ROOF]:[[-35,-37],[35,-37],[48,-28],[48,27],[40,34],[8,34],[8,39],[-8,39],[-8,34],[-40,34],[-48,27],[-48,-28]],
};
export const cores=[[-41,21,1,"A"],[41,21,1,"B"],[-41,-21,-1,"C"],[41,-21,-1,"D"]]
  .map(([x,z,dir,id])=>({x,z,dir,id}));
// A physical U-shaped stair: lower left flight, upper right flight, shared half landing.
export const STAIR_RUN=4, STAIR_TURN=4.24, STAIR_DEPTH=7;
export const hospitalStairAt=p=>p&&isHospitalFloor(p.floor)&&cores.find(c=>Math.abs(p.x-c.x)<2.8&&stairDepth(c,p)>0&&stairDepth(c,p)<STAIR_DEPTH);
const stairDepth=(c,p)=>(p.z-c.z)*c.dir;
const stairSide=(c,p)=>p.x<c.x?-1:1;
export function hospitalStairHeight(p){
  const c=hospitalStairAt(p);if(!c)return elevation(p.floor);
  const up=stairSide(c,p)<0,other=p.floor+(up?1:-1);
  if(!isHospitalFloor(other))return elevation(p.floor);
  return elevation(p.floor)+(elevation(other)-elevation(p.floor))*Math.min(1,stairDepth(c,p)/STAIR_RUN)/2;
}
export function hospitalStairStep(p,x,z){
  const c=hospitalStairAt(p);
  let floor=p.floor;
  if(c&&stairDepth(c,p)>=STAIR_TURN&&stairDepth(c,{z})>=STAIR_TURN&&stairSide(c,p)!==stairSide(c,{x})){
    const next=floor+(stairSide(c,p)<0?1:-1);
    if(isHospitalFloor(next))floor=next;
  }
  return {...p,x,z,floor};
}
export function hospitalStairClear(x,z,floor){
  const c=hospitalStairAt({x,z,floor});if(!c)return null;
  const d=stairDepth(c,{z}),lane=x-c.x;
  if(Math.abs(lane)>2.48||d>STAIR_DEPTH-.32)return false;
  if(d<STAIR_TURN&&Math.abs(lane)<.32)return false;
  return isHospitalFloor(floor+(lane<0?1:-1));
}
export function hospitalStairWaypoint(p,goal){
  const c=hospitalStairAt(p);if(!c)return null;
  if(goal.floor===p.floor&&hospitalStairAt(goal)===c&&stairSide(c,p)===stairSide(c,goal))return null;
  const side=stairSide(c,p),go=(side<0?1:-1)===Math.sign(goal.floor-p.floor);
  const point=(lane,d)=>({x:c.x+lane,z:c.z+c.dir*d,floor:p.floor});
  if(!go)return stairDepth(c,p)>STAIR_TURN&&Math.abs(p.x-(c.x+side*1.35))>.2?point(side*1.35,5.5):point(side*1.35,-.95);
  const d=stairDepth(c,p);
  if(d<5.3)return point(side*1.35,5.5);
  return point(-side*1.35,5.5);
}
export const shafts=[-17,-13,13,17].map((x,i)=>({x,z:24,id:i,name:["โดยสาร A","โดยสาร B","ขนเตียง","ขนของ"][i]}));
export const lift={x:shafts[0].x,z:22.6};
export const elevators=shafts.map(q=>({...q,z:q.z-1.4,kind:"lift",dir:-1}));
export const hospitalFeeds=[
  [B,"ทางรถกู้ชีพ",1,20,0,5],[B,"ห้องไฟ",-7,-21,-20,-21],
  [F1,"โถงกลาง",6,5,-5,-2],[F1,"ฉุกเฉิน",-47,-10,-31,-10],
  [F2,"หอผู้ป่วย",-43,-29,-25,-29],[F2,"ลิฟต์ขนของ",22,21,8,21],
  [ROOF,"ลาน ฮ.",-5,4,-21,-10],[ROOF,"เสาสัญญาณ",26.86,-7.93,29,-12],
].map(([floor,name,x,z,tx,tz])=>({floor,name,x,z,y:2.8,yaw:Math.atan2(x-tx,z-tz),pitch:-.22}));
export function insideHospital({x,z,floor}){
  const points=floor===F1?grounds:outlines[floor];
  if(!points)return false;
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [a,b]=points[i],[c,d]=points[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}
const sides=[-1,1];
function plan(floor){
  const walls=[],props=[],rooms=[],ports=[],spots=[],bays=[],pools=[],doors=[],devices=[];
  const wall=(x,z,w,d,more={})=>walls.push({x,z,w,d,...more});
  const prop=(kind,x,z,w,d,dir=1)=>{const p={kind,x,z,w,d,dir};props.push(p);return p;};
  const point=(x,z)=>({x,z,floor});
  const spot=(kind,x,z,extra={})=>{const p={...point(x,z),id:floor*1000+spots.length,kind,...extra};spots.push(p);return p;};
  const rim=(outline,fence=false)=>{
    for(const [i,[x,z]] of outline.entries()){
      const [a,b]=outline[(i+1)%outline.length],dx=a-x,dz=b-z,len=Math.hypot(dx,dz);
      const gate=hospitalEscapeGates.find(g=>g.floor===floor&&g.rimSegment===i&&(floor!==F1||fence));
      if(gate){
        // Replace just the gate aperture in the static rim. The dynamic
        // barrier below remains until the full 50-second opening succeeds.
        const ux=dx/len,uz=dz/len,centre=(gate.x-x)*ux+(gate.z-z)*uz;
        const half=Math.max(gate.w,gate.d)/2;
        for(const [start,end] of [[0,centre-half],[centre+half,len]]){
          if(end<=start)continue;
          const mid=(start+end)/2;
          wall(x+ux*mid,z+uz*mid,end-start,.3,{edge:true,fence,angle:-Math.atan2(dz,dx),cos:ux,sin:uz});
        }
      }else if(floor===F1&&!fence&&(i===0||i===3||i===5)){
        // Full openings onto the emergency apron, forecourt and service road.
        if(i===5){
          wall(-50,-26,.3,28,{edge:true});wall(-50,13,.3,42,{edge:true});
        }else{
          for(const s of sides){
            // Windowed elevations retain a sill and lintel. Side sections of
            // the ground floor remain solid even when a pane is broken.
            wall(s*4,z,2,.3,{edge:true});
            wall(s*7,z,4,.3,{edge:true,window:true});
            wall(s*(Math.abs(x)+9)/2,z,Math.abs(x)-9,.3,{edge:true});
            const glass=spot("glass",s*7,z-Math.sign(z)*.7);
            devices.push({...point(s*7,z),kind:"glass",id:glass.id});
          }
        }
      }else wall((a+x)/2,(b+z)/2,len,.3,{edge:true,fence,angle:-Math.atan2(dz,dx),cos:dx/len,sin:dz/len});
    }
  };
  rim(outlines[floor]);if(floor===F1)rim(grounds,true);
  for(const core of cores){
    const {x,z,dir,id}=core;
    prop("stairwell",x,z+dir*3.5,5.6,7,dir);
    for(const step of sides){
      const to=floor+step;if(!levels.includes(to))continue;
      ports.push({kind:"stairs",x:x-1.35*step,z:z-dir*.82,to,dir,core,
        end:point(x+1.35*step,z-dir*.95),name:id+" · "+levelName(to)});
      ports.at(-1).end.floor=to;
    }
  }
  for(const q of elevators){ports.push(q);prop("lift",q.x,25.3,3.6,2.6,-1);}
  // Door widths vary by department. A second entrance leads to the rear
  // service passage. Internal openings make loops between adjacent wards.
  function room(name,x,z,w,d,dir,id,style="store",rear=false,side=0){
    const front=z-dir*d/2,back=z+dir*d/2;
    const rearX=!rear?x:floor===F2?x+serviceOffset({name,w}):floor===ROOF?x+2.16:x;
    const width=name==="ฉุกเฉิน"?2.4:style==="bed"?1.55:1.52;
    const entry=point(x,front-dir*.74);
    const r={name,x,z,w,d,dir,floor,style,front,entry,links:[entry],hides:[],
      station:point(x,z+dir*(d/2-2.08)),warp:point(x,front+dir*1.3),spawn:point(x,z)};
    if(id==null)rooms.push(r);else rooms[id]=r;
    for(const s of sides){
      const sx=x+s*w/2;
      if(side===s){
        for(const k of sides)wall(sx,z+k*(d+1.8)/4,.17,(d-1.8)/2);
        r.links.push(point(sx,z));
      }else wall(sx,z,.17,d);
      if(floor===B&&style==="security"){
        // Retain solid jambs and a load-bearing sill at the guard windows.
        wall(x+s*(width/2+.31),front,.62,.17);
        wall(x+s*(w+width+1.24)/4,front,(w-width)/2-.62,.17,{window:true,guard:true});
      }else wall(x+s*(w+width)/4,front,(w-width)/2,.17);
      if(rear&&floor!==F2&&floor!==ROOF)wall(x+s*(w+1.75)/4,back,(w-1.75)/2,.17);
      else if(rear){
        const jamb=rearX+s*.875;
        wall((sx+jamb)/2,back,Math.abs(sx-jamb),.17);
      }
    }
    if(rear)r.links.push(point(rearX,back+dir*.74));else wall(x,back,w,.17);
    if(floor===B)basementEquipment(r,prop,spot);
    else if(floor===ROOF)roofEquipment(r,id??rooms.length-1,prop,spot);
    else if(floor===F2)inpatientEquipment(r,prop,spot);
    else{
      const table=prop("station",x,back-dir*.78,2,.8,dir);Object.assign(table,{style,roomName:name});
      const equipment=style==="bed"||style==="surgery"?"bed":style==="scan"?"scanner":style==="power"?"unit":style==="wait"?"bench":"shelf";
      const count=w>=11?2:1;
      for(let j=0;j<count;j++)for(const s of sides){
        // A shared passage must stay clear one body-width on both approaches.
        // The door-side furniture had blocked the opening despite a clear
        // centre point. Keep one real usable prop on the other wall instead.
        if(side===s)continue;
        const u=x+s*(w/2-1.04-j*2.2);
        const type=s===1&&j===0&&equipment!=="bed"&&w<8&&side!==-1?"cart":equipment;
        Object.assign(prop(type,u,z,1.25,type==="cart"||type==="bench"?.9:2.35,dir),{style,roomName:name});
        if(!j&&s===(side===-1?1:-1)&&equipment!=="unit"){
          const hide=spot("hide",u,z-dir*1.73,{name:equipment==="bed"?"ใต้เตียง":equipment==="bench"?"ใต้เคาน์เตอร์":"ในตู้"});
          r.hides.push(hide);
        }
      }
    }
    if(w>=8&&d>=7&&(style==="surgery"||style==="bed")){
      const curtain=spot("curtain",x+w/2-1.83,front+dir*.66);
      devices.push({...point(x+w/2-1.7,front+dir*1.36),dir,w:1.75,d:.24,id:curtain.id,kind:"curtain"});
      r.hides.push(spot("hide",x+w/2-2,front+dir*2.28,{name:"หลังม่าน"}));
    }
    return r;
  }
  if(floor===B){
    rooms.length=5;
    room("เครื่องกำเนิดไฟ",-36,-33.5,14,9,-1,1,"power",true);
    room("ห้องไฟ",-23,-33,10,8,-1,0,"power",true);
    room("คลังช่าง",-12,-33,8,8,-1,2);
    room("ปั๊มน้ำ",-2,-33,10,8,-1,null,"power",true);
    room("ชันสูตร",10,-33,8,8,-1,null,"surgery");
    room("ห้องเก็บศพ",23,-33,14,10,-1,null,"morgue",true);
    room("ซักรีด",36,-33.5,11,9,-1,null,"power");
    room("รถกู้ชีพ",27,34,12,9,1,3,"wait",true);
    room("ป้อมยาม",6,34,6,6,1,4,"security");
    for(const [i,x] of [-39,-31,-23,-15,-7,15,39].entries())
      room(["อุปกรณ์ 1","อุปกรณ์ 2","อุปกรณ์ 3","อุปกรณ์ 4","ขยะติดเชื้อ","ห้องน้ำชาย","ห้องน้ำหญิง"][i],x,34,6,8,1);
    for(const s of sides){
      prop("ramp",s*56,0,7,28);
      ports.push({x:s*56,z:-14.9,kind:"ramp",dir:s,to:F1,end:{x:s*56,z:14.9,floor:F1},name:"ลานด้านข้าง"});
      for(const k of sides)for(let row=0;row<2;row++){
        const z=s*(5.9+row*11.8);
        for(let i=0;i<14;i++){
          const x=k*(3.25+i*2.65);
          const zone=parkingZone(x,z),number=1+row*14+i;
          const ambulance=i===0&&row===1&&k>0&&s>0;
          bays.push({x,z,zone,number,code:zone+String(number).padStart(2,"0"),ambulance});
          if((i+row*3+s+k+4)%4===0||i===6)continue;
          const car=prop(ambulance?"ambulance":"car",x,z,2.28,4.91,s);
          car.alarm=(i+row)%5===1;car.variant=(i+row)%3;
          if(i===4)spot("hide",x,z-s*3.16,{name:"ใต้รถ"});
        }
      }
      for(const k of sides)for(let x=6;x<38;x+=8)prop("pillar",k*x,11.8*s,.6,.6);
      pools.push(point(s*14,0),point(s*23,s*22));
    }
  }else if(floor===F1||floor===F2){
    const upper=floor===F2;
    rooms.length=upper?8:9;
    if(!upper){
      room("ฉุกเฉิน",-32,-15.5,22,8,-1,4,"surgery",true);
      room("เอกซเรย์",-13,-15.5,11,8,-1,0,"scan",true);
      room("CT Scan",0,-15.5,10,8,-1,null,"scan");
      room("MRI",12,-15.5,10,8,-1,null,"scan");
      room("ห้องแล็บ",26,-15.5,12,8,-1,7,"lab",true);
      room("แล็บ 2",40,-15.5,12,8,-1,null,"lab");
      room("ห้องอาหาร",-36,15,18,9,1,null,"wait",true);
      room("ห้องครัว",-20,15,11,9,1);
      room("เวชระเบียน",-7,15,12,9,1,1,"store",true);
      room("ห้องพักเวร",7,15,10,9,1,6,"wait",true);
      room("ห้องยา",22,15,15,9,1,3,"pharmacy",true);
      room("คลังยา",38,15,12,9,1,null,"pharmacy");
      room("ธนาคารเลือด",20,-34,8,8,-1,2,"lab");
      room("จุดคัดกรอง",-20,-34,8,8,-1,5,"bed");
      for(const s of sides){
        for(const [j,x] of [9,31,41].entries())room(s<0?["เจาะเลือด 1","กู้ชีพ 1","กู้ชีพ 2"][j]:["เจาะเลือด 2","ร้านสะดวกซื้อ","CCTV"][j],x*s,-34,8,8,-1,null,j===2&&s>0?"security":s<0?"bed":"store",true);
        for(const [j,x] of [10,21,32,40].entries())room(s<0?["รอตรวจ 1","รอตรวจ 2","ห้องน้ำ 1","ห้องน้ำ 2"][j]:["รอตรวจ 3","ลงทะเบียน","ห้องน้ำ 3","ห้องน้ำ 4"][j],s*x,33.5,j<2?10:6,7,1,null,j<2?"wait":"store",true);
      }
      const entry=point(0,6);
      rooms[8]={name:"โถงประชาสัมพันธ์",x:0,z:0,w:22,d:18,dir:1,floor,style:"lobby",station:point(0,3.9),
        entry,links:[entry,point(0,-8),point(-11,0),point(11,0)],hides:[],warp:point(0,2),spawn:point(0,0)};
      Object.assign(prop("station",0,5.2,4.8,.8),{style:"lobby",roomName:"โถงประชาสัมพันธ์"});
      for(const s of sides){
        prop("bench",s*6,5,3.2,.8);
        prop("bench",s*6,-5,3.2,.8);
        prop("pillar",s*9,-6,.6,.6);
        prop("pillar",s*9,6,.6,.6);
        prop("ramp",s*56,0,7,28);
        ports.push({kind:"ramp",x:s*56,z:14.9,dir:s,to:B,end:{x:s*56,z:-14.9,floor:B},name:"ลานจอดรถ"});
        prop("ambulance",s*27,47,2.4,5,s);
        for(let i=0;i<7;i++){
          prop("tree",s*(12+i*7),-52,1,1);
          prop("tree",s*64,-38+i*13,1,1);
          prop("bench",s*(14+i*6),54,3,.8);
        }
        prop("gate",s*5,57,.7,3);
      }
      prop("booth",11,50,5,4);
      for(let i=0;i<5;i++)prop("unit",38+3*i,-49,2,3);
      const door={...point(0,40),w:6,d:.28,id:"front"};
      doors.push(door);spot("door",0,39.95,{door:door.id});
    }else{
      room("ห้องผ่าตัด",-39,-15,9,8,-1,1,"surgery",true);
      for(let i=0;i<3;i++)room("ผ่าตัด "+(i+2),-29+i*10,-15,9,8,-1,null,"surgery",true);
      room("ไอซียู",5,-15,16,9,-1,0,"bed",true);
      room("ICU 2",22,-15,15,9,-1,null,"bed",true);
      room("ห้องแยก",36,-15,8,8,-1,3,"bed");
      room("ห้องควบคุม",44,-15,6,8,-1,2,"security");
      for(let i=0;i<6;i++)room("ผู้ป่วยรวม "+(i+1),-35+14*i,15,12,9,1,null,"bed",true);
      for(const s of sides)for(let i=0;i<10;i++){
        const ward=(s<0?0:10)+i;
        const inner=i===4||i===5;
        // The south façade has a six-metre notch: the inner wards must
        // finish outside its rim, with their beds and outer walkways clear.
        const x=Math.sign(i-4.5)*(inner&&s>0?6.75:6+Math.floor(Math.abs(i-4.5))*8);
        room("วอร์ด "+(201+ward),x,s*34,inner&&s>0?6.5:7,7,s,ward<3?4+ward:null,"bed",i%3===0);
      }
      room("ห้องพยาบาล",0,6,8,6,1,7,"nurse",true);
      room("จุดพยาบาล 2",0,-6,8,6,-1,null,"nurse",true);
      for(const k of sides)for(const s of sides)room((s>0?"พักแพทย์ ":"พักพยาบาล ")+(k<0?1:2),k*9,s*6,k>0?5.3:7,6,s,null,"wait",true);
    }
    for(const s of sides){
      const push=spot("push",s*27,0);
      devices.push({...point(s*27,1.42),kind:"push",id:push.id,w:1.64,d:.78,dir:s});
    }
    // Paired rooms share a side door as well as an animated duct. Other
    // wings open onto a through corridor behind the treatment areas.
    let n=0;
    const extras=["VIP 1","VIP 2","VIP 3","VIP 4","เตรียมผ่าตัด 1","เตรียมผ่าตัด 2","พักฟื้น 1","พักฟื้น 2","แยกโรค 2","แยกโรค 3","แยกโรค 4","จิตเวช 1","จิตเวช 2","จิตเวช 3","จิตเวช 4","ฆ่าเชื้อ","เวชภัณฑ์","คลังผ้า","ห้องน้ำ 1","ห้องน้ำ 2"];
    for(const dir of sides)for(const wing of sides){
      const row=[];
      for(let i=0;i<5;i++){
        const name=upper?extras[n]:n<12?"ตรวจ "+(n+1):n<15?"ทำแผล "+(n-11):"เก็บของ "+(n-14);
        // Only the family suite retains a connecting door upstairs.
        // Convert the other three pairs into separate corridor exits.
        const pair=!upper||n<4,side=pair?(i===2?wing:i===3?-wing:0):0;
        const rear=i===4||upper&&(i===2&&!pair||newService.has(name));
        row.push(room(name,wing*(16.5+i*6.4),dir*5.4,6.4,5.6,dir,null,n<15?"bed":"store",rear,side));
        n++;
      }
      // The abandoned return duct now joins two observation bays.
      // No ventilation or door crosses the isolation boundary.
      const pairStart=upper&&dir>0&&wing<0?1:0;
      for(const s of sides){
        const from=row[pairStart+(s===wing?0:1)],dest=row[pairStart+(s===wing?1:0)];
        const z=from.z-1.87*dir;
        const vent={kind:"vent",x:from.x+s*2.58,z,dir:s,name:dest.name,end:point(dest.x-s*1.23,z)};
        if(upper)vent.mate=point(dest.x-s*2.58,z);
        ports.push(vent);
      }
    }
  }else{
    rooms.length=4;
    room("สถานีวิทยุ",1,17,10,8,1,0,"security",true);
    room("เสาอากาศ",37,-12,8,8,-1,1,"power",true);
    room("ถังน้ำ",26,-29,10,8,-1,2,"power");
    room("เครื่องสำรอง",34,14,10,8,1,3,"power",true);
    room("เครื่องลิฟต์",-20,15,10,8,1,null,"power",true);
    room("ระบบปรับอากาศ 1",13,-11,16,12,-1,null,"power",true);
    room("ระบบปรับอากาศ 2",17,8,16,12,1,null,"power",true);
    for(const s of sides)room("อุปกรณ์ "+(s<0?1:2),s*31,27,6,6,1);
    roofMasts(rooms[1],prop);
    for(const x of [-8,0,8,16])prop("tank",x,-28,4,4).model="cistern";
    for(const [x,z,w,d] of [[-38,3,1,12],[-9,12,1,9],[-23,7,10,.25],[-31.5,-28,8,.25],[0,-9,.25,14],[27,-3,.25,9],[36,4,11,.25],[4,29,10,.25]]){
      wall(x,z,w,d,{cover:true});
    }
    for(const x of [-34,-29,25,29])prop("unit",x,x===29?20.5:20,3,4).model="condenser";
  }
  // Ground exits use fixed interaction points inside the playable rim.
  // Give each visual control light a tangible, collision-matched pedestal
  // without blocking the authorized terminal point or the path to the gate.
  // The roof uses a carried flare; keep the landing pad free of machinery.
  for(const [route,f,x,z,dir] of [[0,F1,0,56.7,-1],[1,F1,-67.7,-10,1],[2,B,0,37.7,-1]]){
    if(f===floor)Object.assign(prop("exitControl",x,z,.42,.42,dir),{route});
  }
  // All keys include the floor and room; the same local room slot on
  // another floor must never toggle this room's light. Doors are authored
  // from actual openings, not duplicate arbitrary positions. A shared side
  // entrance has just one physical leaf and one authoritative state key.
  const doorAt=new Map(),extraLeaves=[];
  const staticClear=(x,z)=>insideHospital({x,z,floor})&&![...walls,...props].some(b=>{
    const dx=x-b.x,dz=z-b.z;
    return b.cos!=null?Math.abs(dx*b.cos+dz*b.sin)<b.w/2+.23&&Math.abs(dz*b.cos-dx*b.sin)<.38:
      Math.abs(dx)<b.w/2+.23&&Math.abs(dz)<b.d/2+.23;
  });
  function addRoomDoor(r,n,x,z,w,d){
    const k=[x.toFixed(3),z.toFixed(3),w>d?"x":"z"].join("/");
    let leaf=doorAt.get(k);
    if(!leaf){
      leaf={...point(x,z),w,d,id:r.code+"-door-"+n,kind:"room",roomCode:r.code,dir:r.dir};
      doorAt.set(k,leaf);doors.push(leaf);
      // Append new prompts after the original numeric spot IDs (network,
      // saves, switches and supply stock). Relocated leaves keep their key.
      if(floor===F2&&n>0&&newService.has(r.name))extraLeaves.push(leaf);
      else spot("door",x,z,{door:leaf.id,roomCode:r.code});
    }
    return leaf.id;
  }
  for(const [id,r] of rooms.entries()){
    r.id=id;r.code=["B1","F1","F2","RF"][floor-B]+"-"+String(id+1).padStart(3,"0");
    const width=r.name==="ฉุกเฉิน"?2.4:r.style==="bed"?1.55:1.52;
    if(r.style!=="lobby"){
      r.doors=[addRoomDoor(r,0,r.x,r.front,width,.17)];
      for(const [n,q] of r.links.entries()){
        if(n===0)continue;
        if(Math.abs(q.x-r.x)>r.w/2-.03&&Math.abs(q.z-r.z)<.04)
          r.doors.push(addRoomDoor(r,n,q.x,q.z,.17,1.8));
        else r.doors.push(addRoomDoor(r,n,q.x,r.z+r.dir*r.d/2,1.75,.17));
      }
    }
    // Use a walkable approach next to the front frame. If that point is
    // occupied by furniture, try the opposite jamb/inside without a wall ray.
    const choices=r.style==="lobby"?[point(r.x-1.6,r.entry.z)]:[1,-1].flatMap(k=>[-1,1].map(v=>point(r.x+k*(width/2+.48),r.front+r.dir*v*.5)));
    const sw=choices.find(q=>staticClear(q.x,q.z));
    if(sw)spot("switch",sw.x,sw.z,{roomCode:r.code});
    if(r.style==="lobby")continue;
    // The three story ward call panels are attached to the actual aisle-side
    // headboard, not the generic room desk. Keep the free approach separate
    // from the physical interaction surface used by the rig and renderer.
    if(floor===F2&&["วอร์ด 201","วอร์ด 202","วอร์ด 203"].includes(r.name)){
      const bed=props.find(p=>p.kind==="bed"&&p.roomName===r.name&&p.x<r.x);
      if(bed){
        const side=Math.sign(r.x-bed.x),z=bed.z+bed.dir*1.09;
        r.bedsideBell={side,bedX:bed.x,bedZ:bed.z,contact:{x:bed.x+side*.67,z,y:1.02,floor},
          station:point(bed.x+side*1.22,z)};
      }
    }
    if(r.name==="CCTV")spot("camera",r.station.x,r.station.z);
    if(r.style==="pharmacy"||r.style==="nurse")spot("heal",r.x+1.72,r.front+r.dir*.62);
    if(id%4===2)spot("supply",r.x,r.z+r.dir*.45);
  }
  for(const q of extraLeaves)spot("door",q.x,q.z,{door:q.id,roomCode:q.roomCode});
  // The interaction point stays in free space next to a real shelter.
  // The actor and first-person lens move into the actual shelter centre.
  // Scanner/solid equipment cannot masquerade as a cupboard.
  for(const q of spots.filter(q=>q.kind==="hide")){
    const room=rooms.find(r=>r.hides.includes(q));
    let kind,place;
    if(q.name==="หลังม่าน"){
      kind="curtain";place={x:q.x,z:q.z,w:.24,d:.24};
    }else{
      const kinds=q.name==="ใต้เตียง"?["bed"]:q.name==="ใต้รถ"?["car","ambulance"]:q.name==="ใต้เคาน์เตอร์"||q.name==="ใต้เตียงพักเวร"?["bench"]:["shelf"];
      place=props.filter(p=>kinds.includes(p.kind)&&(!room||Math.abs(p.x-room.x)<room.w/2&&Math.abs(p.z-room.z)<room.d/2)&&Math.hypot(p.x-q.x,p.z-q.z)<4)
        .sort((a,b)=>{
          // A wide room may put two cupboards against the same wall.
          // Hide in the inner one so the opening leads into the actual
          // centre aisle, not a narrow slot between two cabinets.
          if(room&&kinds[0]==="shelf"){
            const side=Math.sign(q.x-room.x),aMatch=Math.sign(a.x-room.x)===side,bMatch=Math.sign(b.x-room.x)===side;
            if(aMatch!==bMatch)return bMatch-aMatch;
            return Math.abs(a.x-room.x)-Math.abs(b.x-room.x);
          }
          return Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z);
        })[0];
      if(!place)continue;
      kind=place.kind;
    }
    const facingShelf=kind==="shelf"&&room?point(place.x+Math.sign(room.x-place.x)*(place.w/2+.48),place.z):null;
    // A cupboard only has a central opening on its aisle-facing X face.
    // Do not place the camera looking directly into its opaque end panel.
    const candidates=facingShelf?[facingShelf]:[q,...sides.flatMap(s=>[point(place.x,place.z+s*(place.d/2+.48)),point(place.x+s*(place.w/2+.48),place.z)])];
    const approach=candidates.find(p=>staticClear(p.x,p.z));
    if(!approach)continue;
    q.x=approach.x;q.z=approach.z;
    const eye=kind==="bed"?.30:kind==="car"||kind==="ambulance"?.18:kind==="bench"?.25:kind==="curtain"?1.05:.75;
    q.shelter={x:place.x,z:place.z,floor,kind,eye,
      exit:point(approach.x,approach.z),
      yaw:Math.atan2(place.x-approach.x,place.z-approach.z)};
  }
  for(let i=spots.length-1;i>=0;i--){
    const q=spots[i];
    if(q.kind==="hide"&&!q.shelter){
      spots.splice(i,1);
      for(const r of rooms)r.hides=r.hides.filter(h=>h!==q);
    }
  }
  if(floor===F1)outpatientLayout(rooms,props);
  // Shared partitions are one physical wall, not two coincident meshes
  // with identical faces. Deduplicate exact partitions before rendering and
  // collision indexing; preserve the intentional paired doorway gaps.
  const wallKeys=new Set();
  for(let i=walls.length-1;i>=0;i--){
    const w=walls[i],key=[w.x,w.z,w.w,w.d,w.angle??0,!!w.edge,!!w.fence,!!w.window,!!w.cover]
      .map(v=>typeof v==="number"?v.toFixed(5):v).join(":");
    if(wallKeys.has(key))walls.splice(i,1);else wallKeys.add(key);
  }
  const stairWalls=cores.flatMap(c=>[
    ...[-1,1].map(k=>({x:c.x+k*2.8,z:c.z+c.dir*3.5,w:.17,d:7})),
    {x:c.x,z:c.z+c.dir*7,w:5.7,d:.18},
    {x:c.x,z:c.z+c.dir*2,w:.13,d:4},
    ...(!isHospitalFloor(floor-1)?[{x:c.x+1.37,z:c.z+c.dir*.1,w:2.69,d:.19}]:[]),
    ...(!isHospitalFloor(floor+1)?[{x:c.x-1.37,z:c.z+c.dir*.1,w:2.69,d:.19}]:[])
  ]);
  const solid=[...walls,...props.filter(p=>p.kind!=="stairwell"&&p.kind!=="lift"),...stairWalls,...liftStaticBarriers(shafts)];
  const opaque=solid.filter(b=>!b.window&&!["bed","cart","bench","station"].includes(b.kind));
  // Eight metre collision buckets. Long rays fall back to the flat list.
  const buckets=new Map();
  for(const b of solid){
    const ex=(b.cos!=null?Math.abs(b.w*b.cos)+Math.abs(b.d*b.sin):b.w)/2+.5;
    const ez=(b.cos!=null?Math.abs(b.w*b.sin)+Math.abs(b.d*b.cos):b.d)/2+.5;
    for(let i=Math.floor((b.x-ex)/8);i<=Math.floor((b.x+ex)/8);i++){
      for(let j=Math.floor((b.z-ez)/8);j<=Math.floor((b.z+ez)/8);j++){
        const id=i*100+j;
        if(!buckets.has(id))buckets.set(id,{solid:[],opaque:[]});
        const cell=buckets.get(id);cell.solid.push(b);if(opaque.includes(b))cell.opaque.push(b);
      }
    }
  }
  return {rooms,walls,props,ports,solid,opaque,spots,bays,pools,doors,devices,buckets};
}
export const hospitalPlans=Object.fromEntries(levels.map(f=>[f,plan(f)]));
const empty=[];
export function barriersNear(x,z,floor,to,opaque=false){
  const plan=hospitalPlans[floor],key=opaque?"opaque":"solid";
  const a=Math.floor(x/8),b=Math.floor(z/8);
  if(to&&(a!==Math.floor(to.x/8)||b!==Math.floor(to.z/8)))return plan[key];
  return plan.buckets.get(a*100+b)?.[key]||empty;
}
export function devicePose(q,h){
  const moved=h?.closed?.[q.id];
  if(q.kind==="push"&&moved)return {...q,x:q.x+q.dir*2.25};
  if(q.kind==="curtain"&&moved)return {...q,w:.25,x:q.x+.76};
  return q;
}
// The exterior emergency exit's real stretcher and cabinet are moved
// away from the doorway by committed opening progress, not rendering time.
// Dimensions conservatively bound the small rotations of the same models.
export function hospitalEmergencyExitObstacles(h){
  const fraction=Math.max(0,Math.min(1,(h.exitOpenings?.[1]?.elapsed||0)/50));
  return [[-1,.77,1.82,.25],[1,.62,1.2,.5]].map(([side,w,d,start])=>{
    const a=Math.max(0,Math.min(1,(fraction-start)*4)),angle=.18*a;
    return {x:-69.23-.28*a,z:-10-side*(.97+2.15*a),floor:F1,
      w:w*Math.cos(angle)+d*Math.sin(angle),d:d*Math.cos(angle)+w*Math.sin(angle)};
  });
}
export function closedDoors(game,floor){
  if(!game?.hospital)return empty;
  const plan=hospitalPlans[floor],h=game.hospital;
  const result=[...plan.doors.filter(q=>h.closed[q.id]),...liftCollisionBarriers(h,floor,shafts)];
  for(const device of plan.devices)if(device.kind!=="glass")result.push(devicePose(device,h));
  // Rendered gate leaves are collision barriers throughout opening; the
  // perimeter bound still prevents walking out without an individual
  // host-validated escape interaction at the terminal.
  for(const gate of hospitalEscapeGates)
    if(gate.floor===floor&&!h.exitOpenings?.[gate.route]?.open)result.push(gate);
  if(floor===F1)result.push(...hospitalEmergencyExitObstacles(h));
  return result;
}
export function hospitalLiftDoorBlocks(game,a,b){return liftDoorBlocksSegment(game?.hospital,a.floor,shafts,a,b);}
export function hospitalClear(x,z,floor,game){
  const stair=hospitalStairClear(x,z,floor);if(stair!=null)return stair;
  if(game&&closedDoors(game,floor).some(b=>Math.abs(b.x-x)<b.w/2+.23&&Math.abs(b.z-z)<b.d/2+.23))return false;
  return insideHospital({x,z,floor})&&!barriersNear(x,z,floor).some(b=>{
    const dx=x-b.x,dz=z-b.z;
    return b.cos!=null?Math.abs(dx*b.cos+dz*b.sin)<b.w/2+.23&&Math.abs(dz*b.cos-dx*b.sin)<.38
      :Math.abs(dx)<b.w/2+.23&&Math.abs(dz)<b.d/2+.23;
  });
}
// Quest records use string IDs, host tasks use room indices. Resolve
// both from the stable station instead of overloading either ID.
export function hospitalStationLabel(q){
  if(q.floor!==ROOF)return q.name;
  const r=hospitalPlans[ROOF].rooms.find(r=>r.station.x===q.x&&r.station.z===q.z);
  return r?r.code+" · "+r.display:q.name;
}
export function hospitalLocation(p){
  const r=hospitalPlans[p.floor].rooms.find(r=>Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2);
  return r?r.code+" · "+(r.display??r.name):p.floor===F1&&(Math.abs(p.x)>50||Math.abs(p.z)>40)?"ลานด้านนอก":
    p.floor===B?"ลานจอดรถ":Math.abs(p.z)<3.5?"ทางเดินกลาง":p.z<0?"ปีกเหนือ":"ปีกใต้";
}
