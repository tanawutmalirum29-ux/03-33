import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { B,F1,F2,ROOF,hospitalPlans,outlines,levelCode,cores,grounds,pad,devicePose,elevation,ceiling,hospitalFeeds } from "./hospital-plan.js";
import * as hospital from "./hospital.js";
const { currentTasks,escapeTasks }=hospital;

const PI=Math.PI,sides=[-1,1],dark=0x18262a,steel=0x8caaa9,ivory=0xd7d8be,red=0xa23427,teal=0x236058;
const arc=(r,t,n=24)=>new T.TorusGeometry(r,t,5,n);
// Room-specific models share each existing solid footprint. Only visual
// details (handles, rails, equipment on worktops) are added; no decorative
// furniture silently extends collision into the hall or blocks an objective.
function department(r={}) {
  const name=r.name||"";
  if(/ห้องน้ำ/.test(name))return "toilet";
  if(/ซักรีด|คลังผ้า/.test(name))return "laundry";
  if(/ห้องครัว/.test(name))return "kitchen";
  if(/ห้องอาหาร|ร้านสะดวกซื้อ/.test(name))return "canteen";
  if(/เครื่องกำเนิดไฟ|ห้องไฟ|เครื่องสำรอง|ปั๊มน้ำ/.test(name))return "generator";
  if(/ห้องเก็บศพ/.test(name))return "morgue";
  if(/ชันสูตร/.test(name))return "autopsy";
  if(/ไอซียู|ICU/.test(name))return "icu";
  if(/ผ่าตัด/.test(name))return "surgery";
  if(/ห้องแยก|แยกโรค|ฆ่าเชื้อ/.test(name))return "isolation";
  if(/แล็บ|เลือด/.test(name))return "lab";
  if(/ห้องยา|คลังยา|เวชภัณฑ์/.test(name))return "pharmacy";
  if(/เวชระเบียน|ลงทะเบียน/.test(name))return "records";
  if(/CT Scan/.test(name))return "ct";
  if(/MRI/.test(name))return "mri";
  if(/เอกซเรย์/.test(name))return "xray";
  if(/VIP/.test(name))return "vip";
  if(/ตรวจ |ทำแผล|จุดคัดกรอง/.test(name))return "exam";
  if(/CCTV|ห้องควบคุม|ป้อมยาม|สถานีวิทยุ/.test(name))return "security";
  if(/ห้องพยาบาล|จุดพยาบาล/.test(name))return "nurse";
  if(/พักแพทย์|พักพยาบาล|ห้องพักเวร/.test(name))return "staff";
  if(/วอร์ด|ผู้ป่วยรวม|พักฟื้น|จิตเวช/.test(name))return "ward";
  return r.style||"store";
}
function furnishingContext(p,plan){
  const r=plan.rooms.find(r=>Math.abs(p.x-r.x)<r.w/2+.01&&Math.abs(p.z-r.z)<r.d/2+.01);
  const dep=department(r);
  // Left-side shelves retain a hollow lower cupboard for the hide system.
  // Right-side stations can instead be specialised equipment.
  return {...p,dept:dep,wallSide:r&&p.x<r.x?-1:1};
}
function furnishings(b,floor,{kind,x,z,w,d,dir=1,variant,dept="store",wallSide=1}){

  const {box,part,ball,wire}=b;
  const block=(u,y,v,a,h,c,color,mat="plain",angle=0,rz=0,rx=0)=>box(x+u,y,z+v*dir,a,h,c,mat,color,angle,rz,rx);
  const round=(u,y,v,r0,r1,h,color,mat="plain",rx=0)=>part(new T.CylinderGeometry(r0,r1,h,12),x+u,y,z+v*dir,mat,color,0,0,rx);
  const cable=(pts,width,color)=>wire(pts.map(([u,y,v])=>[x+u,y,z+dir*v]),width,color);
  const wheel=(u,v,r)=>part(new T.CylinderGeometry(r,r,.13,12),x+u,r,z+v,"plain",0x161b1e,0,PI/2);
  const lamp=(u,y,v,a,h,c,color)=>block(u,y,v,a,h,c,color,"neon");
  switch(kind){
    case "tree":
      block(0,2,0,.49,4,.46,0x433929);
      for(const s of sides)ball(s*.64,4.16+s*.5,.07,1.83,2.13,1.81,"plaster",0x244234);
      break;
    case "booth":
      block(0,1.52,0,w,3.04,d,teal,"plaster");
      block(0,1.84,0,w+.1,1.13,d+.09,0x192531);
      block(0,3.1,0,w+.43,.21,d+.42,steel);
      break;
    case "scanner":{
      const a=Math.min(.97,w*.79),r=Math.min(.61,w*.46);
      if(dept==="xray"){
        block(0,.36,.2,a,.66,d*.75,steel);
        block(0,.76,.2,a,.14,d*.81,ivory);
        block(-a*.40,1.94,-d*.30,.16,2.06,.21,steel);
        block(0,2.87,-d*.30,a,.14,.58,steel);
        block(.21,2.64,-d*.25,.48,.31,.44,ivory);
        block(.21,2.47,-d*.25,.32,.05,.34,dark);
        cable([[-a*.4,2.55,-d*.27],[-.16,2.94,-d*.32],[.21,2.79,-d*.25]],.016,dark);
      }else{
        // CT is a thin rounded scanner, MRI is a deep shielded tunnel.
        const length=dept==="mri"?.88:.37;
        for(let k=0;k<(dept==="mri"?3:2);k++){
          const tube=arc(r*.68,r*.24,24);
          part(tube,x,1.18,z+dir*(-d*.30+k*length*.56),"plaster",dept==="mri"?0xbcc8ca:ivory);
        }
        block(0,.35,-d*.32,a,.64,.92,steel,"plaster");
        block(0,.79,.21,a*.82,.11,d*.76,ivory);
        block(0,.43,.21,a*.58,.58,d*.55,steel);
        for(const k of sides)block(k*(a/2-.11),.86,.25,.11,.16,d*.65,0xa6b0a9);
        block(-a*.31,1.57,-d*.31,.14,.24,.06,dark);
        lamp(-a*.31,1.59,-d*.34,.08,.08,.025,0x64bea0);
      }
      break;
    }
    case "bed":
      for(const s of sides){
        for(const k of sides){
          wheel(.46*s,.96*k,.095);
          block(.46*s,.43,.96*k,.045,.64,.045,steel);
        }
        block(.51*s,.87,0,.04,.045,1.9,steel);
        block(0,.65,s*1.09,1,.53,.065,teal);
      }
      block(0,.51,0,1.1,.1,2.14,steel);
      block(0,.646,0,1,.18,2.1,ivory,"plaster");
      const sheet=({icu:0x7aabaa,isolation:0x8ea6a1,vip:0x9db2b5,exam:0xd3d2b3,surgery:0x407d79,autopsy:0x5b726f})[dept]??(floor===F2?0x849992:0x537e85);
      block(0,.75,-.34,1.025,.078,1.3,sheet,"plaster");
      // Folded linen, stainless rail and head-end monitor fixtures differ by ward.
      for(const v of [-.84,-.67,.23])block(0,.791,v,1.03,.015,.04,0x4b6d6b);
      if(dept==="icu"||dept==="isolation"){
        block(-.38,1.46,.94,.355,.51,.19,ivory);
        block(-.38,1.48,.83,.29,.30,.023,dark);
        for(let i=0;i<9;i++)lamp(-.51+i*.03,1.49+Math.sin(i*2.1)*.057,.813,.024,.024,.012,0x76bda7);
        cable([[-.38,1.24,.92],[-.38,1.05,.73],[-.15,.86,.35]],.016,0xa3b3af);
        round(-.44,1.06,.90,.085,.085,.46,0x819f8f);
        block(-.44,1.34,.9,.11,.08,.12,steel);
      }
      if(dept==="vip")block(0,.81,.63,.9,.08,.44,0xddd8c4,"plaster");
      if(dept==="exam")for(const k of sides)block(k*.46,.71,.28,.05,.12,.68,ivory);
      ball(x,.77,z+.72*dir,.41,.093,.26,"plain",ivory);
      block(.54,1.34,.88,.024,1.7,.024,steel);
      block(.4,2.17,.88,.32,.023,.024,steel);
      block(.28,1.98,.88,.15,.31,.068,ivory);
      block(.28,1.91,.88,.153,.13,.07,0x934032);
      wire([[x+.28,1.86,z+.88*dir],[x+.28,1.38,z+.75*dir],[x+.44,.82,z+.25*dir]],.009,0xc8ae87);
      break;
    case "curtain":
      block(0,2.97,0,1.96,.04,.04,steel);
      for(let i=0;i<14;i++){
        const u=-.78+i*.12;
        block(u,2.82,0,.014,.28,.014,steel);
        block(u,1.47,0,.155,2.4-.055*Math.sin(i),.05,i%2?0x9cb7ac:0x5d867c,"wall",i%2?.61:-.61);
      }
      break;
    case "bench":{
      for(const s of sides)block(s*w*.38,.22,0,.065,.44,d*.7,steel);
      const segments=Math.max(1,Math.round(w)),seat=dept==="staff"?0x856858:dept==="canteen"?0x798a78:teal;
      for(let i=0;i<segments;i++){
        const u=-w/2+(i+.5)*w/segments,a=w/segments-.045;
        block(u,.46,0,a,.095,d*.75,seat,"plaster");
        block(u,.79,d*.32,a,.61,.085,seat,"plaster");
        block(u+a*.47,.63,.1,.04,.042,d*.58,steel);
      }
      break;
    }
    case "cart":
    case "station":
      if(kind==="cart"&&dept==="toilet"){
        // Narrow rooms use a short right-hand cart footprint in the plan.
        // Replace its visible model with the actual sanitary fitting rather
        // than leave a medical cart in a public toilet.
        const porcelain=0xb8c7be;
        block(0,.17,.02,.42,.32,.57,porcelain);
        ball(x,.42,z+.14*dir,.31,.14,.28,"plain",porcelain);
        part(arc(.218,.046,20).scale(1.15,1,1),x,.54,z+.14*dir,"plain",porcelain,0,0,PI/2);
        part(new T.CircleGeometry(.171,20).scale(1.15,1,1),x,.522,z+.14*dir,"plain",0x30484a,0,0,-PI/2);
        block(0,.68,-.225,.56,.59,.31,porcelain);
        block(0,.985,-.225,.61,.061,.34,porcelain);
        block(.19,.85,-.40,.10,.027,.04,steel);
        block(0,.42,-.19,.16,.28,.19,porcelain);
        break;
      }
      if(kind==="station"&&dept==="lobby"){
        // Reception is a department-sized counter rather than a bedside
        // table. Width follows the very same authoritative collision prop.
        block(0,.53,0,w-.06,1.06,d-.045,0x517976,"plaster");
        block(0,1.10,0,w,.11,d,ivory,"plaster");
        const panels=Math.max(2,Math.floor(w/.75));
        for(let i=0;i<panels;i++){
          const u=-w/2+(i+.5)*w/panels;
          block(u,.57,-d*.5,.94*w/panels,.65,.026,0x789c92,"plaster");
          block(u,.87,-d*.5-.018,.56*w/panels,.023,.035,steel);
        }
        const count=w>3.5?3:1;
        for(let i=0;i<count;i++){
          const u=(i-(count-1)/2)*w/(count+1),v=.05;
          block(u,1.26,v,.095,.28,.13,steel);
          block(u,1.47,v,.76,.43,.12,dark);
          block(u,1.49,v-.07,.66,.34,.014,0x193135);
          for(let j=0;j<4;j++)block(u,1.39+j*.053,v-.082,.42-j*.042,.017,.01,0x638c7c);
          block(u,1.16,-.18,.62,.045,.22,dark);
        }
        block(0,.53,-d*.5-.041,.46,.126,.04,red);
        block(0,.53,-d*.5-.041,.125,.46,.04,red);
        break;
      }
      block(0,.49,0,w-.08,.92,d-.08,kind==="station"?0x608b89:ivory,"plaster");
      block(0,.99,0,w,.075,d,ivory);
      for(const s of sides)for(const y of [.25,.53,.81]){
        block(s*.44,y,-.37,.81,.23,.025,steel);
        block(s*.44,y+.04,-.398,.23,.028,.025,dark);
      }
      if(kind==="cart"){
        for(let i=0;i<6;i++){
          block(.5-i*.2,1.14,0,.11,.22,.1,i%2?ivory:0x69422b);
          block(.5-i*.2,1.265,0,.09,.04,.085,red);
        }
      }else{
        const monitor=(u,y,v,a=.73,h=.46)=>{
          block(u,y-.29,v,.11,.24,.15,steel);
          block(u,y,v,a,h,.14,dark);
          block(u,y,v-.083,a-.08,h-.08,.016,0x14272b);
          for(let i=0;i<9;i++)block(u-a*.36+i*a*.083,y+Math.sin(i*2.32)*h*.17,v-.095,a*.083,.027,.01,0x508c80);
        };
        const paper=(u,v,c=0xa56a40)=>{
          block(u,1.04,v,.57,.026,.39,c,"plain",.12);
          block(u,1.06,v,.48,.016,.34,ivory,"plain",.10);
          for(let i=0;i<4;i++)block(u,1.07,v+.11-i*.053,.32,.005,.011,dark);
        };
        const basin=(u,v)=>{
          block(u,1.025,v,.66,.032,.52,steel);
          block(u,1.052,v,.49,.022,.37,0x475f62);
          round(u,1.19,v+.23,.025,.025,.27,steel);
          block(u,1.31,v+.14,.045,.045,.2,steel);
          block(u,1.22,v+.24,.12,.025,.035,red);
        };
        if(dept==="toilet"||dept==="kitchen"||dept==="laundry"){
          basin(-.43,0);
          if(dept==="toilet"){
            block(.43,1.32,.28,.55,.54,.055,0x789798);
            block(.43,1.32,.242,.53,.5,.013,0x455c62);
            block(.43,1.055,-.09,.28,.074,.26,0xa1bcb4);
          }else if(dept==="kitchen"){
            block(.42,1.04,.0,.63,.045,.62,dark);
            for(const v of [-.17,.17])part(arc(.15,.021,16),x+.42,1.075,z+v*dir,"plain",steel,0,0,PI/2);
            round(.42,1.23,.17,.15,.14,.22,steel);
          }else{
            block(.44,1.10,0,.64,.14,.52,0x9fb3af);
            for(let i=0;i<3;i++)block(.44,1.19+i*.075,0,.59,.065,.48,i%2?ivory:0x77928a,"plaster");
          }
        } else if(dept==="security"){
          monitor(-.45,1.34,.15,.82,.49);monitor(.45,1.34,.14,.82,.49);
          block(0,1.05,-.18,.72,.05,.27,dark);
          block(-.71,1.17,-.21,.18,.28,.15,dark);block(-.71,1.40,-.21,.024,.30,.024,steel);
        } else if(dept==="lab"||dept==="pharmacy"){
          for(let i=0;i<6;i++){
            const v=(i%2-.5)*.19,u=-.66+Math.floor(i/2)*.22;
            round(u,1.19,v,.047,.04,.29,dept==="lab"?0x759d91:ivory);
            round(u,1.35,v,.052,.052,.042,[red,ivory,0xc1a34f][i%3]);
          }
          block(-.44,1.03,0,.76,.044,.40,dark);
          if(dept==="lab"){
            block(.45,1.04,0,.49,.08,.4,steel);
            part(new T.CylinderGeometry(.06,.1,.35,10),x+.46,1.34,z+.11*dir,"plain",steel,0,.24,-dir*.32);
            block(.36,1.19,-.05,.35,.055,.23,dark);
            ball(x+.46,1.49,z+.10*dir,.13,.09,.14,"plain",ivory);
          }else{
            for(let i=0;i<5;i++)block(.23+i*.13,1.11,-.04,.116,.20,.30,i%2?ivory:0xa7c4be);
            block(.5,1.03,.15,.7,.04,.11,steel);
          }
        } else if(dept==="surgery"||dept==="autopsy"||dept==="icu"||dept==="isolation"){
          if(dept==="icu"||dept==="isolation")monitor(.42,1.40,.12);
          else {block(.46,1.06,.09,.75,.046,.41,steel);for(let i=0;i<4;i++)block(.23+i*.14,1.09,.09,.04,.026,.31,0xb4c5c0,"plain",i*.11);}
          for(let i=0;i<3;i++){round(-.58+i*.19,1.16,-.04,.064,.064,.24,ivory);round(-.58+i*.19,1.29,-.04,.067,.067,.035,red);}
        }else if(dept==="generator"||dept==="power"){
          block(0,1.19,.12,1.69,.36,.51,steel);
          for(let i=0;i<5;i++){block(-.64+i*.31,1.40,.035,.22,.055,.18,dark);lamp(-.64+i*.31,1.43,.035,.066,.028,.055,i%3?0x719989:red);}
          block(.72,1.42,-.18,.06,.27,.07,red);
        }else if(dept==="morgue"){
          block(0,1.03,0,w*.93,.055,d*.86,steel);block(-.68,1.08,.22,.37,.07,.28,ivory);
          block(.40,1.08,-.02,.47,.035,.29,0x727c73);
        }else if(dept==="canteen"||dept==="staff"||dept==="wait"){
          for(let i=0;i<3;i++){
            const u=-.54+i*.48;
            round(u,1.045,.03,.18,.15,.028,ivory);
            round(u+.14,1.12,.21,.055,.049,.15,0x869c95);
          }
          block(.70,1.11,-.12,.24,.15,.32,dept==="canteen"?steel:0x8a6a55);
        }else if(dept==="records"){
          for(let i=0;i<4;i++)block(-.51,1.046+i*.037,.06,.61,.034,.38,[ivory,0xb4a37d,0x8d8f7c][i%3]);
          monitor(.48,1.36,.14,.61,.45);
          block(.48,1.05,-.15,.55,.04,.21,dark);
        }else{
          monitor(.43,1.39,.14);
          block(.4,1.05,-.18,.66,.04,.22,dark);paper(-.48,-.03);
          if(dept==="nurse"||dept==="exam"){
            block(-.69,1.14,.18,.17,.23,.15,red);
            block(-.69,1.17,.094,.1,.025,.013,ivory);
            block(-.69,1.17,.094,.026,.1,.013,ivory);
          }
        }
      }
      break;
    case "shelf":{
      const a=w-.055,c=d-.055;
      if(dept==="toilet"&&wallSide>0){
        // Real sanitary fitting within the old cabinet footprint.
        block(0,.21,.05,.42,.4,.61,ivory,"plaster");
        ball(x,.49,z+.36*dir,.38,.15,.41,"plain",ivory);
        ball(x,.57,z+.36*dir,.28,.05,.32,"plain",0x4f655f);
        block(0,.88,-.27,.67,.68,.4,ivory,"plaster");
        block(0,1.235,-.27,.70,.07,.44,ivory);
        block(.24,1.10,-.485,.14,.035,.055,steel);
        block(-.42,.88,.52,.05,.14,.14,steel);
      }else if(dept==="kitchen"&&wallSide>0){
        block(0,.54,0,a,1.08,c,steel,"plaster");
        block(0,1.11,0,w,.055,d,dark);
        for(const v of [-.73,-.22,.32,.79])part(arc(.24,.024,14),x,1.16,z+v*dir,"plain",steel,0,0,PI/2);
        for(let j=0;j<3;j++)block(w*.48,.73,-d*.32+j*d*.32,.045,.49,d*.27,dark);
        round(0,1.34,.79,.22,.21,.35,steel);
      }else if(dept==="morgue"&&wallSide>0){
        block(0,1.14,0,a,2.28,c,steel,"plaster");
        const face=-wallSide*(a/2+.012);
        for(let row=0;row<3;row++)for(const k of sides){
          const v=k*c*.235,y=.39+row*.745;
          block(face,y,v,.044,.68,c*.445,0x8caaa7,"plaster");
          block(face-wallSide*.03,y+.05,v,.055,.055,c*.16,dark);
          block(face-wallSide*.03,y+.245,v+.13,.02,.075,.13,ivory);
          for(const t of sides)block(face-wallSide*.038,y+.24*t,v,.04,.029,c*.30,steel);
        }
      }else if(dept==="laundry"&&wallSide>0){
        block(0,.66,0,a,1.32,c,ivory,"plaster");
        for(const v of [-d*.23,d*.23]){
          part(arc(.31,.046,18),x+w*.5,.72,z+v*dir,"plain",steel,PI/2);
          part(new T.CircleGeometry(.275,16),x+w*.51,.72,z+v*dir,"plain",dark,PI/2);
          block(w*.5,1.12,v,.035,.075,.34,dark);
        }
      }else{
        // Hollow lower hideable cupboard; back panel and end walls physically
        // define its shape, with a narrow opening toward the central aisle.
        block(wallSide*(a/2-.05),1.13,0,.075,2.26,c,dark,"plaster");
        for(const k of sides)block(0,1.13,k*(c*.5-.05),a,2.26,.075,steel,"plaster");
        block(0,2.26,0,a,.08,c,steel);
        block(0,1.20,0,a,.065,c,steel);
        for(const k of sides){
          block(-wallSide*(a/2-.035),.61,k*c*.31,.055,1.14,c*.32,dept==="pharmacy"?ivory:0x627d76,"plaster");
          block(-wallSide*(a/2+.005),.78,k*c*.17,.044,.18,.044,dark);
        }
        for(let j=0;j<2;j++){
          block(0,1.57+j*.39,0,a,.052,c,steel);
          for(let i=0;i<5;i++){
            const v=-c*.40+i*c*.20;
            const col=dept==="pharmacy"?[ivory,0xa5c3be,0xc7bc77,0xe1d4b1][i%4]:
              dept==="lab"?[0x759d91,0xaebfae,0x91533e,0xc3b477][i%4]:
              dept==="records"?[0x737d71,ivory,0x9b6a46,0xb9ae88][i%4]:[0x6c8d88,ivory,0x925d42,0xb4aa7f][i%4];
            if(dept==="lab")round(-wallSide*(a*.18),1.73+j*.39,v,.063,.054,.27,col);
            else{
              block(-wallSide*a*.18,1.73+j*.39,v,a*.52,.29,c*.17,col);
              block(-wallSide*a*.45,1.77+j*.39,v,.02,.047,c*.13,dark);
            }
          }
        }
      }
      break;
    }
    case "car":
    case "ambulance":{
      const van=kind==="ambulance",paint=van?ivory:[0x426273,0x815648,0x939f9b][variant||0];
      block(0,.70,0,2.18,.69,4.78,paint,"plaster");
      block(0,1.13,-1.54,2.10,.18,1.22,paint,"plaster");
      block(0,1.16,1.61,2.05,.15,1.05,paint,"plaster");
      block(0,1.34,.18,1.93,.57,2.53,0x18282b);
      block(0,1.67,.19,2.01,.13,2.27,paint,"plaster");
      block(0,1.40,-1.12,1.92,.055,.78,0x1d383e,"plain",0,0,dir*.68);
      block(0,1.40,1.49,1.92,.055,.64,0x203238,"plain",0,0,-dir*.65);
      for(const k of sides){
        block(k*1.043,1.27,-1.23,.055,.34,.05,steel,"plain",0,0,dir*.44);
        block(k*1.065,.74,-.72,.05,.047,.23,dark);
        block(k*1.065,.74,.48,.05,.047,.23,dark);
        block(k*.97,.41,0,.17,.14,2.24,dark);
        block(k*1.079,1.09,-.96,.22,.085,.22,paint,"plain",k*.14);
      }
      for(const s of sides){
        block(s*1.04,1.3,.06,.06,.79,.12,paint);
        block(s*.76,.8,-2.44,.52,.17,.05,ivory);
        lamp(s*.8,.8,2.44,.42,.14,.05,0x992212);
        for(const k of sides){
          wheel(1.1*s,1.53*k,.39);
          part(new T.CylinderGeometry(.21,.21,.14,10),x+1.105*s,.39,z+1.53*k,"plain",steel,0,PI/2);
          block(1.53*s,.009,.5*k,.085,.016,4.78,0xd4bd83);
        }
      }
      for(const v of [-2.39,2.39])block(0,.42,v,2.24,.13,.14,dark);
      block(0,.74,-2.405,1.25,.22,.06,dark);
      for(let i=0;i<7;i++)block(-.48+i*.16,.74,-2.447,.026,.17,.03,steel);
      block(0,.46,-2.445,.48,.12,.022,ivory);
      block(0,.58,2.447,.48,.12,.022,ivory);
      for(const k of sides)block(k*.64,1.234,.82,.023,.026,1.43,dark);
      if(variant===1){block(0,1.47,.81,2.12,.86,2.65,paint);block(0,1.94,.08,2.14,.11,3.57,paint);}
      if(variant===2)block(0,1.51,1.37,2.15,.74,1.31,0x20252b);
      if(van){
        block(0,1.53,.87,2.25,1.77,3.09,ivory);
        block(0,1.13,.87,2.27,.24,3.1,red);
        for(const s of sides){
          lamp(s*.52,2.45,-.42,.86,.14,.28,s>0?0xd33224:0x227acc);
          block(1.14*s,1.8,.6,.04,.72,.23,red);
          block(1.14*s,1.8,.6,.04,.23,.72,red);
        }
      }
      break;
    }
    case "gate":
      block(0,1.55,0,w,3.1,d,dark);
      for(let j=0;j<26;j++)block(.38,.08+j*.117,0,.05,.08,d,steel);
      for(const s of sides)block(.5,.9,2.8*s,.24,1.8,.24,0xffb43b);
      break;
    case "pillar":
      block(0,ceiling(floor)/2,0,w,ceiling(floor),d,0x827d6a,"plaster");
      for(let i=0;i<4;i++)block(0,.52+i*.22,0,w+.02,.17,d+.02,i%2?dark:0xdca939);
      break;
    case "tank":
      part(new T.CylinderGeometry(1.86,1.93,2.9,20),x,1.48,z,"plaster",steel);
      for(const y of [.1,.39,1.2,2.1,2.88])part(arc(1.93,.034),x,y,z,"plain",dark,0,0,PI/2);
      round(.8,3.02,0,.29,.29,.18,dark);
      round(.8,3.29,0,.08,.08,.44,steel);
      block(.8,3.48,.17,.18,.093,.36,steel);
      for(const k of sides)block(k*1.8,1.5,.53,.08,3,.08,steel);
      for(let y=.3;y<2.92;y+=.33)block(1.8,y,.53,.22,.045,.28,steel);
      break;
    case "unit":{
      const generator=dept==="generator",tall=dept==="laundry";
      block(0,.09,0,w,.18,d,dark);
      block(0,.84,0,w-.06,1.36,d-.06,generator?0x778575:steel,"plaster");
      for(const s of sides){
        for(let i=0;i<8;i++)block(0,.34+i*.135,s*(d/2-.025),w*.82,.055,.048,dark);
        block(.45*s*w,1.57,0,.08,.06,d,steel);
      }
      if(generator){
        const a=Math.min(w*.25,.28);
        for(const v of [-d*.31,0,d*.31]){
          round(0,1.75,v,a,a,.34,steel);
          round(0,1.91,v,a*.80,a*.80,.08,0x404f50);
        }
        block(w*.46,.97,0,.07,.5,d*.51,dark);
        for(let j=0;j<3;j++)lamp(w*.50,1.11-j*.13,d*.13,.035,.045,.07,j?0x7fb3a4:red);
        cable([[w*.24,1.92,-d*.31],[w*.34,2.25,-d*.16],[w*.36,1.55,d*.31]],.025,0x785943);
      }else if(tall){
        part(arc(Math.min(.34,w*.29),.05,18),x+w*.5,.8,z,"plain",steel,PI/2);
        part(new T.CircleGeometry(Math.min(.30,w*.25),16),x+w*.52,.8,z,"plain",dark,PI/2);
      }else{
        part(arc(w*.35,.042,20),x,1.55,z,"plain",dark,0,0,PI/2);
        for(let j=0;j<3;j++)block(0,1.56,0,w*.69,.03,.11,dark,"plain",j*PI/3);
        for(const v of [-d*.38,d*.38])round(w*.31,1.78,v,.09,.09,.47,steel);
      }
      break;
    }
  }
}

