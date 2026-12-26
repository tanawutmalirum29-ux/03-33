import * as T from "three";
import {parkingZone} from "./hospital-basement.js";

const pi=Math.PI,both=[-1,1],dark=0x233537,steel=0x92a5a2,cream=0xd6d7be,amber=0xe6ad45,
  red=0xa73b2d,blue=0x42798d,teal=0x438275;
const departments=[
  ["ไฟแรงสูง",amber,"MDB  ·  01","วงจรลิฟต์"],
  ["เครื่องกำเนิดไฟ",amber,"DIESEL  01","ระบายความร้อน"],
  ["คลังช่าง",amber,"อะไหล่","เครื่องมือ"],
  ["เตรียมรถกู้ชีพ",red,"เปลฉุกเฉิน","ออกซิเจน"],
  ["เวรยาม",0x947253,"บันทึกเวร","กุญแจ"],
  ["ระบบประปา",blue,"ปั๊มหลัก","น้ำสำรอง"],
  ["ชันสูตร",teal,"เปลรับส่ง","เครื่องมือปลอดเชื้อ"],
  ["ห้องเย็น",0x677e92,"ทะเบียน","ควบคุมอุณหภูมิ"],
  ["ซักรีด",0x52a5ae,"รับผ้าเปื้อน","อบ · จ่ายผ้าสะอาด"],
  ["คลังไฟฟ้า",amber,"สายไฟ","ฟิวส์ · อะไหล่"],
  ["เวชภัณฑ์",0x5f9e7c,"รับสินค้า","ผ้าพันแผล"],
  ["อุปกรณ์เคลื่อนย้าย",blue,"รถเข็น","เปลพับ · ไม้ค้ำ"],
  ["บำรุงรักษา",0x58949c,"ล้างอุปกรณ์","น้ำยาทำความสะอาด"],
  ["BIOHAZARD",red,"ฆ่าเชื้อ","แยกขยะติดเชื้อ"],
  ["ชาย  ·  MEN",blue,"สุขา","ล้างมือ"],
  ["หญิง  ·  WOMEN",0x986265,"สุขา","ล้างมือ"]
];
const zones={A:["#97672f",0xd4a053],B:["#9c453e",0xbf5849],C:["#327061",0x569886],D:["#345a75",0x5688a4]};
const bg=color=>"#"+color.toString(16).padStart(6,"0");
const facing=dir=>dir>0?pi:0;

