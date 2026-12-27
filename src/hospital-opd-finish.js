import {exteriorLamps} from "./hospital-lighting.js";
import {outpatientPaths as paths} from "./hospital-outpatients.js";
import * as T from "three";
const slate=0x495b61,chrome=0xc2d0cb,pi=Math.PI,both=[-1,1],steel=0x819893,dark=0x263536,cream=0xdedcc6,
  red=0xbd4e40,blue=0x427ba2,teal=0x468979,ochre=0xc99245,purple=0x8a7099,
  coal=0x3c4545,amber=0xe7ad50;
const clinics=["รังสีเอกซ์","เวชระเบียน","ธนาคารเลือด","จ่ายยา","ฉุกเฉิน · ER","คัดกรอง",
  "ห้องพักเวร","ตรวจวิเคราะห์","ประชาสัมพันธ์","CT Scan","MRI","ยืนยันตัวอย่าง","ศูนย์อาหาร",
  "งานครัว","คลังยา","เจาะเลือด","กู้ชีพ","สังเกตอาการ","รอตรวจทั่วไป","รอรับรถเข็น","สุขาชาย","สุขาหญิง",
  "เจาะเลือด · รหัสผล","ร้านสะดวกซื้อ","ควบคุมกล้อง","รอตรวจเฉพาะทาง","ลงทะเบียน","สุขาครอบครัว","สุขารถเข็น",
  "โรคทั่วไป","ติดตามผล","ระบบหายใจ","อายุรกรรม","หัวใจ · ECG","กุมารเวช","ระบบประสาท","จักษุ",
  "หู คอ จมูก","กระดูกและข้อ","ผิวหนัง","ติดตามผู้ป่วย","ทำแผล","เย็บแผล","พันแผลและดาม","เครื่องมือช่าง",
  "วงจรประตู","ไฟสำรอง","ผ้าสะอาด","อุปกรณ์กู้ภัย"];
function color(n){
  if([5,17,18,42,43,44].includes(n))return red;
  if([1,10,11].includes(n))return blue;
  if([3,8,12,16,23].includes(n))return purple;
  if([4,15].includes(n))return teal;
  if([6,9,19,20,26,27].includes(n))return ochre;
  if(n>=30&&n<=41)return [0x467a80,0x5e8990,0x5c8373,0x457582,0x97504e,0xc68e47][(n-30)%6];
  if([21,22,28,29].includes(n))return n===22?0x986269:0x536f7c;
  return n>=45?0x936b38:0x546862;
}
const hex=c=>"#"+c.toString(16).padStart(6,"0");
const facing=dir=>dir>0?pi:0;
export const outpatientSign=r=>r.code+" · "+clinics[r.id];

// Painted into the same atlas as the room numbers. Only the authored
// public floor plan appears here, never live actors or item positions.
export function clinicGraphic(ctx,name,w,h,plan){
  if(!name.startsWith("@"))return false;
  ctx.save();ctx.scale(w/200,h/100);
  ctx.fillStyle="#ebe7d1";ctx.strokeStyle="#ebe7d1";ctx.lineWidth=1.7;
  const text=(label,x,y,size)=>{ctx.font="bold "+size+'px "Noto Sans Thai",sans-serif';ctx.textAlign="center";ctx.fillText(label,x,y);};
  if(name==="@map"){
    ctx.strokeRect(10,9,180,82);
    for(const r of plan.rooms){
      ctx.fillStyle=hex(color(r.id+1));
      ctx.fillRect(100+(r.x-r.w/2)*1.77,50+r.z-r.d*.5,(r.w-.44)*1.77,r.d-.42);
    }
    ctx.fillStyle="#fff2d2";text("ER",42,37,7);text("OPD",100,54,8);text("↑",100,88,14);
    for(const x of [26,174])for(const y of [24,73])ctx.fillRect(x,y,4,6);
  }else if(name==="@eye"){
    for(const [i,t] of ["E","F   P","T   O   Z","L   P   E   D","P  E  C  F  D"].entries())
      text(t,100,[30,50,66,79,90][i],26-i*4);
  }else if(name==="@bone"){
    ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(100,17,14,8,0,0,pi*2);ctx.stroke();
    ctx.fillRect(97,26,6,39);
    for(const s of both){
      ctx.beginPath();ctx.moveTo(100,31);ctx.lineTo(100+s*36,29);ctx.lineTo(100+s*52,54);
      ctx.lineTo(100+s*61,64);ctx.stroke();
      ctx.beginPath();ctx.moveTo(100,58);ctx.lineTo(100+s*18,61);ctx.lineTo(100+s*23,90);ctx.stroke();
      for(let i=0;i<4;i++)ctx.fillRect(100+(s<0?-23:0),34+i*5,23,2);
    }
  }else if(name==="@schedule"){
    text("เวร  07–15   /   15–23   /   23–07",100,25,10);
    for(let i=0;i<5;i++)for(let j=0;j<4;j++)ctx.strokeRect(21+j*39,33+i*11,39,11);
    ctx.fillStyle="#b56555";ctx.fillRect(104,69,31,5);
  }
  ctx.restore();return true;
}

