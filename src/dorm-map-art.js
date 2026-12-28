import {chaseSvg} from "./chase-marks.js";
// Static architecture only. The journal adds personal tasks, pings and actors
// afterwards. The standalone guide can therefore use exactly this drawing.
import {flights,run} from "./dorm-plan.js";

export function dormProjection(plan,floor){
 const scale=floor===1?5.65:plan.closed?7.05:6.7;
 const offset=floor===1||plan.closed?0:2;
 return {
  scale,X:x=>180+scale*(x-offset),Z:z=>180+scale*z,
  viewBox:floor===1?"3 31 354 298":plan.closed?"4 59 352 242":"0 65 360 230"
 };
}

export const wingInk=wing=>wing==="A"?"#77decc":wing==="B"?"#edba76":"#e99986";

export function dormDirections(plan,f){
 if(f===1)return plan.shortcuts?
  "ประตูหลังห้องช่างฝั่ง A และครัวฝั่ง B ออกสู่ระเบียงข้างอาคาร ใช้วนกลับไปหาบันไดได้ทั้งสองฝั่ง":
  "ออกทางประตูหน้าผ่านล็อบบี้ทางใต้ หรือผ่านลานกลางไปยังรั้วหลังทางเหนือ";
 if(f===4)return "บันไดหนีไฟ C อยู่ทางตะวันออก เดินตามชานเหล็กไปทางเหนือเพื่อไปที่ประตูหนีไฟ";
 if(plan.shortcuts)return f===2?
  "ทางลัดข้างห้อง 203 และ 209 เชื่อมทางเดินรอบลานกลางกับระเบียงด้านนอกทั้งสองปีก":
  "ใช้ทางข้างห้อง 304 ลัดจากปีก A ออกสู่ระเบียงด้านนอก ลงชั้นล่างได้ที่บันได A และ B";
 return "บันได A อยู่ฝั่งตะวันตก บันได B อยู่ฝั่งตะวันออก ทางขึ้นบันได C ต้องปลดกลอนก่อน";
}

export function drawDormFloor(svg,plan,f,{X,Z,scale},scope,states){
 const rect=({x,z,w,d},fill,attrs={})=>svg("rect",{x:X(x-w/2),y:Z(z-d/2),width:w*scale,height:d*scale,fill,...attrs});
 const path=(d,stroke,width=1)=>svg("path",{d,stroke,"stroke-width":width,"stroke-linecap":"round","stroke-linejoin":"round",fill:"none"});
 const label=(x,z,text,cls="")=>svg("text",{x:X(x),y:Z(z)+3,class:"dormLabel "+cls},text);
 if(f===1)rect({x:0,z:0,w:60,d:48},"#162525");
 else if(!plan.closed)rect({x:25.4,z:9.5,w:4.8,d:12},"#413635");
 rect({x:0,z:0,w:46,d:32},"#203837");
 for(const side of [-1,1])rect({x:side*14.5,z:0,w:17,d:32},side<0?"#204340":"#3b392e");
 rect({x:0,z:0,w:12,d:16},f===1?"#294c3c":"#091818",{stroke:"#47756b","stroke-width":.75});
 for(const r of plan.rooms)rect(r,r.id===312?"#603638":typeof r.id==="number"?"#122625":"#162e2d");
 for(const r of plan.closed??[]){
  rect(r,"#30292b");
  const w=r.w*scale/2-2,h=r.d*scale/2-2,x=X(r.x),y=Z(r.z);
  path("M"+(x-w)+" "+(y-h)+"L"+(x+w)+" "+(y+h)+"M"+(x-w)+" "+(y+h)+"L"+(x+w)+" "+(y-h),"#78554b",.95);
 }
 // Distinctive landmarks in the yard and on the roof make orientation
 // possible without putting every small piece of furniture on the plan.
 for(const p of plan.props){
  if(["car","booth","bike","motor","bench"].includes(p.kind))rect(p,"#36504c",{rx:1.3,stroke:"#56716b","stroke-width":.55});
  if(["tank","well","tree"].includes(p.kind))svg("circle",{cx:X(p.x),cy:Z(p.z),r:p.w*scale*.49,fill:"#172e2c",stroke:"#668c80","stroke-width":1.2});
 }
 for(const w of plan.walls){
  if(["bath-door","bathroom","stall","stall-door"].includes(w.kind))continue;
  rect(w,w.lockedRoom||w.closedFlight?"#bf785b":w.kind==="banister"||w.kind==="rail"?"#668b82":"#a5bfb3");
 }
 for(const s of flights){
  if(plan.closed&&s.id==="C")continue;
  const ink=wingInk(s.id);
  rect({x:s.x,z:s.z-run/2,w:s.w,d:run},"#122120",{stroke:ink,"stroke-width":.95,rx:1});
  for(const n of [1,2,3,7,8,9]){
   const y=Z(s.z-n*run/10);
   path("M"+X(s.x-s.w*.31)+" "+y+"H"+X(s.x+s.w*.31),ink,.75);
  }
  label(s.x,s.z-run/2,s.id,"stairLetter");
 }
 for(const r of plan.rooms){
  const number=typeof r.id==="number";
  const name=r.id==="ทางขึ้นดาดฟ้า"&&plan.closed?"โถงชั้น 3":r.id;
  label(r.x,r.z,String(name),number?"roomNumber":"roomName");
 }
 for(const q of plan.shortcuts??[]){
  const ink=wingInk(q.wing),x=X(q.x),y=Z(q.z),r=q.w*scale/2-1;
  rect(q,"#0d2323",{stroke:ink,"stroke-width":.8,rx:1.2});
  path("M"+(x-r+1)+" "+y+"H"+(x+r-1),ink,1.25);
  for(const k of [-1,1])path("M"+(x+k*(r-1))+" "+y+"l"+(-k*2.45)+" -2.3m"+(k*2.45)+" 2.3l"+(-k*2.45)+" 2.3",ink,1.3);
 }
 for(const q of plan.props.filter(q=>q.kind==="gate")){
  rect(q,"#83ddab",{stroke:"#83ddab","stroke-width":1.4});
  label(q.x-(f===4?4.8:6),q.z+(f===4?-.95:-Math.sign(q.z)*1.28),q.id,"gateName");
 }
 chaseSvg(svg,scope,f,states,{X,Y:Z,scale});
 label(0,f===1?5:0,f===1?"ลานกลาง":"ช่องเปิด","planWing");
 label(f===1?-26:plan.closed?-21:-25,f===1?-21:plan.closed?13:-14,"↑ N","planWing");
}