// Paint and wall fittings live in the floor's existing static material
// batches. Only machine bodies and their small parts use the detail LOD.
export function finishDepartment(b,r,plan,plate){
  const {box,part,wire}=b,{x,z,w,d,dir,front,id,code}=r;
  const [label,color,left,right]=departments[id],back=z+dir*d/2;
  const props=plan.props.filter(p=>p.roomName===r.name);
  const fixture=model=>props.find(p=>p.model===model);
  const wet=[5,6,7,8,12,13,14,15].includes(id);
  const wallSign=(text,u,y,W=1.76,H=.43,col=color)=>{
    box(x+u,y,back-dir*.112,W+.06,H+.061,.05,"plain",dark);
    plate(text,x+u,y,back-dir*.145,W,H,facing(dir),bg(col),0.299*((col>>16)&255)+.587*((col>>8)&255)+.114*(col&255)>140?"#192825":"#fff3d6");
  };
  const drain=(u,v)=>{
    box(x+u,.025,z+v*dir,.57,.016,.36,"plain",steel);
    for(let i=-3;i<=3;i++)box(x+u+i*.067,.036,z+v*dir,.034,.008,.29,"plain",dark);
  };
  const floorColor=({6:0xafc9be,7:0xa0b2b6,8:0xc6d9c6,13:0xc5a797,14:0x9cb3b4,15:0xcfb8aa})[id];
  if(wet)box(x,.005,z,w-.19,.01,d-.19,"tile",floorColor??0x95aba4);
  for(const s of both){
    const sx=x+s*(w*.5-.104);
    box(sx,.57,z,.032,.92,d-.18,wet?"tile":"plaster",color);
    box(sx,1.055,z,.049,.065,d-.18,"plain",dark);
    box(sx,2.49,z,.052,.115,d-.18,"plain",color);
    if(wet)box(sx,1.75,z,.025,1.32,d-.18,"tile",floorColor??0xc3cebe);
    const u=s*(w*.5-.27);
    box(x+u,.015,z,.065,.009,d-.33,"plain",color);
    plate(s>0?right:left,sx-.045*s,2.81,z,2.23,.49,-s*pi/2,"#284340","#efeace");
  }
  for(const p of props){
    // Contact shading below cabinets. Keep the space below beds and
    // open carts unobscured. No second shadow pass on mobile.
    if(p.kind==="unit"||p.kind==="shelf"){
      box(p.x,.012,p.z,p.w+.099,.006,p.d+.092,"plain",wet?0x617875:0x494b46);
    }
  }
  box(x,.018,front+dir*.21,1.48,.009,.215,"plain",color);
  plate(code+"  ·  "+label,x,2.76,front+dir*.132,2.39,.62,facing(-dir),"#273f40");
  const twin=r.links.length>1;
  if(twin){
    plate(code+" · บริการ",x,2.78,back+dir*.11,2.36,.56,facing(-dir));
    wallSign(label,-dir*w*.27,2.68,2.23,.55);
    wallSign("ทางส่งของ",dir*w*.27,2.68,2.23,.55,0x37655f);
  }else wallSign(label,0,2.68,2.24,.51);
  if(id===0||id===1||id===5){
    // Standing strip on the aisle side of each operable console.
    const q=r.station;
    box(q.x,.021,q.z,2.41,.012,1.22,"plain",dark);
    for(const s of both)box(x+s*1.13,.032,q.z,.055,.009,1.16,"plain",amber);
    for(let i=0;i<11;i++)box(x-1+i*.2,.033,q.z-dir*.48,.083,.009,.216,"plain",amber,.56);
    // Riser and attached service run from the machine to the panel.
    const run=back-dir*1.025;
    for(const s of both){
      const sx=x+s*.887;
      box(sx,2.73,run,.069,1.68,.074,"plain",id===5?blue:dark);
      box(sx,3.53,(z+run)/2,.081,.083,Math.abs(z-run)+.1,"plain",id===5?blue:dark);
      box(sx,3.74,z,.057,.44,.062,"plain",steel);
    }
    if(id===1){
      const q=fixture("fuel");
      box(q.x,2.77,q.z-dir*.3,.142,1.41,.141,"plain",0x915637);
      box(q.x,3.46,(q.z-dir*.3+z+dir*1.04)/2,.148,.16,Math.abs(q.z-dir*.3-z-dir*1.04),"plain",0x915637);
    }
    if(id===0){
      for(const s of both){
        const u=x+s*4.42;
        for(const k of both)box(u+k*.21,3.57,z,.071,.165,d-.24,"plain",steel);
        for(let i=0;i<8;i++)box(u,3.78,z-3.5+i,.51,.41,.04,"plain",dark);
        const v=z-dir*2.52;
        wire([[u,3.52,v],[u,3.01,v],[u-s*.34,2.67,v+.33*dir],[u-s*.44,2.58,v+.68*dir]],.047,dark);
      }
      box(x,3.53,z,8.98,.106,.26,"plain",steel);
      for(const k of both)box(x,3.60,z+k*.075,8.71,.066,.055,"plain",k>0?red:dark);
    }else{
      const pipe=(x1,x2,v,y,col)=>box((x1+x2)/2,y,v,Math.abs(x1-x2)+.15,.17,.17,"plain",col);
      if(id===1){
        const q=fixture("diesel"),v=q.z+dir*1.2;
        pipe(x-w/2+.1,q.x,v,3.44,dark);
        pipe(x+.89,x+5.97,z,3.54,blue);
        for(const k of both)box(x+5.94,3.54,z+k*.66,.18,.17,1.42,"plain",blue);
        for(const s of both)box(q.x+s*1.46,.009,q.z,.069,.014,q.d+.48,"plain",amber);
        box(q.x,3.71,v,.45,.51,.44,"plain",steel);
      }else{
        const q=fixture("pump"),t=fixture("reservoir"),v=q.z+dir*.76;
        pipe(q.x+dir*.32,t.x,v,3.52,blue);
        box(t.x,3.52,(v+t.z)/2,.18,.17,Math.abs(v-t.z)+.13,"plain",blue);
        // Wall-mounted hydraulic schematic, with inlet and outlet branches.
        const sx=x-4.83;
        box(sx,1.86,z,.083,1.32,2.46,"plain",cream);
        for(const k of both){
          box(sx+.047,1.86+k*.34,z,.024,.041,1.95,"plain",k>0?blue:red);
          box(sx+.052,1.86,z+k*.83,.026,.70,.047,"plain",teal);
          box(sx+.063,1.86,z+k*.83,.026,.25,.33,"plain",k>0?teal:red);
        }
        drain(-.75,-.94);
      }
    }
  }
  if(id===3){
    wallSign("B15  ·  รถกู้ชีพ",0,3.34,2.76,.46,red);
    box(x,3.39,front,2.67,.52,.23,"plain",dark);
    // From the prep room the ambulance lies to the west (left facing north).
    plate("←  รถกู้ชีพ  B15",x,3.39,front+dir*.125,2.6,.44,0,"#843c34");
  }
  if(id===6){
    drain(-.95,-1.53);box(x,3.39,front,2.52,.52,.23,"plain",dark);
    plate("←  008  เก็บศพ",x,3.39,front+dir*.133,2.36,.44,pi,"#315957");
  }
  if(id===7){
    for(const [i,q] of props.filter(p=>p.model==="coldBank").entries()){
      plate("2 – 4 °C",q.x-.648,2.395,q.z-.58,.89,.166,-pi/2,"#203639");
      for(let row=0;row<3;row++)for(let k=0;k<2;k++){
        const no=1+i*6+row*2+k;
        plate(String(no).padStart(2,"0"),q.x-.664,.55+row*.76,q.z+(k?1:-1)*.57-.28,.29,.135,-pi/2,"#494e4a");
      }
    }
    for(const k of both)box(x+2.37+k*.34,.019,z+2.59,.065,.012,4.22,"plain",steel);
    drain(.8,-1.7);
  }
  if(id===8){
    for(const s of both){
      box(x+s*4.105,3.93,z,.85,.093,4.09,"plain",dark);
      box(x+s*3.32,.019,z,.085,.015,5.36,"plain",s<0?red:teal);
      wallSign(s<0?"น้ำยาซัก":"ผ้าสะอาด",s*3.3,2.94);
    }
    drain(-2.81,.36);drain(2.84,1.97);
  }
  if(id===13){
    for(const [i,text] of ["ติดเชื้อ","ของมีคม","ปิดผนึก"].entries())
      plate(text,x+2.84,1.87,z-2.6+i*1.62,1.22,.39,-pi/2,"#872e21");
    for(const s of both)box(x+s*1.13,.023,z,.084,.016,d-.44,"plain",red);
    wallSign("BIOHAZARD",0,1.93,1.57,.405,amber);
    drain(.51,.98);
  }
  if(id===12||id>=14){
    drain(-.27,1.53);
    box(x, .27,back-dir*.191,2.41,.07,.077,"plain",steel);
    for(const p of props.filter(p=>p.model==="porcelain"||p.model==="urinal")){
      box(x+2.84,1.04,p.z,.062,2.04,.057,"plain",steel);
      box(x+2.84,2.07,p.z,.062,.092,.18,"plain",steel);
    }
  }
}

