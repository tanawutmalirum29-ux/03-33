// Wall finishes, sealed glazing and overhead wayfinding. Furniture is
// always emitted separately from the collision plan, never by this pass.
import {routes} from "./hospital-inpatients.js";
const pi=Math.PI,both=[-1,1],steel=0x789194,ink=0x26383e,bone=0xc7ccbd,brass=0xb58648;
export const zoneColors={
  theatre:{sign:"#174f50",light:0x8fd3bc,trim:0x35887c,floor:0x99b7ae},
  critical:{sign:"#1d5068",light:0x9bc9d7,trim:0x457d96,floor:0xb3cace},
  recovery:{sign:"#315969",light:0xafcbbf,trim:0x7495aa,floor:0xbac6c3},
  ward:{sign:"#254565",light:0xa5c5c9,trim:0x648797,floor:0xc9d4c8},
  private:{sign:"#5b4043",light:0xdac291,trim:0x99775b,floor:0xdcc9a7},
  mental:{sign:"#553851",light:0xc4b29f,trim:0x8c667e,floor:0xd1c5b5},
  isolation:{sign:"#713d20",light:0xe0b571,trim:0xb68042,floor:0xd1c5a2},
  control:{sign:"#313f49",light:0x87a9a4,trim:0x515f6c,floor:0x91a3a9},
  staff:{sign:"#32554d",light:0xbec19e,trim:0x608b78,floor:0xcbd1c3},
  clean:{sign:"#24574c",light:0x9cbfb8,trim:0x498182,floor:0xb5ccc2},
  wash:{sign:"#1e4a60",light:0x90afba,trim:0x547889,floor:0xc3ccd4}
};
export function finishInpatient({box},r,plan,plate){
  const {x,z,dir,w,d,front,zone,id,name}=r,{trim,floor,sign}=zoneColors[zone];
  const rear=z+dir*d/2,inner=dir>0?pi:0;
  const local=(u,y,v,a,h,c,color,mat="plain",angle=0)=>box(x+u,y,z+v*dir,a,h,c,mat,color,angle);
  local(0,.005,0,w-.26,.01,d-.26,floor,"tile");
  local(0,.018,.26-d/2,1.44,.01,.24,trim);
  for(const s of both){
    local(s*(w/2-.221),.014,0,.07,.007,d-.38,trim);
    if(r.doors.some(k=>k==="F2-043-door-1")&&s===Math.sign(-32.5-x))continue;
    // High dado kept above the grilles and any furniture.
    local(s*(w/2-.099),2.434,0,.027,.267,d-.23,trim,"plaster");
    local(s*(w/2-.104),2.627,0,.031,.037,d-.23,steel);
  }
  // Colour-coded return signs use the centre of the real opening.
  const leaf=plan.doors.find(q=>q.roomCode===r.code&&Math.abs(q.z-rear)<.01);
  if(leaf){
    const text=zone==="isolation"?"ถอดชุด • ส่งคืน":zone==="mental"?"เจ้าหน้าที่":zone==="wash"?"ทางออก":"ทางบริการ";
    box(leaf.x,2.68,rear,1.66,.389,.232,"plain",ink);
    plate(text,leaf.x,2.68,rear-dir*.124,1.62,.36,inner,sign);
    plate(r.code,leaf.x,2.68,rear+dir*.124,1.62,.36,pi-inner,sign);
    box(leaf.x,.019,rear-dir*.33,1.41,.01,.122,"plain",trim);
  }
  const signAt=(text,u,y,width)=>plate(text,x+u,y,rear-dir*.127,width,.387,inner,sign);
  if(r.style==="nurse"){
    // Bed map on the internal wall, clear of the service entrance.
    signAt(dir>0?"211 – 220  •  CALL":"201 – 210  •  CALL",-1.44,2.69,2.38);
    local(-1.44,1.942,d/2-.112,2.34,.96,.038,bone);
    for(let j=0;j<10;j++)local(-2.28+(j%5)*.42,1.754+Math.floor(j/5)*.366,d/2-.145,.329,.259,.036,j===id%10?brass:trim);
  }
  if(zone==="wash")signAt("ห้องน้ำ  /  WC",0,2.573,1.736);
  if(name==="VIP 3"||name==="VIP 4"){
    const side=name==="VIP 3"?-1:1;
    plate("ห้องครอบครัว",x+side*(w/2-.14),2.711,z,1.68,.349,-side*pi/2,sign);
  }
  if(zone==="control")signAt("บันทึกเวร   •   REC",0,2.63,2.42);
  if(zone==="clean")signAt(id===55?"ล้าง  /  นึ่ง":id===56?"ชุดทำแผล   •   IV":"ผ้าสะอาด",-.67,2.64,2.19);
  if(zone==="isolation")plate("แยกโรค • สวมชุด",x,2.761,front+dir*.145,1.89,.354,pi-inner,sign);
  if(r.style==="surgery"){
    signAt(["ผ่าตัดฉุกเฉิน","ส่องกล้อง","หัวใจ","กระดูก"][[1,8,9,10].indexOf(id)],-1.57,2.65,2.11);
  }
  if(name.startsWith("วอร์ด")){
    // The outer wall is 2.5 m beyond the ward. No transparent holes or
    // glass-break spots: the high borrowed light faces a service gallery.
    const u=-1.72;
    local(u,2.394,d/2-.11,2.24,1.19,.044,ink);
    for(const s of both)local(u+s*.527,2.394,d/2-.142,.998,1.033,.028,0x64808a,"plaster");
    for(let j=0;j<4;j++)local(u,2.008+j*.231,d/2-.177,2.16,.055,.045,steel);
    const face=dir*39.83;
    box(x,2.152,face,4.93,2.28,.046,"plain",ink);
    for(let j=-1;j<=1;j++){
      box(x+j*1.57,2.154,face-dir*.039,1.49,2.131,.029,"plaster",j===0?0x406377:0x516f77);
      for(let k=0;k<3;k++)box(x+j*1.57-.52+k*.36,2.661,face-dir*.065,.026,.44+k*.251,.016,"plain",steel);
    }
    box(x,1.061,face-dir*.113,4.93,.112,.248,"plain",bone);
    // Outward room number and a dim call pilot. Only 201–203 have
    // interactive bedside buttons on the physical headboard.
    plate(name.slice(-3),x-1.608,1.739,front-dir*.118,.93,.542,pi-inner,sign);
    box(x-1.608,2.129,front-dir*.141,.31,.116,.121,"neon",r.bedsideBell?brass:steel);
  }
  if(zone==="critical"||zone==="ward"||zone==="recovery"){
    // Oxygen/vacuum trunking and the suspended privacy rail. The drop
    // and its runners stop above head height, clear of the open floor.
    for(const bed of plan.props.filter(q=>q.roomName===name&&q.kind==="bed")){
      const u=bed.x-x,span=zone==="critical"?2.12:1.53;
      local(u,3.239,0,.054,.056,3.11,steel);
      for(const s of both)local(u,3.72,s*1.49,.036,.949,.038,steel);
      local(u,3.216,-1.494,span,.055,.058,steel);
      for(let j=0;j<5;j++)local(u-.53+j*.091,2.86,-1.49,.104,.697,.08,j%2?trim:bone,"plaster",j%2?-.5:.5);
      if(name.startsWith("วอร์ด")){
        local(-w/2+.126,1.527,.49,.074,.272,1.73,bone);
        for(let j=0;j<4;j++)local(-w/2+.187,1.543,.06+j*.245,.065,.117,.138,[brass,trim,steel,ink][j]);
      }
    }
  }
  if(zone==="mental"||zone==="private"&&r.doors.length===1){
    // Timber picture rail, fading two-tone landscape and missing frames.
    const s=id%2?1:-1;
    local(s*(w/2-.135),1.83,.26,.077,.962,1.41,ink);
    for(let j=0;j<3;j++)local(s*(w/2-.18),1.571+j*.26,.26,.025,.265,1.246,[trim,steel,bone][j]);
  }
  // Dry stains, scattered patient cards and strips of missing enamel.
  const u=((id*13)%9-4)*.293;
  for(let j=0;j<1+id%3;j++){
    const v=-.76+j*.243;
    local(u+j*.19,.017+j*.002,v,.20,.003,.288,j===1?0x8c6c53:0xb7b497,"plain",.74*id+j);
  }
  const side=id%2?1:-1;
  for(let j=0;j<3;j++)local(side*(w/2-.094),2.909+j*.127,(id%3-1)*.61+j*.169,
    .014,.183,.29+j*.36,j===1?0x83837a:0x6e7976,"plaster");
}
export function finishInpatientRoutes({box},plate){
  // A line is paint on the floor, not a trigger, speed boost or AI edge.
  for(const [j,{points,color}] of routes.entries())for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i];
    box((x+u)/2,.025+j*.0007,(z+v)/2,Math.hypot(x-u,z-v),.003,.091,"plain",parseInt(color.slice(1),16),-Math.atan2(v-z,u-x));
  }
  function board(x,z,rot,front,back,col){
    const s=Math.sin(rot),c=Math.cos(rot);
    box(x,3.036,z,3.27,.602,.092,"plain",ink,rot);
    for(const k of both){
      box(x+k*c*1.247,3.751,z-k*s*1.247,.041,.842,.041,"plain",steel);
      plate(k>0?front:back,x+k*s*.054,3.037,z+k*c*.054,3.194,.547,k>0?rot:rot+pi,col);
    }
  }
  const {critical,theatre,ward,mental,isolation,wash}=zoneColors;
  // Mark both approaches to the isolated observation annex. Its party
  // wall is sealed all the way to the mental health wing.
  plate("เขตแยกโรค 4",-17.94,2.13,2.49,1.922,.372,pi,isolation.sign);
  plate("จิตเวช 1–4",-21.166,2.13,2.49,2.107,.372,pi,mental.sign);
  board(12.46,0,0,"↑ ICU    •    ← ผ่าตัด","↑ ลิฟต์ขนเตียง",critical.sign);
  board(-12.69,0,pi/2,"← จิตเวช   /   VIP →","← VIP   /   จิตเวช →",mental.sign);
  board(26,0,pi/2,"← สุขา  /  แยกโรค →","← แยกโรค  /  สุขา →",wash.sign);
  plate("← ผ่าตัด 1–4    •    ICU →",-11.7,2.49,-10.878,2.83,.48,0,theatre.sign);
  plate("← พักฟื้น    •    เขตแยกโรค →",33.69,2.73,-10.878,2.79,.48,0,isolation.sign);
  for(const k of both){
    const range=k<0?"201–210":"211–220",z=k<0?-25:28.36;
    board(0,z,0,"วอร์ด "+range,"วอร์ด "+range,ward.sign);
    for(const s of both){
      const letter=k<0?(s<0?"C":"D"):(s<0?"A":"B");
      const center=k>0?"ลิฟต์":"ICU",outer="บันได "+letter;
      board(32*s,k<0?-22.8:22.04,pi/2,s<0?outer:center,s<0?center:outer,ward.sign);
    }
    for(let i=-4;i<=4;i++)box(i*9,3.96,1.981*k,8.96,.097,.111,"plain",steel);
  }
}