// Flat marks use a single pair of triangles. Liners stop at side openings.
export function finishClinic(b,r,plate){
  if(r.style==="lobby")return;
  const {box,part}=b,{x,z,w,d,dir,front,code}=r;
  const n=r.id+1,col=color(n),back=z+dir*d*.5;
  const wet=[3,5,8,12,14,16,17,18,21,22,23,28,29,42,43,44].includes(n);
  const skin=(x,y,z,w,h,angle,c,mat="plain",rx=0)=>part(new T.PlaneGeometry(w,h),x,y,z,mat,c,angle,0,rx);
  const floor=(u,v,W,D,c,y=.012,mat="plain")=>skin(x+u,y,z+dir*v,W,D,0,c,mat,-pi/2);
  const rear=r.service;
  const sign=(label,u,y,W,H,bg=hex(col))=>plate(label,x+u,y,back-dir*.133,W,H,facing(dir),bg,"#fff3df");
  if(wet||[1,4,10,11,13,35].includes(n))
    floor(0,0,w-.19,d-.19,n===35?0xe9d2ac:n===13?0xb8a280:n===22?0xc9b0ae:wet?0xabc2bc:0xa9c0c9,.006,"tile");
  floor(0,-d*.5+.236,1.42,.219,col,.024);
  for(const s of both){
    const sx=x+s*(w*.5-.10),cut=r.links.slice(1).some(q=>Math.abs(q.x-x-s*w/2)<.01);
    const segments=cut?[[-1,(d-1.8)/2],[1,(d-1.8)/2]]:[[0,d]];
    for(const [j,length] of segments){
      const v=z+j*(d+1.8)/4,A=-s*pi/2;
      skin(sx,1.536,v,length-.035,1.14,A,wet?0xb5c8be:0xb0bca8,wet?"tile":"plaster");
      skin(sx-.011*s,1.146,v,length-.032,.157,A,col);
      skin(sx-.012*s,2.123,v,length-.032,.064,A,col);
      skin(sx-.011*s,2.631,v,length-.032,.068,A,col);
    }
    if(!cut&&n>=30&&n<=44)floor(s*(w*.5-.273),0,.072,d-.48,col);
  }
  if(rear){
    plate(code+" · บริการ",rear.x,2.68,back+dir*.11,1.53,.33,dir>0?0:pi,"#374443");
    for(const k of both)floor(rear.x-x+k*.72,d/2-1.41,.074,2.78,col,.027);
  }
  if([1,10,11].includes(n)){
    const magnetic=n===11;
    plate(magnetic?"เขตสนามแม่เหล็ก":"ระวังรังสี",x+2.09,1.66,front-dir*.133,1.837,.571,facing(dir),"#c69238","#291e12");
    for(const s of both)floor(-3.19+s*1.29,0,.071,n===1?3.75:5.14,magnetic?blue:amber);
    box(x-3.19,4.56,z,.908,.47,2.36,"plain",steel);
    if(n===1)box(x-3.81,3.922,z-.55,.238,1.604,.247,"plain",chrome);
  }
  if(n===3){
    for(let j=0;j<3;j++)plate(["A · 01","B · 02","O · 03"][j],x+2.218,.25+j*.637,z-.29,.475,.147,-pi/2,"#4b2023");
    plate("4 °C",x+2.242,2.09,z+.47,.486,.19,-pi/2,"#304449");
  }
  if(n===4){
    plate("รับยา  01–02",x-4.64,2.229,z+3.083,3.97,.364,pi,"#365249");
    for(const s of both)sign(s<0?"ยาภายนอก":"ยารับประทาน",s*5.67,2.944,1.719,.374,"#254b3b");
  }
  if(n===5){
    for(const [i,u] of [-9.96,-6.53,6.03,9.65].entries()){
      floor(u,.045,1.84,3.36,0x79958d,.009);
      box(x+u,3.352,z-.361,1.039,.459,.068,"plain",dark);
      box(x+u,4.158,z-.361,.054,1.257,.056,"plain",steel);
      plate("ER  0"+(i+1),x+u,3.358,z-.317,.998,.417,0,"#873633");
    }
    for(const s of both)floor(s*1.96,-1.87,.105,3.22,cream);
    sign("เวชภัณฑ์ฉุกเฉิน",-6.62,3.176,3.47,.433);
    sign("ล้างอุปกรณ์",6.86,3.176,2.72,.433);
  }
  if(n===7)sign("@schedule",2.94,1.93,2.67,1.27,"#53594d");
  if(n===35)for(let j=0;j<7;j++){
    const u=x-2.572+j*.856;
    skin(u,1.72+(j%3)*.114,back-dir*.12,.36,.36,facing(dir),[ochre,teal,red][j%3]);
    skin(u,1.86+(j%3)*.114,back-dir*.126,.14,.24,facing(dir),cream);
  }
  if(n===37||n===39)sign(n===37?"@eye":"@bone",n===37?-2:1.985,1.642,1.257,1.703,"#26403f");
  if(n===25)for(let j=0;j<4;j++)sign("0"+(2*j+1)+" / 0"+(2*j+2),-2.85+1.9*j,3.237,1.529,.375,"#1c3235");
  if([21,22,28,29].includes(n)){
    floor(-.368,1.266,.49,.334,steel,.029);
    for(let i=-2;i<=2;i++)floor(-.368+i*.08,1.266,.04,.288,dark,.032);
    if(n===29){
      for(const v of [-.565,.543])box(x+w/2-.251,.836,z+v,.06,.067,.995,"plain",steel);
      floor(.119,-1.164,.98,.074,blue);
    }
  }
  // Local stains at the baseboard or a ceiling leak, staggered by room.
  const signX=n%2?1:-1;
  for(let i=0;i<3;i++){
    const h=.187+Math.abs(Math.sin(n*5.37+i*.67))*.623;
    skin(x+signX*(w*.5-.54-i*.125),h/2+.18,back-dir*.11,.137,h,facing(dir),wet?0x707567:0x837565,"plaster");
  }
  if([2,7,19,26,31,33,41,47].includes(n))for(let i=0;i<3;i++)
    part(new T.PlaneGeometry(.259,.34),x+.38+i*.29,.016+i*.002,z-.56*dir+Math.sin(n+i)*.24,"plain",i===1?cream:0xb3a78f,i*1.17,0,-pi/2);
}