// The crossing follows the car-free centre gap and connects the service
// corridor, bed lifts and crew room. Kerbs here are flush painted borders.
export function finishGarage(b,plan,plate){
  const {box,part}=b;
  const paint=(x,z,w,d,col,angle=0,y=.014)=>
    part(new T.PlaneGeometry(w,d),x,y,z,"plain",col,angle,0,-pi/2);
  const floorText=(text,x,z,w,d,angle,col="#454941",ink="#e2dabc")=>
    plate(text,x,.029,z,w,d,angle,col,ink,-pi/2);
  const board=(text,x,z,width,angle=0,bg="#304d49",y=2.95)=>{
    const h=.58;
    box(x,y,z,width+.094,h+.082,.085,"plain",dark,angle);
    plate(text,x+.052*Math.sin(angle),y,z+.052*Math.cos(angle),width,h,angle,bg);
    for(const s of both)box(x+s*width*.38*Math.cos(angle),(4+y+h/2)/2,z-s*width*.38*Math.sin(angle),.046,4-y-h/2,.052,"plain",steel);
  };
  for(const bay of plan.bays){
    const {x,z,code,zone,ambulance}=bay,s=Math.sign(z);
    const [bg,color]=zones[zone];
    // One stripe per shared boundary, including the outer end of each row.
    const k=Math.sign(x);
    paint(x-1.325*k,z,.072,5.13,ambulance?red:cream);
    if(Math.abs(x)>37)paint(x+1.325*k,z,.072,5.13,cream);
    paint(x,z+s*2.53,2.58,.094,ambulance?red:color);
    floorText(code,x,z-s*2.91,1.18,.55,s<0?0:pi,bg);
    if(ambulance){
      for(const t of both)paint(x+t*1.265,z,.12,5.27,red,0,.022);
      board("รถกู้ชีพ  ·  B15",x,z-2.13,3.41,pi,"#863f37",3.13);
      board("กู้ชีพ  004  →",x,z+2.32,3.1,0,"#863f37",3.13);
      paint(x,z+2.88,2.43,.59,red);paint(x,z+2.88,.48,.144,cream,0,.022);paint(x,z+2.88,.14,.45,cream,0,.022);
    }
  }
  const path=0x3e827a;
  for(const [cx,cz,w,d] of [[0,-25.55,76,1.61],[0,28.22,76,1.61],[0,1.34,1.61,53.77],
    [-15,27.03,1.6,1.19],[15,27.03,1.6,1.19]]){
    const along=w>d;
    for(const s of both){
      paint(cx+(along?0:s*.74),cz+(along?s*.74:0),along?w:.13,along?.13:d,path,0,.019);
      paint(cx+(along?0:s*.89),cz+(along?s*.89:0),along?w:.036,along?.036:d,cream,0,.021);
    }
  }
  for(const s of both){
    // Branch to the call buttons along the clear side of each lift block.
    for(const k of both)paint(10.04*s+k*.57,25.31,.075,5.41,path);
    paint(13.55*s,22.84,7.1,.11,path);
    for(let i=0;i<7;i++)paint(s*(9.98+i*.52),-25.55,.29,1.33,0x9eafa2);
    for(let i=-2;i<=2;i++)paint(.48*i,11.8*s,.28,2.54,0x9eafa2);
    for(let i=-2;i<=2;i++)paint(.48*i,0,.28,2.89,0x9eafa2);
    const x=s*39.99;
    for(const k of both)paint(x+.71*k,0,.112,38.98,path);
    for(const z of [-15,0,15])floorText("WALK",x,z,1.22,.52,s*pi/2);
    for(const z of [-11.8,11.8]){
      // Leave the pillars unpainted by the lane arrows.
      for(const u of [9.86,17.9,25.91,33.95]){
        const way=Math.sign(z);
        paint(s*u,z,2.07,.24,cream);
        for(const k of both)paint(s*u+.7*way,z+k*.344,.99,.181,cream,way*k*.78);
      }
    }
    for(const u of [7,22,34])for(const z of [-1.18,1.18]){
      const k=Math.sign(z);
      paint(s*u,z,2.11,.18,cream);
      for(const t of both)paint(s*u+.77*k,z+t*.31,.95,.151,cream,k*t*.76);
    }
    for(const z of [-17,17]){
      const zone=parkingZone(s,z);
      board(zone+"  ·  01–28",s*39.98,z,2.9,-s*pi/2,zones[zone][0]);
    }
    const stair=s<0?"C":"D",front=s<0?"A":"B";
    board(s<0?"←  บันได "+stair+"   001–003":"006–009   บันได "+stair+"  →",s*22,-24.29,5.13);
    board(s<0?"010–014   บันได "+front+"  →":"←  บันได "+front+"   004–005 · 015–016",s*26,26.88,5.35,pi);
    board("ลิฟต์  ·  LIFT",s*15,21.35,3.65,pi,"#405769");
    board(s<0?"←  ทางลาดตะวันตก":"ทางลาดตะวันออก  →",s*44,-11.8,4.13);
    board("เข้าลาน  ·  B1",s*51,-16.42,3.4,s*pi/2,"#315c52");
    board("ทางลาด  ·  1F",s*56,-14.62,3.72,pi,"#80542d");
    board("ออกลาน  ·  1F",s*48,-17.02,3.4,-s*pi/2,"#835635");
    // Convex, orange-rimmed corner mirror on a ceiling bracket.
    for(const z of [-18.8,18.8]){
      const xx=s*40.08;
      box(xx,3.45,z,.056,1.067,.057,"plain",steel);
      const angle=-s*pi/2+Math.sign(z)*s*.54;
      part(new T.CylinderGeometry(.52,.50,.15,16),xx,2.61,z,"plain",0xc96933,angle,0,pi/2);
      part(new T.SphereGeometry(1,14,8).scale(.462,.462,.15),xx,2.61,z,"plain",0x94b7b4,angle);
    }
  }
  board("←  ระบบอาคาร  ·  ชันสูตร  →",0,-22.51,5.05);
  board("←  ลิฟต์ขนเตียง   ·   คลัง  →",0,21.32,5.31,pi);
  board("EXIT  ·  ทางออก",0,31.65,3.68,pi,"#245c4b");
  board("←  007  ชันสูตร   ·   008  ห้องเย็น  →",16,-27.36,5.68);
  for(const s of both){
    paint(16.5,-26.9+s*.51,13,.066,teal);
    paint(10+s*.51,-27.94,.066,2.04,teal);
    paint(23+s*.51,-27.39,.066,1.15,teal);
  }
  // Connect the crew entrance to B15 outside the lift slab.
  for(const s of both){
    paint(5.01+s*.40,24.03,.059,8.32,red);
    paint(16,28.31+s*.39,22,.059,red);
    paint(27+s*.40,28.9,.059,1.2,red);
  }
  for(const p of plan.props.filter(q=>q.kind==="pillar")){
    const zone=parkingZone(p.x,p.z),[bg,col]=zones[zone];
    box(p.x,2.01,p.z,.62,1.22,.62,"plain",col);
    for(const s of both)plate(zone,p.x,2.06,p.z+s*.318,.52,.52,s<0?pi:0,bg);
    box(p.x,3.77,p.z,1.05,.46,1.05,"plaster",steel);
    for(const s of both)plate(zone,p.x+s*.318,2.06,p.z,.52,.57,s*pi/2,bg);
    box(p.x,2.94,p.z,.616,.13,.616,"neon",0xcb6937);
  }
  // Sprinkler branches, duct hangers, cable ladders and emergency fittings.
  for(const z of [-11.8,11.8]){
    for(let x=-42;x<=42;x+=7){
      const sz=z+.7;
      box(x,3.76,z,1.19,.486,.28,"plain",steel);
      box(x,3.28,sz,.053,.27,.055,"plain",red);
      part(new T.CylinderGeometry(.059,.111,.078,8),x,3.13,sz,"plain",steel);
      box(x,3.123,sz,.055,.097,.054,"plain",red);
    }
    box(0,3.73,z-1.61,88,.081,.46,"plain",dark);
    for(const s of both)box(0,3.81,z-1.61+s*.21,88,.125,.061,"plain",steel);
    for(let x=-43;x<44;x+=3.8)box(x,3.89,z-1.61,.046,.21,.6,"plain",steel);
  }
  // Patches of damp at downpipes, paired worn tyre marks on bends.
  for(const s of both){
    for(const z of [-30,-14,6,31]){
      const x=s*49.81;
      for(let i=0;i<7;i++){
        const h=.63+Math.abs(Math.sin(z+i*4.45))*2;
        box(x,h*.5,z+i*.206,.042,h,.22,"plaster",i%2?0x847d68:0x777664);
      }
      part(new T.CylinderGeometry(.092,.092,3.96,8),x-s*.074,1.98,z+.39,"plain",steel);
    }
    for(const k of both){
      const x=s*34+k*.83;
      for(let j=0;j<6;j++)paint(x+j*s*.54,-6.84+j*.82,.136,1.16,0x50504b,s*(.22+j*.123),.007);
    }
  }
  // Grounded track and drive at the authoritative steel shutter.
  box(0,3.51,39.77,5.69,.38,.41,"plain",steel);
  part(new T.CylinderGeometry(.201,.201,1.09,12),1.84,3.5,39.48,"plain",teal,0,pi/2);
  for(let i=0;i<7;i++)box(1.49+i*.112,3.5,39.48,.037,.42,.42,"plain",dark);
  box(2.41,3.5,39.46,.23,.46,.4,"plain",amber);
  for(const s of both)box(s*2.61,1.7,39.81,.12,3.39,.16,"plain",steel);
  box(0,.009,39.76,5.17,.018,.19,"plain",steel);
  floorText("EXIT",0,35.12,1.78,.68,pi,"#386652");
  for(const q of plan.ports.filter(p=>p.core)){
    const {x,z,dir,id}=q.core;
    plate("B1  ·  "+id,x,3.23,z+dir*6.887,1.66,.54,facing(dir),"#365345");
    for(const s of both){
      for(let j=0;j<4;j++){
        const y=(s<0?j:4-j)*.5;
        box(x+s*2.55,y+.46,z+dir*j,.043,.923,.045,"plain",steel);
      }
    }
    box(x,3.91,z+dir*6.91,2.09,.129,.19,"plain",dark);
  }
}