// Shared meshes are batched by 20 m zones. Build one full model per type
// and instance its material batches. Distant furniture falls back to silhouettes.
function fixtures(group,plan,floor,build){
  const assets=new Map(),cells=new Map();
  for(const source of plan.props){
    if(["stairwell","lift","ramp"].includes(source.kind))continue;
    const p=["scanner","station","shelf","unit","bed","bench","cart"].includes(source.kind)?furnishingContext(source,plan):source;
    const key=[p.kind,p.w,p.d,p.dir,p.variant,p.dept,p.kind==="shelf"?p.wallSide:0].join("/");
    const zone=[Math.floor(p.x/20),Math.floor(p.z/20)].join("/");
    if(!cells.has(zone))cells.set(zone,{x:Math.floor(p.x/20)*20+10,z:Math.floor(p.z/20)*20+10,items:new Map()});
    const items=cells.get(zone).items;if(!items.has(key))items.set(key,[]);
    items.get(key).push(p);
  }
  const matrix=new T.Matrix4(),instanced=new Set();
  for(const cell of cells.values()){
    const detail=new T.Group(),simple=new T.Group(),lod=build(simple);
    group.add(detail,simple);Object.assign(cell,{detail,simple});
    const merged=new Map();
    for(const [key,items] of cell.items){
      if(!assets.has(key)){
        const model=new T.Group(),b=build(model);
        furnishings(b,floor,{...items[0],x:0,z:0});b.finish();assets.set(key,model);
      }
      for(const mesh of assets.get(key).children){
        // Large groups (especially garage cars and regular ward beds)
        // keep instance sharing. Rare room-specific variants are merged
        // into a single material batch per zone, not a draw per prop.
        if(items.length>=4){
          instanced.add(mesh.geometry);
          const copies=new T.InstancedMesh(mesh.geometry,mesh.material,items.length);
          items.forEach((p,i)=>copies.setMatrixAt(i,matrix.makeTranslation(p.x,0,p.z)));
          detail.add(copies);
        }else{
          if(!merged.has(mesh.material))merged.set(mesh.material,[]);
          for(const p of items)merged.get(mesh.material).push(mesh.geometry.clone().translate(p.x,0,p.z));
        }
      }
      for(const p of items){
        const h=({car:1.6,ambulance:2.4,bed:.85,shelf:2.2,tank:3,tree:5,pillar:ceiling(floor),unit:1.65})[p.kind]||1;
        lod.box(p.x,h/2,p.z,p.w,h,p.d,"plain",p.kind==="bed"?ivory:steel);
      }
    }
    for(const [material,shapes] of merged){
      const geometry=mergeGeometries(shapes);
      if(geometry){detail.add(new T.Mesh(geometry,material));for(const shape of shapes)shape.dispose();}
      else for(const shape of shapes)detail.add(new T.Mesh(shape,material));
    }
    lod.finish();
  }
  for(const model of assets.values())for(const mesh of model.children)if(!instanced.has(mesh.geometry))mesh.geometry.dispose();
  return (p,range)=>{
    for(const c of cells.values()){
      const d=Math.hypot(c.x-p.x,c.z-p.z);
      c.detail.visible=d<range;c.simple.visible=!c.detail.visible&&d<55;
    }
  };
}
function slab(outline,holes,ceilingFace){
  const s=ceilingFace?1:-1;
  const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,s*z)));
  for(const {x,z,w,d} of holes)shape.holes.push(new T.Path([[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>new T.Vector2(x+i*w/2,(z+j*d/2)*s))));
  return new T.ShapeGeometry(shape);
}
export function hospitalLevel(floor,build,sign,glow){
  const group=new T.Group(),b=build(group),{box,part,wire}=b,plan=hospitalPlans[floor];
  group.position.y=elevation(floor);
  const roof=floor===ROOF,parking=floor===B,h=ceiling(floor);
  const accent=[0xe7a948,0x79d1be,0x99badd,0xef8051][floor-B];
  const plate=(text,x,y,z,w,h,angle=0,bg="#123e3a",ink="#e5ffed")=>{
    part(new T.PlaneGeometry(w,h),x,y,z,sign(text,bg,ink),0xffffff,angle);
  };
  const shafts=plan.props.filter(p=>p.kind==="stairwell"||p.kind==="lift");
  const ramps=plan.props.filter(p=>p.kind==="ramp");
  const ground=floor===F1?grounds:outlines[floor];
  part(slab(ground,parking?[]:floor===F1?[...shafts,...ramps]:shafts,false),0,0,0,parking||roof?"plaster":"tile",parking?0x787672:roof?0x879baa:0xdaece5,0,0,-PI/2);
  if(!roof)part(slab(outlines[floor],parking?[...shafts,...ramps]:shafts,true),0,h-.025,0,"plaster",0xb8c9c3,0,0,PI/2);
  for(const w of plan.walls){
    const H=w.fence?3:w.cover?2.15:w.edge&&roof?1.1:h;
    if(w.window){
      box(w.x,.5,w.z,w.w,1,w.d,"wall");
      box(w.x,4.1,w.z,w.w,1.4,w.d,"wall");
      continue;
    }
    const undergroundRoom=parking&&!w.edge&&!w.cover;
    box(w.x,H/2,w.z,w.w,H,w.d,parking&&!undergroundRoom||roof?"plaster":"wall",undergroundRoom?0xd3d5b7:floor===F2?0xc3cee4:0xffffff,w.angle);
    box(w.x,H===1.1?1.12:.89,w.z,w.w+.03,.093,w.d+.065,"plain",H===1.1?dark:accent,w.angle);
    if(!w.edge)box(w.x,.115,w.z,w.w+.02,.16,w.d+.03,"plain",dark);
  }
  const setDetail=fixtures(group,plan,floor,build);
  const theatreLights=[],doors=[],signs=[],roomLights=[],roomDoors=[],exitIndicators=[];
  for(const r of plan.rooms){
    const {x,z,dir,name,front}=r;
    if(roof)box(x,h,z,r.w+.23,.16,r.d+.24,"plaster");
    // Every room has a switchable ceiling fixture. The shader uses a
    // bounded room mask; no point lights or shadow maps per room.
    const lit=new T.Group(),lb=build(lit);
    box(x,h-.19,z,1.84,.14,.32,"plain",dark);
    box(x,h-.27,z,1.76,.029,.25,"plain",0x485b59);
    lb.box(x,h-.287,z,1.76,.026,.25,"neon",r.id%3?0x97b9ac:0xc29e69);
    lb.finish();group.add(lit);roomLights.push({r,lit});
    if(r.style==="lobby")continue;
    const width=name==="ฉุกเฉิน"?2.4:r.style==="bed"?1.55:1.52;
    // Legacy room front frame fallback when testing this renderer by
    // itself. In the complete map, dynamic door frames own the opening.
    if(!plan.doors.some(q=>Math.abs(q.x-x)<.02&&Math.abs(q.z-front)<.02))
      for(const s of sides)box(x+s*width/2,1.18,front,.089,2.36,.24,"plain",teal);
    box(x,(h+2.34)/2,front,width+.04,h-2.34,.2,"wall");
    box(x,2.76,front,2.47,.7,.24,"plain",dark);
    plate(r.code+" · "+name,x,2.76,front-dir*.13,2.42,.67,dir>0?PI:0);
    box(x,2.39,front-dir*.14,2.37,.036,.06,"plain",accent);
    for(let i=0;i<5;i++)box(x+Math.sin(i*1.71)*1.35,.008+i*.001,z+Math.cos(i*3.1)*1.19,.29,.006,.38,"plain",i%2?ivory:0x7f7962,i*1.26);
    if(r.id%4===1)wire([[x-1,h,z],[x-.5,h-1.05,z-.55],[x+.44,h-1.43,z],[x+1.1,h+.1,z+.11]],.024,dark);
    const dep=department(r);
    const zone=({surgery:0x6f9d97,icu:0x7ca3a4,isolation:0xb5a271,lab:0x798f93,pharmacy:0x9d9c69,toilet:0x7d8f8d,morgue:0x787b80,security:0x836d58})[dep];
    if(zone!=null){
      // A department's painted threshold, clean-room flooring and broad
      // washable wall liner. These are surface trims, not furniture.
      const sterile=["surgery","icu","isolation","lab","toilet","morgue"].includes(dep);
      if(sterile)box(x,.006,z,r.w-.3,.012,r.d-.3,"tile",dep==="morgue"?0xb7c2bd:dep==="surgery"?0x99b7ae:0xc4d0c3);
      box(x,.021,front+dir*.25,width-.15,.013,.24,"plain",zone);
      for(const k of sides){
        box(x+k*(r.w*.5-.21),.023,z,.064,.015,r.d-.48,"plain",zone);
        if(sterile){
          for(const j of [-1,1])box(x+k*(r.w*.5-.091),1.78,z+j*r.d*.28,.018,.94,r.d*.31,"plaster",dep==="morgue"?0x789090:0xa5beb7);
          for(const j of sides)box(x+k*(r.w*.5-.105),1.29,z+j*r.d*.28,.024,.055,r.d*.31,"plain",zone);
        }
      }
    }
    if(r.style==="surgery"){
      const x0=x-r.w/2+1.24;
      box(x0,(h+2.7)/2,z,.055,h-2.7,.055,"plain",steel);
      part(new T.CylinderGeometry(.42,.56,.22,12),x0,2.68,z,"plain",ivory);
      for(let i=0;i<6;i++)box(x0+.28*Math.cos(i*PI/3),2.55,z+.28*Math.sin(i*PI/3),.14,.05,.14,"neon",ivory);
      theatreLights.push([r.code,glow(group,x0,2.53,z,2.4,2.4,0xc4ffe6,.48)]);
    }

  }
  // Render the same door rectangles that the host uses for obstruction.
  // Leave gaps clear by default; closing a leaf never changes its model's
  // physical rectangle. Frames and handles are fixed-size, batched trim.
  for(const q of plan.doors)if(q.id!=="front"){
    const horizontal=q.w>q.d,W=horizontal?q.w:q.d,A=horizontal?0:PI/2;
    const leaf=new T.Group(),part=build(leaf),height=2.34;
    const tint=q.kind==="room"?0x5d8079:steel;
    part.box(0,height/2,0,W,height,.12,"plaster",tint);
    part.box(0,.27,0,W-.08,.29,.14,"plain",0x485c58);
    part.box(0,1.68,.065,Math.min(.38,W*.32),.57,.027,"plain",dark);
    part.box(0,1.68,.084,Math.min(.32,W*.27),.50,.014,"plain",0x4d656a);
    for(const k of sides){
      part.box(W*.38,1.05,k*.082,.13,.034,.058,"plain",steel);
      part.box(W*.39,1.05,k*.145,.035,.19,.04,"plain",dark);
    }
    part.finish();group.add(leaf);leaf.position.set(q.x,0,q.z);leaf.rotation.y=A;
    roomDoors.push({q,leaf,W,A,slide:W+.04});
    for(const k of sides){
      const v=k*(W/2+.035);
      box(q.x+Math.cos(A)*v,1.18,q.z-Math.sin(A)*v,.065,2.36,.24,"plain",steel,A);
    }
    box(q.x,2.38,q.z,W+.12,.105,.24,"plain",steel,A);
    // Rear/side openings also have full lintels, not invisible wall gaps.
    if(!plan.rooms.some(r=>Math.abs(r.x-q.x)<.02&&Math.abs(r.front-q.z)<.02))
      box(q.x,(h+2.43)/2,q.z,W+.04,h-2.43,.2,"wall",0xffffff,A);
  }
  for(const q of plan.spots)if(q.kind==="switch"){
    const r=plan.rooms.find(r=>r.code===q.roomCode);
    const z=r&&Number.isFinite(r.front)?r.front-r.dir*.105:q.z;
    box(q.x,1.32,z,.18,.28,.065,"plain",steel);
    box(q.x,1.34,z,.077,.12,.083,"plain",ivory);
    if(r?.style==="lobby")box(q.x,.62,z,.08,1.24,.08,"plain",steel);
  }
  // Each pair of flights is built once in world coordinates. The upper
  // and lower slabs have matching holes at exactly the same four cores.
  for(const {x,z,dir,id} of cores){
    for(const s of sides)box(x+s*2.8,h/2,z+dir*3.5,.17,h,7,"wall");
    box(x,h/2,z+dir*7,5.7,h,.18,"wall");
    box(x,h-.47,z,5.7,.94,.16,"plain",dark);
    plate("STAIRS  "+id+"  ·  "+levelCode(floor),x,h-.44,z-dir*.094,4,.76,dir>0?PI:0);
    box(x,1.1,z+dir*2,.13,2.2,4,"plain",teal);
    if(!parking)box(x+1.35,-.06,z+dir*.34,2.7,.12,.69,"tile");
    if(!roof){
      const n=Math.round(h/.34),rise=h/(2*n),run=4/n;
      for(let j=0;j<n;j++)for(const s of sides){
        const y=(s<0?j+1:2*n-j-1)*rise,at=z+dir*(j+.5)*run;
        box(x+s*1.36,y-rise/2,at,2.66,rise,run+.01,"plaster",steel);
        box(x+s*1.36,y+.008,at-dir*run*.4,2.66,.015,.053,"plain",0xffc074);
      }
      box(x,h/2-.09,z+dir*5.5,5.6,.18,3,"plaster");
      box(x,h/2+1.9,z+dir*6.85,2,.06,.08,"neon",accent);
      for(const s of sides)wire([[x+s*2.55,(s<0?0:h)+.93,z],[x+s*2.55,h/2+.93,z+dir*4],[x+s*2.55,h/2+.93,z+dir*6]],.044,ivory);
    }
    if(roof||parking){
      const offset=roof?-1.37:1.37;
      box(x+offset,1.4,z+dir*.1,2.69,2.8,.19,"wall");
      box(x,h,z+3.45*dir,5.8,.12,7.4,"plaster");
    }
  }
  for(const q of plan.ports){
    const {x,z,dir:s,kind}=q;
    if(kind==="vent"){
      box(x+s*.54,.56,z,.08,1.09,1.46,"plain",steel);
      box(x+s*.48,.56,z,.038,.93,1.3,"plain",dark);
      for(let i=0;i<7;i++)box(x+s*.45,.16+i*.13,z,.06,.038,1.23,"plain",steel);
      box(x+s*.43,1.08,z,.034,.046,.85,"neon",0x5ff5cd);
      plate("VENT",x+s*.42,1.33,z,.87,.29,-s*PI/2);
    }else if(kind==="stairs"){
      plate((q.to>floor?"▲ ":"▼ ")+levelCode(q.to),x,2.64,q.core.z-s*.12,1.37,.54,s>0?PI:0);
      box(x,2.63,q.core.z-s*.08,1.45,.6,.03,"plain",dark);
    }else if(kind==="lift"){
      box(x,h/2,26.63,3.6,h,.15,"plaster",steel);
      for(const side of sides){
        box(x+side*1.76,h/2,25.3,.13,h,2.7,"plaster",steel);
        box(x+side*1.56,1.26,24,.43,2.52,.18,"plain",teal);
        const leaf=new T.Group(),half=build(leaf);
        half.box(0,1.26,0,1.33,2.52,.11,"plaster",steel);
        half.box(0,1.05,0,1.33,.06,.16,"plain",ivory);
        half.finish();group.add(leaf);
        doors.push({q,side,leaf});
      }
      box(x,(h+2.52)/2,24,3.6,h-2.52,.2,"plain",dark);
      plate(q.name+" · "+levelCode(floor),x,2.95,23.88,2.74,.59,PI);
      for(let i=0;i<4;i++){
        const pos=x-.87+i*.58;
        plate(levelCode(B+i),pos,2.41,23.82,.48,.27,PI,"#111515");
        const led=glow(group,pos,2.29,23.74,.43,.27,0xff7630,1);signs.push({id:q.id,floor:B+i,led});
      }
      box(x,2.42,23.88,2.4,.28,.07,"plain",dark);
      if(roof)box(x,h,25.3,3.72,.16,2.86,"plaster");
    }
  }
  if(!roof)for(const z of [0,21.6,-22]){
    for(let x=-45;x<=45;x+=5){
      box(x,h-.19,z,.48,.17,2.16,"plain",dark);
      for(const s of sides)box(x+s*.11,h-.29,z,.093,.03,2.1,"neon",x%3?0xb4d7c9:0xce573d);
    }
    for(const s of sides)box(0,.011,z+1.63*s,79,.013,.077,"plain",accent);
    for(let j=0;j<3;j++)box(0,h-.22-j*.105,z-1.85,88,.087,.087,"plain",j?steel:red);
    for(let i=0;i<36;i++)box(-43+i*2.45,h-.26,z-1.85,.033,.53,.13,"plain",dark);
    for(const s of sides){
      const x=10*s;
      box(x,2.97,z,.12,.62,3.89,"plain",dark);
      for(const k of sides)plate("STAIRS  ·  "+levelCode(floor)+"  ·  LIFT",x+.073*k,2.97,z,3.8,.56,k*PI/2);
    }
  }
  const ripple=[];
  if(parking){
    for(const bay of plan.bays)for(const s of sides)box(bay.x+s*1.3,.009,bay.z,.075,.014,5.2,"plain",ivory);
    // The direction and parking bay numbers are painted onto the concrete,
    // with pipes and ducts against the ceiling rather than floating signs.
    for(const z of [-11.8,0,11.8])for(const x of [-35,-21,-7,7,21,35]){
      box(x,.012,z,.86,.014,2.01,"plain",0xb9bdac);
      for(const k of sides)box(x+k*.39,.013,z-.74,.085,.016,1.23,"plain",0xb9bdac,Math.PI*k*.27);
    }
    for(const z of [-11.8,11.8]){
      box(0,h-.43,z,91,.39,.71,"plaster",0x6f8787);
      for(let x=-43;x<44;x+=7){
        box(x,h-.69,z,1.4,.08,.55,"plain",dark);
        for(let v=0;v<6;v++)box(x-.59+v*.228,h-.739,z,.052,.026,.54,"plain",steel);
      }
      for(const k of sides){
        box(0,h-.57,z+k*.7,90,.095,.095,"plain",k>0?red:0x647e80);
        for(let x=-42;x<44;x+=8)box(x,h-.43,z+k*.7,.075,.28,.075,"plain",steel);
      }
    }
    for(const q of plan.pools){
      part(new T.CircleGeometry(1.95,32),q.x,.017,q.z,"plain",0x293f47,0,0,-PI/2);
      const g=new T.Group(),c=build(g);c.part(arc(.83,.018),0,.028,0,"plain",ivory,0,0,PI/2);c.finish();
      g.position.set(q.x,0,q.z);group.add(g);ripple.push(g);
    }
    box(0,1.55,39.78,5,3.1,.22,"plaster",steel);
    for(let i=0;i<18;i++)box(0,.18+i*.16,39.63,5,.04,.07,"plain",dark);
    plate("P  ·  EXIT",0,3.45,39.58,3,.57,PI);
    for(const {x} of ramps){
      box(x,2,0,7,.14,28.28,"plaster",steel,0,0,-Math.atan2(4,28));
      for(const s of sides)box(x+s*3.5,2.7,0,.21,1.4,28.28,"plaster",ivory,0,0,-Math.atan2(4,28));
    }
  }
  // Ground escape indicators correspond to authoritative route state.
  for(const [i,f,x,z,angle] of [[0,F1,0,56,PI],[1,F1,-67,-10,PI/2],[2,B,0,37,PI]])if(f===floor){
    for(const s of sides)box(x+s*.85*Math.cos(angle),.024,z-s*.85*Math.sin(angle),.14,.02,2.2,"plain",0xc0b47a,angle);
    box(x,.027,z,1.66,.021,.15,"plain",0xc0b47a,angle);
    const at={x:x+Math.sin(angle)*-.7,z:z+Math.cos(angle)*-.7};
    const mark=glow(group,at.x,1.91,at.z,.42,.42,0x9b442d,.66);
    exitIndicators.push({i,mark,x:at.x,z:at.z});
  }
  const entrance=new T.Group();group.add(entrance);
  if(floor===F1){
    const glass=build(entrance);
    glass.box(0,1.39,40,6,2.78,.23,"window");
    glass.box(0,1.28,39.84,6,.08,.09,"plain",steel);glass.finish();
    box(0,3.8,40,6,2,.27,"plain",dark);
    plate("HOSPITAL   ·   03:33",0,3.74,40.16,5,.87);
    plate("ทางออก  ·  EXIT",0,3.42,39.84,4,.77,PI);
    box(0,2.94,5.2,3.6,.71,.16,"plain",dark);
    for(const s of sides){
      box(3*s,1.67,40,.25,3.34,.31,"plain",steel);
      box(1.47*s,3.82,5.2,.04,1.96,.04,"plain",steel);
      plate("ประชาสัมพันธ์",0,2.94,5.2+s*.105,3.45,.68,s>0?0:PI);
      for(const z of [-40,40])for(let j=1;j<7;j++){
        const x=s*(7+5.4*j);
        box(x,2.1,z+Math.sign(z)*.16,4,2.35,.07,"window",0x597377);
        for(const k of sides)box(x+k*.84,2.1,z+Math.sign(z)*.21,.065,2.35,.07,"plain",steel);
      }
      for(const x of [-60,60])box(x,.012,0,6,.02,100,"plaster",0x596461);
      box(0,.012,s*47,124,.02,7,"plaster",0x606864);
      for(let i=-4;i<=4;i++){
        const x=i*13;
        box(x,2.7,s*52,.14,5.4,.14,"plain",dark);
        box(x,5.42,s*52,1.3,.1,.46,"neon",0xd1bd77);
      }
    }
    for(let i=0;i<13;i++)box(2.74+Math.sin(i*1.65)*.13,.014,5-i*.5,.128,.01,.25,"plain",0x71372e,i%2?.35:-.2);
    wire([[-1.9,4.76,5],[-1.6,3.12,5],[-2,2.87,4.7],[-2.1,1.2,4.9]],.023,dark);
    for(const [x,z,a,name] of [[0,59.7,PI,"ประตูหลัก"],[-69.7,-10,PI/2,"ฉุกเฉิน"]]){
      box(x,1.5,z,7.5,3,.23,"plaster",steel,a);
      plate(name,x+Math.sin(a)*.2,2.35,z+Math.cos(a)*.2,3.4,.74,a);
    }
  }
  if(roof){
    part(arc(13.7,.16,72),pad.x,.026,pad.z,"plain",0xf2bd62,0,0,PI/2);
    for(const s of sides)box(pad.x+3.67*s,.02,pad.z,1.68,.03,11,"plain",ivory);
    box(pad.x,.021,pad.z,7,.03,1.66,"plain",ivory);
    for(let i=0;i<20;i++){
      const x=pad.x+14*Math.sin(i*PI/10),z=pad.z+14*Math.cos(i*PI/10);
      box(x,.13,z,.24,.24,.24,"neon",0xff532e);glow(group,x,.23,z,1.8,1.8,0xff4523,.72);
    }
    for(const s of sides){
      box(36*s,5.9,-12,.18,11.8,.18,"plain",steel);
      for(const k of sides){
        box(36*s+k*.87,3.5,-12,.13,6.8,.13,"plain",steel,0,k*.10);
        for(let y=.6;y<6.9;y+=.75){
          box(36*s+k*.47,y,-12,.058,1.23,.058,"plain",steel,0,k*.74);
          box(36*s,y,-12,2.0,.046,.047,"plain",steel);
        }
      }
      for(let i=0;i<6;i++){
        box(36*s,7+i,-12,3-.42*i,.064,.065,"plain",steel);
        box(36*s,7+i,-12,.064,.065,2.3-.33*i,"plain",steel);
      }
      box(36*s,12.4,-12,.25,.3,.25,"neon",0x9a372e);
      glow(group,36*s,12.4,-12,1.7,1.7,0xff4b2a,.72);
    }
    // Painted maintenance lanes and edge guard rails sit on the existing
    // 1.1 m parapet; don't place decorative colliders in the walking route.
    for(const w of plan.walls.filter(w=>w.edge&&!w.fence)){
      box(w.x,1.28,w.z,w.w,.09,.075,"plain",dark,w.angle);
      for(let i=1;i<Math.ceil(w.w/4);i++){
        const u=-w.w/2+i*w.w/Math.ceil(w.w/4);
        box(w.x+(w.cos??1)*u,1.20,w.z+(w.sin??0)*u,.07,.22,.07,"plain",steel);
      }
    }
    for(const x of [24,30])for(const z of [-22,-20,-18])box(x,.018,z,.08,.018,1.3,"plain",0x8f9e95);
  }
  if(roof||floor===F1)for(let i=0;i<52;i++){
    const a=i*PI/26,x=Math.sin(a)*83,z=Math.cos(a)*74,H=9+Math.sin(i*2.73)*6;
    box(x,H/2-1,z,7,H+2,6,"plain",0x142333);
    for(let j=0;j<7;j++)box(x*.953+Math.sin(j*4),H-j*.75,z*.948,.46,.31,.37,"neon",j%3?0x436671:0xbb7945);
  }
  const rain=new T.Group();group.add(rain);
  if(roof||floor===F1){
    const points=[];
    for(let i=0;i<640;i++){
      const x=Math.sin(i*31.71)*14,z=Math.cos(i*3.89)*14,y=-3+13*((i*.618)%1);
      points.push(x,y,z,x+.035,y+.172,z);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
    rain.add(new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xbcdbef,transparent:true,opacity:.28,depthWrite:false})));
  }
  const devices=plan.devices.map(q=>{
    const obj=new T.Group(),part=build(obj);
    if(q.kind==="glass"){
      obj.add(new T.Mesh(new T.BoxGeometry(4,2.42,.12),new T.MeshBasicMaterial({transparent:true,opacity:.29,color:0x75bcc2,depthWrite:false})));
      obj.children[0].position.y=2.18;
      for(const s of sides)box(q.x+s*.97,2.2,q.z,.043,2.4,.16,"plain",steel);
    }else if(q.kind==="push"){
      furnishings(part,floor,{...q,kind:"cart",x:0,z:0});
      for(const s of sides)part.box(.68*s,.19,0,.28,.38,.6,"plain",dark);
    }else furnishings(part,floor,{...q,x:0,z:0});
    part.finish();group.add(obj);return {obj,q};
  });
  const supplies=[];
  for(const q of plan.spots){
    if(q.kind==="supply"||q.kind==="heal"){
      const obj=new T.Group(),m=build(obj);m.box(0,.16,0,.43,.32,.29,"plain",q.kind==="heal"?red:teal);
      m.box(0,.33,0,.35,.04,.06,"neon",ivory);m.box(0,.33,0,.064,.044,.23,"neon",ivory);
      m.finish();group.add(obj);obj.position.set(q.x,0,q.z);supplies.push({obj,q});
    }
  }
  for(const q of hospitalFeeds.filter(q=>q.floor===floor)){
    box(q.x,3.19,q.z,.053,.82,.053,"plain",steel);
    box(q.x,2.83,q.z,.31,.23,.47,"plain",dark,q.yaw);
    box(q.x,2.68,q.z,.08,.055,.08,"neon",red);
  }
  b.finish();
  const lights=Array.from({length:10},()=>{
    const mark=new T.Group(),m=build(mark);
    m.part(new T.OctahedronGeometry(.147),0,0,0,"neon",0xffc65a);
    glow(mark,0,0,0,1.2,1.2,0xffbd38,.78);m.finish();group.add(mark);return mark;
  });
  return {group,update(game,t,viewer,range){
    setDetail(viewer,range);
    rain.visible=viewer.floor===floor&&(roof||floor===F1&&(Math.abs(viewer.x)>51||Math.abs(viewer.z)>41));
    if(rain.visible)rain.position.set(viewer.x,1.8-(t*8)%4,viewer.z);
    const state=game.hospital;
    for(const {obj,q} of devices){
      const pose=devicePose(q,state);
      obj.visible=!state.used.includes(q.id);
      if(q.kind==="curtain")obj.scale.x=pose.w/q.w;
      const at=obj.position.x||pose.x;
      obj.position.set(at+(pose.x-at)*.18,0,pose.z);
    }
    entrance.visible=!!state.closed.front;
    for(const [id,lamp] of theatreLights)lamp.visible=!!state.lights[id];
    for(const {r,lit} of roomLights)lit.visible=!!state.lights[r.code]&&Math.hypot(r.x-viewer.x,r.z-viewer.z)<55;
    for(const d of roomDoors){
      const {q,leaf,W,A}=d,target=state.closed[q.id]?0:W+.04;
      d.slide+=(target-d.slide)*.42;
      if(Math.abs(target-d.slide)<.015)d.slide=target;
      leaf.visible=target===0||d.slide<W;
      if(leaf.visible)leaf.position.set(q.x+Math.cos(A)*d.slide,0,q.z-Math.sin(A)*d.slide);
    }
    for(const {i,mark,x,z} of exitIndicators){
      const prepared=state.routes?.includes(i),at=state.routeReadyAt?.[i];
      const ready=at!=null&&(state.liftClock??0)>=at;
      mark.material.color.setHex(ready?0x68bc82:prepared?0xc49e59:0x9b442d);
      mark.visible=Math.hypot(viewer.x-x,viewer.z-z)<42;
    }
    for(const obj of ripple)obj.scale.setScalar(.37+(t*.7)%1.55);
    for(const {obj,q} of supplies)obj.visible=!state.used.includes(q.id);
    const riders=[game.ghost,game.partner,...Object.values(game.players)].map(p=>p?.transit).filter(a=>a?.kind==="lift");
    for(const {q,side,leaf} of doors){
      const ride=riders.find(a=>a.car===q.id&&Math.abs(a.y-elevation(floor))<.1);
      const open=hospital.liftDoorOpen?.(state,q.id,floor)??ride?.open??0;
      leaf.position.set(q.x+side*(.67+open*1.25),1e-3,24);
    }
    for(const {id,floor,led} of signs)led.visible=game.installed>=2&&state.cars[id]===floor;
    const tasks=viewer?.job?[...currentTasks(game,viewer),...escapeTasks(state)].filter(q=>q.floor===floor):[];
    for(const [i,mark] of lights.entries()){
      const q=tasks[i];mark.visible=!!q;
      if(q){mark.position.set(q.x,1.46+.09*Math.sin(t*3),q.z);mark.rotation.y=t*2;}
    }
  }};
}
// Only the duct is a cutaway. The lift car moves inside the hospital scene.
export function travelShot(build,sign){
  const scene=new T.Scene(),tunnel=new T.Group(),cab=new T.Group();
  scene.background=new T.Color(0x020606);
  scene.add(tunnel);
  const duct=build(tunnel),lift=build(cab);
  const hands=[],doors=[];
  for(const s of sides){
    duct.box(s*.62,.56,-4,.06,1.15,11,"plaster",steel);
    duct.box(0,.55+s*.56,-4,1.28,.06,11,"plaster",steel);
    for(let i=0;i<13;i++){
      const z=1-i*.81;
      duct.box(.576*s,.54,z,.034,1.08,.065,"plain",dark);
      duct.box(0,.55+s*.506,z,1.17,.04,.065,"plain",dark);
      for(const y of [.18,.89])duct.box(.547*s,y,z,.03,.032,.03,"plain",ivory);
    }
    const hand=new T.Group(),arm=build(hand);
    arm.part(new T.CylinderGeometry(.065,.09,.47,8),0,0,.24,"plain",teal,0,0,PI/2);
    arm.ball(0,0,-.043,.065,.039,.091,"plain",0xcda079);
    for(let j=0;j<4;j++)arm.ball(s*(j-1.5)*.027,-.012,-.136,.014,.019,.064-j*.004,"plain",0xd1a37f);
    arm.ball(-s*.061,-.007,-.063,.021,.028,.048,"plain",0xc89672);
    arm.finish();tunnel.add(hand);hands.push(hand);

    lift.box(s*1.34,1.6,-.43,.08,3.2,2.43,"plaster",steel);
    lift.box(s*1.27,1,-.43,.05,.08,2.43,"plain",ivory);
    const door=new T.Group(),leaf=build(door);
    leaf.box(0,1.45,0,1.33,2.9,.08,"plaster",steel);
    leaf.box(-s*.65,1.45,.052,.035,2.9,.04,"plain",dark);
    leaf.box(0,.83,.052,1.29,.047,.04,"plain",teal);
    leaf.finish();cab.add(door);doors.push(door);
  }
  duct.box(0,.54,-9,1.22,1.1,.06,"neon",0x8bc4a9);
  for(let i=0;i<8;i++)duct.box(0,.08+i*.135,-8.89,1.2,.085,.06,"plain",dark);
  lift.box(0,0,-.43,3,.08,2.43,"tile");lift.box(0,3,-.43,3,.08,2.43,"plain",dark);
  lift.box(0,1.56,.77,2.7,3.12,.12,"plaster",steel);
  lift.box(0,2.6,-1.5,2.62,.72,.12,"plain",dark);
  const indicators=[];
  for(let i=0;i<4;i++){
    const m=new T.Mesh(new T.BoxGeometry(.27,.053,.013),new T.MeshBasicMaterial({color:0xff843c}));
    m.position.set(-.81+i*.54,2.38,-1.41);cab.add(m);indicators.push(m);
    lift.part(new T.PlaneGeometry(.46,.32),-.81+i*.54,2.61,-1.42,sign(levelCode(i+B),"#1a2220","#eeffea"));
  }
  duct.finish();lift.finish();
  return {scene,cab,pose(camera,p,u){
    const a=p.transit,v=1-a.remaining/a.duration,phase=v*PI*6;
    if(a.kind==="lift"){
      cab.visible=a.remaining>=.6&&a.duration-a.remaining>=a.wait+.6;
      cab.position.set(a.cabX??a.end.x,a.y??elevation(p.floor),25.76);
      doors.forEach((door,i)=>door.position.set((i?1:-1)*(.668+1.35*(a.open||0)),0,-1.65));
      indicators.forEach((m,i)=>m.visible=i+B===Math.round(p.floor+v*(a.end.floor-p.floor)));
      return;
    }
    u.lamp.value=1.25;u.power.value=.35;u.blind.value=u.ghostSight.value=0;
    u.exposure.value=1.65*Math.min(1,v*10,(1-v)*10);
    const z=.7-8.44*v;
    camera.position.set(.033*Math.sin(phase),.425+.037*Math.cos(phase*2),z);
    camera.rotation.set(-.24-.084*Math.sin(phase),0,.026*Math.sin(phase),"YXZ");
    hands.forEach((hand,i)=>{
      const t=phase+i*PI;
      hand.position.set((i?1:-1)*.238,.124+.06*Math.sin(t),z-.47-.161*Math.cos(t));
      hand.rotation.x=.35+.13*Math.sin(t);
    });
  }};
}