export function finishOutpatientRoutes(b,plan,plate,compact=false){
  const {part,box}=b;
  const paint=(x,z,w,d,col,y=.029,a=0)=>part(new T.PlaneGeometry(w,d),x,y,z,"plain",col,a,0,-pi/2);
  const board=(text,x,z,w,angle=0,col=dark,y=3.011,h=.588)=>{
    w*=.72;h*=.69;
    box(x,y,z,w+.076,h+.064,.101,"plain",dark,angle);
    const ca=Math.cos(angle),sa=Math.sin(angle);
    for(const s of both){
      plate(text,x+sa*.059*s,y,z+ca*.059*s,w,h,angle+(s<0?pi:0),hex(col));
      const foot=y+h*.5;
      box(x+ca*w*.425*s,(4.77+foot)/2,z-sa*w*.425*s,.051,4.8-foot,.054,"plain",steel);
    }
  };
  // Stagger the lines where routes cross so no two paint layers fight.
  const mark=(points,c,y)=>{
    for(let j=1;j<points.length;j++){
      const [x,z]=points[j-1],[u,v]=points[j];
      paint((x+u)/2,(z+v)/2,Math.abs(x-u)+.119,Math.abs(z-v)+.119,c,y+.00024*j);
    }
  };
  const arrow=(x,z,angle,c,y=.053)=>{
    const ca=Math.cos(angle),sa=Math.sin(angle);
    paint(x,z,.135,1.14,c,y,angle);
    for(const s of both)paint(x+.183*ca*s-.39*sa,z-.39*ca-.183*sa,.131,.61,c,y+.002,angle+s*.73);
  };
  mark(paths.registration,ochre,.029);
  if(!compact)mark(paths.triage,ochre,.031);
  mark(paths.emergency,red,.034);
  mark(paths.west,red,.036);
  mark(paths.imaging,blue,.025);
  mark(paths.ct,blue,.023);
  if(!compact)mark(paths.laboratory,purple,.021);
  mark(paths.pharmacy,teal,.027);
  for(const s of both){
    if(!compact||s<0)mark(s<0?paths.left:paths.right,0x518788,.026);
    for(let i=0;i<5;i++){
      const x=s*(16.5+i*6.4);
      for(const k of both)paint(x,k*2.057,.826,.09,teal);
    }
    arrow(s*13.48,-.265,-s*pi/2,teal);
    arrow(s*6.23,28.744,-s*pi/2,ochre);
    if(compact){
      board(s<0?"รอตรวจ 019–020":"กล้อง 026   ·   ลงทะเบียน 027",s*18,27.71,5.24,0,0x594b2c);
      board(s<0?"ฉุกเฉิน   ·   ER":"ตรวจ 06–07   /   ไฟสำรอง 046",s*13.26,.18,4.04,pi/2,s<0?0x873c38:0x28594e);
      continue;
    }
    board(s<0?"บันได A   ·   รอตรวจ 019–020":"ลงทะเบียน 027   ·   บันได B",s*23,27.71,5.24,0,0x594b2c);
    board(s<0?"คัดกรอง 006   ·   กู้ชีพ 017–018":"เจาะเลือด   ·   ธนาคารเลือด",s*21,-24.28,5.15,0,s<0?0x7d3936:0x5a4c70);
    board(s<0?"ฉุกเฉิน   ·   ER":"ตรวจ 06–10   /   คลัง 045–049",s*13.26,.18,s<0?3.08:4.04,pi/2,s<0?0x873c38:0x28594e);
  }
  arrow(8.3,9.46,-pi/2,teal);arrow(-3.33,-3.48,0,ochre);arrow(-6.23,-15,0,ochre);arrow(.49,17.2,0,ochre);
  board("01   ลงทะเบียน   ·   027",0,33.17,5.17,0,0x725126);
  // The directory and queue board face the waiting area.
  for(const s of both){
    const x=s*9;
    box(x-s*.327,2.58,6,.111,.804,1.94,"plain",dark);
    plate(s<0?"@map":"คิว   A 014   ·   B 027",x-s*.392,2.58,6,1.86,.741,-s*pi/2,"#182e30","#ebd698");
  }
  // A double-sided station clock stopped at 03:33. The rim, ticks and
  // hands sit on the face rather than stretching a square atlas image.
  box(0,4.54,5.2,.075,.46,.075,"plain",steel);
  part(new T.CylinderGeometry(.445,.445,.153,36),0,3.91,5.2,"plain",dark,0,0,pi/2);
  for(const s of both){
    part(new T.CircleGeometry(.393,36),0,3.91,5.2+s*.078,"plain",cream,s<0?pi:0);
    part(new T.TorusGeometry(.405,.016,6,36),0,3.91,5.2+s*.079,"plain",steel);
    const needle=(angle,at,w,h,depth,col)=>box(s*at*Math.sin(angle),3.91+at*Math.cos(angle),
      5.2+s*depth,w,h,.01,"plain",col,0,-s*angle);
    for(let j=0;j<12;j++)needle(j*pi/6,.33,j%3?.013:.024,j%3?.049:.079,.085,dark);
    needle(3.55*pi/6,.092,.035,.231,.092,dark);
    needle(33*pi/30,.139,.023,.321,.104,dark);
    needle(12*pi/30,.131,.01,.38,.116,red);
    part(new T.CylinderGeometry(.032,.032,.045,12),0,3.91,5.2+s*.116,"plain",red,0,0,pi/2);
  }
  board("ประชาสัมพันธ์",0,5.2,3.37,0,0x33534e,2.86,.699);
  for(const q of exteriorLamps){
    box(q.x,q.y,q.z,q.w,.061,q.d,q.on?"neon":"plain",q.on?(q.warm?0xe4b06e:cream):0x788481);
  }
  // Exterior walk and kerb paint do not introduce new physical borders.
  for(const s of both){
    for(const k of both){
      const z=s*47;
      paint(k*34,z,52,.111,cream,.036);
      paint(k*34,z+s*3.31,51,.131,amber,.037);
    }
    paint(s*60.5,0,.122,98,cream,.031);
    for(let j=0;j<18;j++)paint(s*61.52,-44+j*5,.104,2.379,ochre,.037);
    paint(s*14.98,41.62,27,2.91,0x858781,.025);
    for(let j=0;j<16;j++)paint(s*(2.32+j*1.646),43.067,1.59,.18,j%2?cream:coal,.031);
    for(let j=0;j<8;j++)paint(s*2.34,43.41+j*.935,3.761,.38,cream,.039);
    for(const z of [-51,51])for(let j=0;j<7;j++){
      const x=s*(12+j*7);
      if(z<0)paint(x,z-1,1.61,1.4,0x455242,.039);
      else if(x>15||x<0)paint(x,54,3.62,1.29,0x777c72,.019);
    }
    // Fence-mounted lamps, no freestanding columns across the apron.
    for(const z of [-46,-27,0,27,46]){
      const x=s*69.775;
      box(x,2.156,z,.174,4.282,.156,"plain",steel);
      box(x-.59*s,4.296,z,1.395,.134,.429,"plain",steel);
    }
    for(let j=-6;j<=6;j++){
      if(s>0&&j===0)continue;
      box(j*9.94,1.55,s*59.777,.17,3.109,.181,"plain",steel);
    }
  }
  for(const {x,z} of plan.props.filter(q=>q.kind==="ambulance")){
    for(const s of both)paint(x+s*1.681,z,.119,6.31,cream,.049);
    paint(x,z-3.076,3.39,.141,red,.048);
    paint(x,z+3.02,3.327,.144,red,.048);
  }
  // The new west bay lies north of the complete ramp cut-out.
  for(const s of both)mark([[-53.64,-15.74+s*.384],[-51.621+s*.385,-15.74+s*.384],
    [-51.621+s*.385,-10.056+s*.385],[-32.439,-10.056+s*.385]],red,.044);
  arrow(-51.6,-12.58,pi,cream);arrow(-45.64,-10.05,-pi/2,cream);
  for(const s of both){
    box(-50.131,1.81,-10+s*2.168,.09,3.604,.297,"plain",red);
    box(-50.182,2.09,-10+s*2.168,.043,1.02,.142,"plain",0xea7b54);
    box(-51.46,4.106,-10+s*2.163,3.018,.143,.133,"plain",steel);
  }
  box(-51.476,4.222,-10,3.26,.224,6,"plain",slate);
  box(-50,3.813,-10,.41,1.972,4.02,"plain",dark);
  box(-53.032,3.669,-10,.146,.927,5.769,"plain",red);
  plate("ฉุกเฉิน   ·   EMERGENCY",-53.127,3.681,-10,3.97,.578,-pi/2,"#93342d");
  plate("จุดรับเปล   ·   ER",-49.772,3.341,-10,2.34,.426,pi/2,"#86352e");
  plate("จอดรับผู้ป่วย",-50.178,2.415,-18.65,2.75,.433,-pi/2,"#833b34");
  // Cantilevered front canopy fixed to the lintel, above the glass.
  box(0,4.535,42.139,15.446,.229,4.645,"plain",steel);
  box(0,4.184,44.412,15.486,.883,.158,"plain",slate);
  plate("โรงพยาบาล   ·   03:33",0,4.189,44.517,6.33,.657,0,"#23514e");
  for(const s of both){
    box(6*s,4.173,44.523,1.259,.273,.07,"plain",red);
    box(6*s,4.173,44.529,.323,1.041,.084,"plain",red);
    box(s*4.915,4.341,42.2,.148,.173,4.242,"plain",slate);
    for(const z of [-40,40]){
      // Fixed panes only. The four interactive panes have their own
      // destruction state and leave the original solid sill intact.
      const x=s*(7+5.4*(s>0?3:2));
      for(const k of both)box(x+k*.182,2.406,z+Math.sign(z)*.214,.026,.897,.016,"plain",steel,0,k*.47);
    }
    for(const z of [47.951,52.049])box(11+1.783*s,1.849,z,.053,1.15,.074,"plain",cream);
  }
  plate("จุดรักษาความปลอดภัย",11,2.724,47.933,2.97,.417,pi,"#334843");
  for(const [x,z,A] of [[0,59.7,pi],[-69.7,-10,pi/2]]){
    box(x,3.749,z,8.024,1.157,.479,"plain",slate,A);
    box(x+Math.sin(A)*.267,3.993,z+Math.cos(A)*.267,1.494,.107,.082,"plain",amber,A);
    for(const s of both)box(x+s*3.23*Math.cos(A),3.639,z-s*3.23*Math.sin(A),.847,.354,.598,"plain",steel,A);
  }
}
