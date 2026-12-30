import {chaseShell} from "./chase-plan.js";
import {hospitalCompact,hospitalScope,hospitalProfiles,isCompact} from "./map-scope.js";
import {compactOutpatients} from "./hospital-compact.js";
import {romanWallBlocked} from "./roman-wall-geometry.js";
import { liftStaticBarriers,liftCollisionBarriers,liftDoorBlocksSegment } from "./hospital-lifts.js";
import {roofMasts,roofEquipment,roofScreens} from "./hospital-roof.js";
import {inpatientEquipment} from "./hospital-inpatients.js";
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
export const hospitalLevelsFor=h=>h?.profileId?hospitalScope(h).floors:levels;
export const hospitalOutline=(h,floor)=>h?.profileId&&!hospitalLevelsFor(h).includes(floor)?null:
 isCompact(h)?hospitalCompact.outline:(h?hospitalScope(h).zoneOutlines?.[floor]:null)??(floor===F1?grounds:outlines[floor]);
export function insideHospital({x,z,floor},h){
  const points=hospitalOutline(h,floor);
  if(!points)return false;
  if(h&&!isCompact(h)&&hospitalPlan(h,floor)?.sealed?.some(r=>interior(r,x,z)))return false;
  return polygonContains(points,x,z);
}
function polygonContains(points,x,z){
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
  // Numeric spot IDs are persisted in supplies, devices and host snapshots.
  // Never recycle a retired door prompt. The last two prep/recovery leaves
  // were allocated after all room switches in the original hospital.
  const retired=new Set(({
    [B]:[21,24,30,35,41],
    [F1]:[69,84,99,108,111,114,117,121,124,127,130,134,137,141,144,148,151,164,172,177,191,198,204],
    [F2]:[100,125,131,135,141,144,152,160,163,171,179,186,194,197,200,204,225,230,238,243,251,257,261,262,263,264]
  })[floor]);
  let serial=0;
  const spot=(kind,x,z,extra={})=>{
    while(retired.has(serial))serial++;
    const p={...point(x,z),id:floor*1000+serial++,kind,...extra};
    spots.push(p);return p;
  };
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
  // Define a block by its actual partition lines. Rooms with the same
  // span in Z share the single partition collected at the end of plan().
  const bay=(name,left,right,z,d,dir,id,style,rearOffset)=>
    room(name,(left+right)/2,z,Math.round((right-left)*100)/100,d,dir,id,style,rearOffset);
  function room(name,x,z,w,d,dir,id,style="store",rearOffset=null,side=0,alcove=side){
    const front=z-dir*d/2,back=z+dir*d/2;
    const rear=rearOffset!=null,rearX=x+rearOffset;
    const width=name==="ฉุกเฉิน"?2.4:style==="bed"?1.55:1.52;
    const entry=point(x,front-dir*.74);
    const r={name,x,z,w,d,dir,floor,style,front,entry,links:[entry],hides:[],
      station:point(x,z+dir*(d/2-2.08)),warp:point(x,front+dir*1.3),spawn:point(x,z)};
    if(id==null)rooms.push(r);else rooms[id]=r;
    for(const s of sides){
      const sx=x+s*w/2;
      // The return of the south façade itself bounds wards 215 and 216.
      const facade=floor===F2&&z===34&&Math.abs(Math.abs(sx)-3.15)<1e-6;
      if(side===s){
        for(const k of sides)wall(sx,z+k*(d+1.8)/4,.17,(d-1.8)/2);
        r.links.push(point(sx,z));
      }else if(!facade)wall(sx,z,.17,d);
      if(floor===B&&style==="security"){
        // Retain solid jambs and a load-bearing sill at the guard windows.
        wall(x+s*(width/2+.31),front,.62,.17);
        wall(x+s*(w+width+1.24)/4,front,(w-width)/2-.62,.17,{window:true,guard:true});
      }else wall(x+s*(w+width)/4,front,(w-width)/2,.17);
      if(rear){
        const jamb=rearX+s*.875;
        wall((sx+jamb)/2,back,Math.abs(sx-jamb),.17);
      }
    }
    if(rear){
      r.service=point(rearX,back);
      r.links.push(point(rearX,back+dir*.74));
    }else wall(x,back,w,.17);
    if(floor===B)basementEquipment(r,prop,spot);
    else if(floor===ROOF)roofEquipment(r,id??rooms.length-1,prop,spot);
    else if(floor===F2)inpatientEquipment(r,prop,spot);
    else{
      const table=prop("station",x,back-dir*.65,2,1.06,dir);Object.assign(table,{style,roomName:name});
      const equipment=style==="bed"||style==="surgery"?"bed":style==="scan"?"scanner":style==="power"?"unit":style==="wait"?"bench":"shelf";
      const count=w>=11?2:1;
      for(let j=0;j<count;j++)for(const s of sides){
        // A shared passage must stay clear one body-width on both approaches.
        // The door-side furniture had blocked the opening despite a clear
        // centre point. Keep one real usable prop on the other wall instead.
        if(alcove===s)continue;
        const compact=alcove!==0;
        const u=x+s*(w/2-(compact?.82:1.04)-j*2.2);
        const v=compact?z-dir*.48:z;
        const type=s===1&&j===0&&equipment!=="bed"&&w<8&&alcove!==-1?"cart":equipment;
        Object.assign(prop(type,u,v,1.25,type==="cart"||type==="bench"?.9:2.35,dir),{style,roomName:name});
        if(!j&&s===(alcove===-1?1:-1)&&equipment!=="unit"){
          const hide=spot("hide",u,v-dir*1.73,{name:equipment==="bed"?"ใต้เตียง":equipment==="bench"?"ใต้เคาน์เตอร์":"ในตู้"});
          r.hides.push(hide);
        }
      }
    }
    if(!name.startsWith("วอร์ด")&&w>=8&&d>=7&&(style==="surgery"||style==="bed")){
      const curtain=spot("curtain",x+w/2-1.83,front+dir*.66);
      devices.push({...point(x+w/2-1.7,front+dir*1.36),dir,w:1.75,d:.24,id:curtain.id,kind:"curtain"});
      r.hides.push(spot("hide",x+w/2-2,front+dir*2.28,{name:"หลังม่าน"}));
    }
    return r;
  }
  if(floor===B){
    rooms.length=5;
    // Utilities and pathology use separate runs. Cross at the pump,
    // the guard post or the ambulance store, away from the vehicle lane.
    bay("เครื่องกำเนิดไฟ",-43,-29,-33.5,9,-1,1,"power");
    bay("ห้องไฟ",-29,-18,-33.5,9,-1,0,"power");
    bay("คลังช่าง",-18,-7,-33.5,9,-1,2);
    bay("ปั๊มน้ำ",-7,4,-33.5,9,-1,null,"power");
    bay("ชันสูตร",6,15,-33.5,9,-1,null,"surgery");
    bay("ห้องเก็บศพ",15,30,-33.5,9,-1,null,"morgue");
    bay("ซักรีด",30,41.5,-33.5,9,-1,null,"power");
    bay("รถกู้ชีพ",17.8,34.2,34,8,1,3,"wait");
    bay("ป้อมยาม",3,10,34,8,1,4,"security");
    for(let i=0;i<4;i++)bay("อุปกรณ์ "+(i+1),-42+8*i,-34+8*i,34,8,1);
    bay("ขยะติดเชื้อ",-10,-4,34,8,1);
    bay("ห้องน้ำชาย",11.8,17.8,34,8,1);
    bay("ห้องน้ำหญิง",36,42,34,8,1);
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
      // Four offsets keep the service axes clear of the work surfaces.
      bay("ฉุกเฉิน",-43,-21,-15.5,8,-1,4,"surgery",-2.35);
      bay("เอกซเรย์",-21,-7.2,-15.5,8,-1,0,"scan",2.35);
      bay("CT Scan",-5.2,5.2,-15.5,8,-1,null,"scan");
      bay("MRI",5.2,16,-15.5,8,-1,null,"scan");
      bay("ห้องแล็บ",18,33,-15.5,8,-1,7,"lab",-2.28);
      bay("แล็บ 2",33,46,-15.5,8,-1,null,"lab");
      bay("ห้องอาหาร",-45,-27,15,9,1,null,"wait");
      bay("ห้องครัว",-27,-15,15,9,1);
      bay("เวชระเบียน",-13,-1,15,9,1,1);
      bay("ห้องพักเวร",2,12.5,15,9,1,6,"wait");
      bay("ห้องยา",12.5,30.5,15,9,1,3,"pharmacy",2.35);
      bay("คลังยา",30.5,44,15,9,1,null,"pharmacy");
      room("ธนาคารเลือด",20,-34,10,8,-1,2,"lab");
      room("จุดคัดกรอง",-20,-34,10,8,-1,5,"bed");
      for(const s of sides){
        for(const [j,x] of [10,30,40].entries())room(s<0?["เจาะเลือด 1","กู้ชีพ 1","กู้ชีพ 2"][j]:["เจาะเลือด 2","ร้านสะดวกซื้อ","CCTV"][j],x*s,-34,10,8,-1,null,j===2&&s>0?"security":s<0?"bed":"store");
        for(const [j,x] of [10.25,20.75,30.25,38.75].entries())room(s<0?["รอตรวจ 1","รอตรวจ 2","ห้องน้ำ 1","ห้องน้ำ 2"][j]:["รอตรวจ 3","ลงทะเบียน","ห้องน้ำ 3","ห้องน้ำ 4"][j],s*x,33.5,j<2?10.5:8.5,7,1,null,j<2?"wait":"store");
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
      room("ห้องผ่าตัด",-39,-15,10,8,-1,1,"surgery",1.88);
      for(let i=0;i<3;i++)room("ผ่าตัด "+(i+2),-29+i*10,-15,10,8,-1,null,"surgery",1.88);
      bay("ไอซียู",-2,12.8,-15,9,-1,0,"bed",1.88);
      bay("ICU 2",15,30,-15,9,-1,null,"bed",1.88);
      bay("ห้องแยก",30,40,-15,9,-1,3,"bed");
      bay("ห้องควบคุม",40,47,-15,9,-1,2,"security");
      // Twin general wards flank the two lift approaches. Linen carts
      // and stretchers can enter the outer pairs from the lift lobby.
      for(const [i,x] of [-34.5,-21.5,-6.5,6.5,21.5,34.5].entries())
        room("ผู้ป่วยรวม "+(i+1),x,15,13,9,1,null,"bed",i===1||i===4?1.88:null);
      for(const s of sides)for(let i=0;i<10;i++){
        const ward=(s<0?0:10)+i;
        const inner=s>0&&(i===4||i===5);
        const x=Math.sign(i-4.5)*(inner?6.575:6+Math.floor(Math.abs(i-4.5))*8);
        room("วอร์ด "+(201+ward),x,s*34,inner?6.85:8,7,s,ward<3?4+ward:null,"bed");
      }
      room("ห้องพยาบาล",0,5.7,8,5.4,1,7,"nurse",1.88);
      room("จุดพยาบาล 2",0,-5.7,8,5.4,-1,null,"nurse",1.88);
      for(const k of sides)for(const s of sides)
        room((s>0?"พักแพทย์ ":"พักพยาบาล ")+(k<0?1:2),k*7.65,s*5.7,7.3,5.4,s,null,"wait");
    }
    for(const s of sides){
      const push=spot("push",s*27,0);
      devices.push({...point(s*27,1.42),kind:"push",id:push.id,w:1.64,d:.78,dir:s});
    }
    // West OPD rooms link at the side. East rooms use return ducts.
    // The family suite keeps its private door. Clean stock and VIP rooms
    // have vents, with no crossing of isolation or psychiatric boundaries.
    let n=0;
    const extras=["VIP 1","VIP 2","VIP 3","VIP 4","เตรียมผ่าตัด 1","เตรียมผ่าตัด 2","พักฟื้น 1","พักฟื้น 2","แยกโรค 2","แยกโรค 3","แยกโรค 4","จิตเวช 1","จิตเวช 2","จิตเวช 3","จิตเวช 4","ฆ่าเชื้อ","เวชภัณฑ์","คลังผ้า","ห้องน้ำ 1","ห้องน้ำ 2"];
    for(const dir of sides)for(const wing of sides){
      const row=[];
      for(let i=0;i<5;i++){
        const name=upper?extras[n]:n<12?"ตรวจ "+(n+1):n<15?"ทำแผล "+(n-11):"เก็บของ "+(n-14);
        const alcove=i===2?wing:i===3?-wing:0;
        const side=(upper?n<4:wing<0)?alcove:0;
        const offset=upper&&n>=4&&n<=6?1.88:null;
        row.push(room(name,wing*(16.5+i*6.4),dir*5.4,6.4,5.6,dir,null,n<15?"bed":"store",offset,side,alcove));
        n++;
      }
      if(upper?wing!==dir:wing<0)continue;
      for(const s of sides){
        const from=row[s===wing?0:1],dest=row[s===wing?1:0];
        const z=from.z-1.87*dir;
        const vent={kind:"vent",x:from.x+s*2.58,z,dir:s,name:dest.name,end:point(dest.x-s*1.23,z)};
        vent.mate=point(dest.x-s*2.58,z);
        ports.push(vent);
      }
    }
  }else{
    rooms.length=4;
    room("สถานีวิทยุ",1,17,10,8,1,0,"security",2.16);
    room("เสาอากาศ",37,-12,8,8,-1,1,"power",2.16);
    room("ถังน้ำ",26,-29,10,8,-1,2,"power");
    room("เครื่องสำรอง",34,14,10,8,1,3,"power",2.16);
    room("เครื่องลิฟต์",-20,15,10,8,1,null,"power",2.16);
    room("ระบบปรับอากาศ 1",13,-11,16,12,-1,null,"power",2.16);
    room("ระบบปรับอากาศ 2",17,8,16,12,1,null,"power",2.16);
    for(const s of sides)room("อุปกรณ์ "+(s<0?1:2),s*31,27,6,6,1);
    roofMasts(rooms[1],prop);
    for(const x of [-8,0,8,16])prop("tank",x,-28,4,4).model="cistern";
    for(const screen of roofScreens)wall(screen.x,screen.z,screen.w,screen.d,{cover:true,purpose:screen.purpose});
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
      if(floor===F2&&n>0&&(r.id===45||r.id===46))extraLeaves.push(leaf);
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
        if(!r.service)
          r.doors.push(addRoomDoor(r,n,q.x,q.z,.17,1.8));
        else r.doors.push(addRoomDoor(r,n,r.service.x,r.service.z,1.75,.17));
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
  // Opposing wall faces bound each through passage. Paint and QA use
  // the actual clear width, excluding the two half walls at its edges.
  const pairs={
    [B]:[[6,7],[5,15],[4,16]],
    [F1]:[[1,10],[11,8],[14,2],[2,7]],
    [F2]:[[11,1],[1,12],[14,15],[16,17],[41,37],[39,46],[51,38],[40,56],[20,21]],
    [ROOF]:[[7,4]]
  };
  const passages=pairs[floor].map(([a,b])=>{
    const left=rooms[a-1],right=rooms[b-1];
    const min=left.x+left.w/2+.085,max=right.x-right.w/2-.085;
    const start=Math.max(left.z-left.d/2,right.z-right.d/2);
    const end=Math.min(left.z+left.d/2,right.z+right.d/2);
    return {from:left.code,to:right.code,x:(min+max)/2,z:(start+end)/2,w:max-min,d:end-start};
  });
  const stairWalls=cores.flatMap(c=>[
    ...[-1,1].map(k=>({x:c.x+k*2.8,z:c.z+c.dir*3.5,w:.17,d:7})),
    {x:c.x,z:c.z+c.dir*7,w:5.7,d:.18},
    {x:c.x,z:c.z+c.dir*2,w:.13,d:4},
    ...(!isHospitalFloor(floor-1)?[{x:c.x+1.37,z:c.z+c.dir*.1,w:2.69,d:.19}]:[]),
    ...(!isHospitalFloor(floor+1)?[{x:c.x-1.37,z:c.z+c.dir*.1,w:2.69,d:.19}]:[])
  ]);
  const solid=[...walls,...props.filter(p=>p.kind!=="stairwell"&&p.kind!=="lift"),...stairWalls,...liftStaticBarriers(shafts)];
  return {rooms,walls,props,ports,passages,spots,bays,pools,doors,devices,solid};
}
function indexGeometry(solid){
  const opaque=solid.filter(b=>!b.chase&&!b.window&&!["bed","cart","bench","station"].includes(b.kind));
  // Eight metre collision buckets, padded conservatively for the body radius.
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
  return {solid,opaque,buckets};
}
export const hospitalPlans=Object.fromEntries(levels.map(f=>[f,plan(f)]));
const compactPlan=compactOutpatients(hospitalPlans[F1],({x,z})=>insideHospital({floor:F1,x,z},hospitalCompact));
compactPlan.solid=[...compactPlan.walls,...compactPlan.props];
const interior=(r,x,z)=>Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2;
function wingPlan(scope,f){
  const base=hospitalPlans[f],closed=scope.closed?.[f]??[],zone=scope.zoneOutlines?.[f];
  if(!closed.length&&!zone&&scope.floors.includes(f+1))return base;
  const sealed=base.rooms.filter(r=>closed.includes(r.id+1));
  const off=new Set(sealed.map(r=>r.code)),lost=p=>off.has(p.roomCode)||sealed.some(r=>interior(r,p.x,p.z));
  const walls=base.walls.slice(),doors=base.doors.filter(q=>!off.has(q.roomCode));
  // Keep the existing exterior and wall geometry visible behind the
  // new construction barriers, but do not let an actor cross them.
  // The only boundary intervals touching the original gate apertures
  // are inherited from the authored rim.
  if(zone)for(const [i,[x,z]] of zone.entries()){
   const [u,v]=zone[(i+1)%zone.length];
   // F2 follows the original façade until the new south ward shutter.
   // Do not replace an existing diagonal façade with a thick AABB:
   // that would erase valid shadow lanes beside the northern corners.
   if(f===F2&&outlines[F2].some(([a,b],j)=>{
     const [c,d]=outlines[F2][(j+1)%outlines[F2].length];
     const on=(px,pz)=>Math.abs((c-a)*(pz-b)-(d-b)*(px-a))<1e-7&&
       px>=Math.min(a,c)&&px<=Math.max(a,c)&&pz>=Math.min(b,d)&&pz<=Math.max(b,d);
     return on(x,z)&&on(u,v);
   }))continue;
   if(f===F1&&((x===-70&&u===x)||(z===60&&v===z))||f===B&&((z===-40&&v===z)||(z===40&&v===z)))continue;
   walls.push({x:(x+u)/2,z:(z+v)/2,w:Math.abs(u-x)+.26,d:Math.abs(v-z)+.26,shutter:true,fence:true,zoneBoundary:true});
  }
  const inRegion=(q,floor=q.floor??f)=>!scope.zoneOutlines?.[floor]||polygonContains(scope.zoneOutlines[floor],q.x,q.z);
  for(const q of base.doors)if(off.has(q.roomCode))
    walls.push({x:q.x,z:q.z,w:q.w+.04,d:q.d+.04,shutter:true});
  if(scope.profileId!=="full"&&!scope.floors.includes(f+1))for(const c of cores)
    walls.push({x:c.x-1.37,z:c.z+c.dir*.1,w:2.69,d:.19,shutter:true});
  const props=base.props.filter(p=>!lost(p)),spots=base.spots.filter(p=>!lost(p)&&inRegion(p)&&(!p.door||doors.some(d=>d.id===p.door)));
  const ports=base.ports.filter(q=>q.kind==="stairs"?scope.floors.includes(q.to):!lost(q)&&inRegion(q)&&(!q.end||!lost(q.end)&&inRegion(q.end)));
  const solid=[...base.solid,...walls.slice(base.walls.length),...sealed.map(({x,z,w,d})=>({x,z,w:w-.12,d:d-.12}))];
  return {...base,sealed,walls,props,ports,spots,doors,rooms:base.rooms.filter(r=>!off.has(r.code)),
    devices:base.devices.filter(q=>spots.some(s=>s.id===q.id)),
    passages:base.passages.filter(q=>!off.has(q.from)&&!off.has(q.to)),solid};
}
const scopedPlans={compact:{[F1]:compactPlan}};
for(const scope of [hospitalProfiles.standard,hospitalProfiles.large,hospitalProfiles.full])
  scopedPlans[scope.profileId]=Object.fromEntries(scope.floors.map(f=>[f,wingPlan(scope,f)]));
// Scope variants can share a base floor. Rebuild each collision index
// from its own shell so a Full-only window cannot open a closed ward.
for(const [id,floors] of Object.entries(scopedPlans))for(const [f,plan] of Object.entries(floors)){
  const shell=chaseShell(plan.walls,hospitalProfiles[id],Number(f));
  const source=new Set(plan.walls);
  const solid=[...shell,...plan.solid.filter(b=>!source.has(b))];
  floors[f]={...plan,shell,...indexGeometry(solid)};
}
// The source blueprint stays available to architectural audits and
// legacy static geometry helpers. A round's h object, even legacy Full,
// always selects its real active zone layout.
for(const f of levels){
 const plan=hospitalPlans[f],shell=chaseShell(plan.walls,hospitalProfiles.full,f),source=new Set(plan.walls);
 hospitalPlans[f]={...plan,shell,...indexGeometry([...shell,...plan.solid.filter(b=>!source.has(b))])};
}
export function hospitalPlan(h,floor){
  return h?scopedPlans[hospitalScope(h).profileId][floor]??null:hospitalPlans[floor];
}
const scopedFeeds=Object.fromEntries(Object.values(hospitalProfiles).map(p=>[p.profileId,hospitalFeeds.filter(q=>insideHospital(q,p))]));
export const hospitalFeedsFor=h=>h?scopedFeeds[hospitalScope(h).profileId]:hospitalFeeds;
const empty=[];
const segmentBuckets=new WeakMap();
export function barriersNear(x,z,floor,to,opaque=false,h){
  const plan=hospitalPlan(h,floor),key=opaque?"opaque":"solid";
  if(!plan)return empty;
  const a=Math.floor(x/8),b=Math.floor(z/8);
  if(to&&(a!==Math.floor(to.x/8)||b!==Math.floor(to.z/8))){
    // All boxes are indexed by their conservative rotated AABB plus 0.5 m,
    // greater than the expanded body radius (0.23 m even on a diagonal).
    // Every real ray hit must belong to a bucket in the segment's AABB.
    // Preserve the exact narrow-phase intersection; avoid a full-floor
    // scan only when the rectangle is small enough to be worthwhile.
    const c=Math.floor(to.x/8),d=Math.floor(to.z/8),loX=Math.min(a,c),hiX=Math.max(a,c),loZ=Math.min(b,d),hiZ=Math.max(b,d);
    const count=(hiX-loX+1)*(hiZ-loZ+1);
    if(!Number.isFinite(count)||count>36)return plan[key];
    let cache=segmentBuckets.get(plan);
    if(!cache){cache=new Map();segmentBuckets.set(plan,cache);}
    const id=[key,loX,hiX,loZ,hiZ].join(":");
    if(cache.has(id))return cache.get(id);
    const union=new Set();
    for(let i=loX;i<=hiX;i++)for(let j=loZ;j<=hiZ;j++)for(const box of plan.buckets.get(i*100+j)?.[key]||empty)union.add(box);
    const boxes=[...union];
    if(cache.size>=128)cache.delete(cache.keys().next().value);
    cache.set(id,boxes);return boxes;
  }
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
  const h=game.hospital,plan=hospitalPlan(h,floor);
  if(!plan)return empty;
  const result=[...plan.doors.filter(q=>h.closed[q.id]),...(isCompact(h)?empty:liftCollisionBarriers(h,floor,shafts))];
  for(const device of plan.devices)if(device.kind!=="glass")result.push(devicePose(device,h));
  // Rendered gate leaves are collision barriers throughout opening; the
  // perimeter bound still prevents walking out without an individual
  // host-validated escape interaction at the terminal.
  for(const gate of hospitalEscapeGates)
    if(gate.floor===floor&&!h.exitOpenings?.[gate.route]?.open)result.push(gate);
  if(floor===F1)result.push(...hospitalEmergencyExitObstacles(h));
  return result;
}
export function hospitalLiftDoorBlocks(game,a,b){return !isCompact(game?.hospital)&&liftDoorBlocksSegment(game?.hospital,a.floor,shafts,a,b);}
// Shared by steering and direct input. Check the lift leaf as a segment
// and commit the new stair floor only after the destination is clear.
export function walkHospital(game,actor,dx,dz){
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.20));
  const advance=next=>{
    if(!hospitalLiftDoorBlocks(game,actor,next)&&hospitalClear(next.x,next.z,next.floor,game))
      Object.assign(actor,{x:next.x,z:next.z,floor:next.floor});
  };
  for(let i=0;i<count;i++){
    advance(hospitalStairStep(actor,actor.x+dx/count,actor.z));
    advance(hospitalStairStep(actor,actor.x,actor.z+dz/count));
  }
}
export function hospitalClear(x,z,floor,game){
  if(game?.photoCameras?.some(c=>c.floor===floor&&Math.hypot(c.x-x,c.z-z)<.65))return false;
  if(romanWallBlocked(game,x,z,floor))return false;
  const h=game?.hospital;
  if(h?.profileId&&!hospitalLevelsFor(h).includes(floor))return false;
  if(!isCompact(h)){
    const stair=hospitalStairClear(x,z,floor);
    if(stair!=null){
      if(h?.profileId&&x<hospitalStairAt({x,z,floor}).x&&!hospitalLevelsFor(h).includes(floor+1))return false;
      return stair;
    }
  }
  if(game&&!game.staticGrid&&closedDoors(game,floor).some(b=>Math.abs(b.x-x)<b.w/2+.23&&Math.abs(b.z-z)<b.d/2+.23))return false;
  return hospitalStaticClear(x,z,floor,h,game?.vaultSill);
}
// Dynamic doors, carts, curtains and cameras must not be baked into paths.
export function hospitalStaticClear(x,z,floor,h,vaultSill){
  return insideHospital({x,z,floor},h)&&!barriersNear(x,z,floor,null,false,h).some(b=>{
    if(b.chase&&b.chase.id===vaultSill)return false;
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
