import {exitChoreography} from "./exit-motion.js";
import {roofDeck,roofRoom} from "./hospital-roof-finish.js";
import {roofModel} from "./hospital-roof-models.js";
import {inpatientModel} from "./hospital-inpatient-models.js";
import {finishInpatient,finishInpatientRoutes,zoneColors} from "./hospital-inpatient-finish.js";
import { HUNTER_VISUAL_RANGE } from "./hunter-vision-range.js";
import {clinicGraphic,finishClinic,finishOutpatientRoutes,outpatientSign} from "./hospital-opd-finish.js";
import {outpatientModel} from "./hospital-opd-models.js";
import {finishDepartment,finishGarage} from "./hospital-b1-finish.js";
import { basementModel } from "./hospital-b1-models.js";
import { basementControlOffset } from "./hospital-basement.js";
import {parkingShutter,hospitalWorkPhase,followQuestPose,helicopterLanding,hospitalAircraftPose,hospitalFlarePose} from "./quest-motion.js";
import * as T from "three";
import { mergeGeometries,mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { B,F1,F2,ROOF,hospitalPlans,outlines,levelCode,cores,grounds,pad,devicePose,elevation,ceiling,hospitalFeeds } from "./hospital-plan.js";
import * as hospital from "./hospital.js";
import { hospitalHideVisual,hospitalInspect } from "./hospital-hide-motion.js";
import { drawSignText } from "./sign-text.js";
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
  if(/ฉุกเฉิน|กู้ชีพ|รถกู้ชีพ/.test(name))return "emergency";
  if(/ขยะติดเชื้อ/.test(name))return "waste";
  if(/เครื่องกำเนิดไฟ|เครื่องสำรอง/.test(name))return "generator";
  if(/ห้องไฟ|ห้องควบคุมเครื่องลิฟต์|เครื่องลิฟต์/.test(name))return "electrical";
  if(/ปั๊มน้ำ|ถังน้ำ/.test(name))return "pump";
  if(/เสาอากาศ/.test(name))return "radio";
  if(/ห้องเก็บศพ/.test(name))return "morgue";
  if(/ชันสูตร/.test(name))return "autopsy";
  if(/ไอซียู|ICU/.test(name))return "icu";
  if(/เตรียมผ่าตัด|พักฟื้น/.test(name))return "recovery";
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
  if(/จิตเวช/.test(name))return "psychiatric";
  if(/วอร์ด|ผู้ป่วยรวม/.test(name))return "ward";
  return r.style||"store";
}
// Authoritative shelter metadata takes precedence over appearance. A
// cupboard cannot become a toilet, freezer or stove when the host still
// permits a survivor to occupy it.
export function furnishingContext(p,plan){
  const r=plan.rooms.find(r=>(!p.roomName||p.roomName===r.name)&&Math.abs(p.x-r.x)<r.w/2+.01&&Math.abs(p.z-r.z)<r.d/2+.01);
  const dep=department(r),shelter=plan.spots.find(q=>q.kind==="hide"&&q.shelter?.kind===p.kind&&q.shelter.x===p.x&&q.shelter.z===p.z);
  const family=r?plan.props.filter(q=>q.roomName===r.name&&Math.abs(q.x-r.x)<r.w/2+.01&&Math.abs(q.z-r.z)<r.d/2+.01):[];
  const shelterAt=q=>plan.spots.some(s=>s.kind==="hide"&&s.shelter?.kind===q.kind&&s.shelter.x===q.x&&s.shelter.z===q.z);
  const wallSide=r&&p.x<r.x?-1:1;
  let role="default";
  if(p.kind==="scanner"){
    const scanners=family.filter(q=>q.kind==="scanner");
    role=scanners.indexOf(p)===0?"primary":scanners.indexOf(p)%2?"console":"film";
  }
  if(dep==="toilet"){
    const sanitary=family.find(q=>(q.kind==="cart"||q.kind==="shelf")&&!shelterAt(q));
    if(p===sanitary)role="wc";
    else if(p.kind==="station"&&!sanitary)role="sink-wc";
  }
  if((dep==="surgery"||dep==="autopsy")&&p.kind==="bed"){
    const beds=family.filter(q=>q.kind==="bed"),main=beds.find(shelterAt)??beds[0];
    role=p===main?"procedure":shelter?"default":"anesthesia";
  }
  if(dep==="kitchen"&&p.kind==="shelf"&&!shelter){
    const shelves=family.filter(q=>q.kind==="shelf"&&!shelterAt(q));
    role=shelves.indexOf(p)===0?"coldstore":wallSide>0?"range":"prep";
  }
  if(dep==="morgue"&&p.kind==="shelf"&&!shelter)role=wallSide>0?"mortuary":"records";
  if(dep==="laundry"&&!p.model&&p.kind==="unit")role=family.filter(q=>q.kind==="unit").indexOf(p)%2?"dryer":"washer";
  if(p.model==="washer"||p.model==="dryer")role=p.model;
  if(p.model==="stretcher")role="transfer";
  if(p.model==="autopsy")role="procedure";
  return {...p,dept:dep,wallSide,role,shelter:shelter?.id};
}
export function furnishings(b,floor,p){
  if(floor===ROOF&&p.model)return roofModel(b,p);
  if(p.model&&floor===F2)return inpatientModel(b,p);
  if(p.model)return floor===F1?outpatientModel(b,p):basementModel(b,p);
  const {kind,x,z,w,d,dir=1,variant,dept="store",wallSide=1,role="default",shelter,route}=p;

  const {box,part,ball,wire}=b;
  const block=(u,y,v,a,h,c,color,mat="plain",angle=0,rz=0,rx=0)=>box(x+u,y,z+v*dir,a,h,c,mat,color,angle,rz,rx);
  const round=(u,y,v,r0,r1,h,color,mat="plain",rx=0)=>part(new T.CylinderGeometry(r0,r1,h,12),x+u,y,z+v*dir,mat,color,0,0,rx);
  const cable=(pts,width,color)=>wire(pts.map(([u,y,v])=>[x+u,y,z+dir*v]),width,color);
  const wheel=(u,v,r)=>part(new T.CylinderGeometry(r,r,.13,12),x+u,r,z+v,"plain",0x161b1e,0,PI/2);
  const lamp=(u,y,v,a,h,c,color)=>block(u,y,v,a,h,c,color,"neon");
  const toilet=(u=0,v=0)=>{
    const porcelain=0xb8c7be;
    block(u,.17,v+.02,.42,.32,.53,porcelain);
    ball(x+u,.42,z+(v+.14)*dir,.3,.14,.268,"plain",porcelain);
    part(arc(.21,.041,20).scale(1.15,1,1),x+u,.54,z+(v+.14)*dir,"plain",porcelain,0,0,PI/2);
    part(new T.CircleGeometry(.17,20).scale(1.15,1,1),x+u,.522,z+(v+.14)*dir,"plain",0x30484a,0,0,-PI/2);
    block(u,.68,v-.207,.56,.59,.29,porcelain);
    block(u,.985,v-.207,.61,.061,.32,porcelain);
    block(u+.19,.85,v-.365,.10,.027,.04,steel);
    block(u,.42,v-.19,.16,.28,.19,porcelain);
  };
  switch(kind){
    case "exitControl":{
      // Shares the exact .42×.42 solid authored footprint. The control
      // faces the approach, east for emergency and north for other exits.
      box(x,.08,z,.42,.16,.42,"plain",steel);
      box(x,.62,z,.20,1.10,.20,"plain",0x576d6b);
      box(x,1.14,z,.39,.34,.39,"plain",0x576d6b);
      const east=route===1,fx=x+(east?.202:0),fz=z-(east?0:.202);
      box(fx,1.17,fz,east?.026:.31,.24,east?.31:.026,"plain",dark);
      box(fx+(east?.018:0),1.27,fz-(east?0:.018),east?.022:.12,.048,east?.12:.022,"plain",ivory);
      break;
    }
    case "tree":
      block(0,2,0,.49,4,.46,0x433929);
      for(const s of sides)ball(s*.64,4.60+s*.5,.07,1.83,2.13,1.81,"plaster",0x244234);
      break;
    case "booth":
      block(0,1.52,0,w,3.04,d,teal,"plaster");
      block(0,1.84,0,w+.1,1.13,d+.09,0x192531);
      block(0,3.1,0,w+.43,.21,d+.42,steel);
      break;
    case "scanner":{
      const a=w*.83,glass=0x66877e;
      if(role!=="primary"){
        // One examination machine per room. The spare authored equipment
        // footprints instead contain the console and film/storage cabinets.
        block(0,.48,0,w-.12,.93,d-.10,steel,"plaster");
        block(0,.965,0,w,.065,d,ivory);
        for(const k of sides)for(let j=0;j<3;j++){
          block(k*(w/2-.035),.22+j*.28,0,.056,.24,d*.82,0x7f958e);
          block(k*(w/2-.008),.29+j*.28,0,.024,.037,d*.34,dark);
        }
        if(role==="console"){
          block(0,1.15,-d*.28,.12,.32,.15,steel);
          block(0,1.48,-d*.28,a,.49,.16,dark);
          block(0,1.49,-d*.28-dir*.09,a-.11,.37,.02,glass);
          for(let j=0;j<4;j++)block(0,1.39+j*.06,-d*.28-dir*.103,a*.67,.016,.012,dark);
          block(0,1.04,-d*.07,a*.79,.05,.34,dark);
          block(.28,1.04,d*.23,.12,.053,.24,0x5e6f67);
        }else{
          for(const k of sides){
            block(k*w*.24,1.49,0,w*.39,1.04,d*.86,0x788b82,"plaster");
            for(let j=0;j<7;j++)block(k*w*.43,1.07+j*.125,0,.04,.025,d*.71,steel);
          }
        }
      }else if(dept==="xray"){
        block(0,.35,0,a,.62,d*.72,steel);
        block(0,.76,0,a,.14,d*.81,ivory);
        block(-a*.40,1.94,-d*.30,.16,2.06,.21,steel);
        block(0,2.87,-d*.30,a,.14,.58,steel);
        block(.21,2.64,-d*.25,.48,.31,.44,ivory);
        block(.21,2.47,-d*.25,.32,.05,.34,dark);
        cable([[-a*.4,2.55,-d*.27],[-.16,2.94,-d*.32],[.21,2.79,-d*.25]],.016,dark);
      }else{
        // Actual annular gantry. Its bore is aligned with the patient
        // couch; the support base bears the gantry, not a floating torus.
        const depth=dept==="mri"?.88:.37,outer=Math.min(.555,w*.445),inner=.37;
        const annulus=new T.Shape();annulus.absarc(0,0,outer,0,PI*2,false);
        const hole=new T.Path();hole.absarc(0,0,inner,0,PI*2,true);annulus.holes.push(hole);
        const geo=new T.ExtrudeGeometry(annulus,{depth,bevelEnabled:true,bevelThickness:.025,bevelSize:.018,bevelSegments:1,curveSegments:18});
        geo.translate(0,0,-depth/2);
        const indexed=mergeVertices(geo);geo.dispose();
        part(indexed,x,1.31,z+d*.29*dir,"plain",dept==="mri"?0xaab9bb:0xc4cbb8);
        block(0,.35,d*.29,a,.68,Math.min(d*.62,depth+.10),steel,"plaster");
        for(const k of sides){
          const v=d*.29+k*(depth/2+.03);
          part(arc(inner+.025,.024,24),x,1.31,z+v*dir,"plain",dept==="mri"?0x697e7b:0x587f7b);
          block(k*(outer-.07),1.00,d*.29,.10,.37,depth+.08,steel);
        }
        block(0,.42,-d*.12,.53,.76,d*.59,steel,"plaster");
        block(0,.855,-d*.12,.66,.105,d*.74,0xb7c5ba);
        block(0,.925,-d*.34,.60,.041,.35,0xaab8b0);
        block(-outer*.75,1.65,d*.29-depth*.60,.14,.19,.05,dark);
        lamp(-outer*.75,1.68,d*.29-depth*.65,.072,.052,.025,0x72a78f);
      }
      break;
    }
    case "bed":
      if(role==="anesthesia"){
        // The other footprint supports a machine/tray; no duplicate
        // operating table. Only the procedure bed remains a shelter.
        block(0,.11,0,w*.83,.12,d*.79,steel);
        block(0,.52,.18,w*.80,.82,d*.46,0x809590,"plaster");
        block(0,.97,.18,w*.86,.09,d*.49,steel);
        block(0,1.34,.34,w*.68,.50,.36,0xb0b9ab);
        block(0,1.39,.10,w*.53,.29,.025,dark);
        for(let i=0;i<8;i++)lamp(-.27+i*.076,1.39+Math.sin(i*2.2)*.043,.08,.07,.021,.012,0x6aab8e);
        for(const v of [-.71,-.42])round(-.28,.70,v,.13,.13,1.18,0x7c8e79);
        block(.30,1.22,-.47,.25,.08,.51,steel);
        cable([[.16,1.24,.34],[.41,1.10,.12],[.36,.89,-.48]],.021,0x9eaba3);
        break;
      }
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
      const sheet=({icu:0x7aabaa,isolation:0x8ea6a1,vip:0x9db2b5,exam:0xd3d2b3,surgery:0x407d79,autopsy:0x5b726f,recovery:0x9ba7ac,psychiatric:0xb2ad96,emergency:0x819f93})[dept]??(floor===F2?0x849992:0x537e85);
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
      if(role==="procedure"){
        // Operating/postmortem table uses a fitted dark pad and positioning
        // supports; underside is kept clear at .30 m for real hiding.
        block(0,.80,.03,.88,.10,1.88,dept==="autopsy"?0x9bafaa:0x416f69);
        for(const k of sides)block(k*.44,.79,-.17,.24,.056,.66,steel);
        block(0,.84,-.80,.62,.07,.34,dept==="autopsy"?steel:0x769a92);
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
      if(kind==="cart"&&role==="wc"){toilet();break;}
      if(kind==="station"&&role==="sink-wc"){
        // A side-door room may have only a cupboard; keep its genuine
        // shelter and fit the sink/porcelain toilet in the 2x.8 station.
        const u=-.48;
        block(u,.47,0,.87,.91,d-.055,steel,"plaster");
        block(u,.95,0,.89,.075,d-.035,ivory);
        block(u,.99,0,.60,.024,.50,0x617b76);
        block(u,.996,0,.43,.018,.34,0x3a5556);
        round(u,1.10,.18,.026,.024,.23,steel);
        block(u,1.21,.10,.039,.04,.15,steel);
        block(u,1.39,.31,.59,.50,.045,0x5c787b);
        toilet(.49,-.018);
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
        block(s*w*.23,y,-d*.46,w*.41,.23,.025,steel);
        block(s*w*.23,y+.04,-d*.49,Math.min(.23,w*.22),.028,.025,dark);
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
        }else if(["generator","power","electrical","pump","radio"].includes(dept)){
          block(0,1.19,.12,1.69,.36,.51,steel);
          for(let i=0;i<5;i++){block(-.64+i*.31,1.40,.035,.22,.055,.18,dark);lamp(-.64+i*.31,1.43,.035,.066,.028,.055,i%3?0x719989:red);}
          block(.72,1.42,-.18,.06,.27,.07,red);
          if(dept==="pump")for(const u of [-.35,.15]){part(arc(.11,.016,14),x+u,1.39,z+.05*dir,"plain",ivory,0,0,PI/2);block(u,1.40,.05,.026,.022,.125,red,"plain",u*.7);}
          if(dept==="electrical")for(let i=0;i<6;i++)block(-.73+i*.25,1.34,.26,.14,.12,.08,i%2?dark:steel);
          if(dept==="radio")block(.61,1.65,.17,.025,.64,.028,steel);
        }else if(dept==="morgue"){
          block(0,1.03,0,w*.93,.055,d*.86,steel);block(-.68,1.08,.22,.37,.07,.28,ivory);
          block(.40,1.08,-.02,.47,.035,.29,0x727c73);
        }else if(dept==="waste"){
          for(const k of sides){block(k*.45,1.14,0,.69,.27,.68,k>0?0xb39e48:0x8f4d3e);block(k*.45,1.29,0,.72,.045,.70,dark);}
        }else if(dept==="canteen"||dept==="staff"||dept==="wait"||dept==="emergency"){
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
      if(role==="wc"){toilet();break;}
      if(role==="coldstore"){
        // Full-height refrigeration and smaller prep table, not four
        // identical stovetops. Cabinet stays inside the authored footprint.
        block(0,1.12,0,a,2.24,c,0xb8c4bb,"plain");
        for(const k of sides)block(-wallSide*a*.49,1.13,k*c*.245,.035,2.12,c*.46,0x93aaa0);
        for(const k of sides)block(-wallSide*(a*.5+.024),1.28,k*c*.054,.043,.33,.049,dark);
        block(-wallSide*a*.51,2.08,0,.039,.075,c*.29,steel);
      }else if(role==="range"||role==="prep"){
        block(0,.52,0,a,1.04,c,steel,"plaster");
        block(0,1.09,0,w,.055,d,role==="range"?dark:ivory);
        if(role==="range"){
          for(const v of [-d*.34,-d*.12,d*.12,d*.34])part(arc(.205,.023,16),x,1.135,z+v*dir,"plain",steel,0,0,PI/2);
          round(0,1.31,d*.34,.16,.15,.31,steel);
        }else{block(0,1.12,0,.70,.03,.81,0x84674e);block(.19,1.16,.07,.10,.033,.57,steel,"plain",.31);}
        for(let j=0;j<3;j++)block(-wallSide*w*.49,.73,-d*.32+j*d*.32,.035,.49,d*.27,dark);
      }else if(role==="mortuary"){
        block(0,1.14,0,a,2.28,c,0x8fa29f,"plain");
        const face=-wallSide*(a/2+.012);
        for(let row=0;row<3;row++)for(const k of sides){
          const v=k*c*.235,y=.39+row*.745;
          block(face,y,v,.044,.68,c*.445,0x9bafaa,"plain");
          block(face-wallSide*.03,y+.05,v,.055,.055,c*.16,dark);
          block(face-wallSide*.03,y+.245,v+.13,.02,.075,.13,ivory);
          for(const t of sides)block(face-wallSide*.038,y+.24*t,v,.04,.029,c*.30,steel);
        }
      }else if(dept==="laundry"&&wallSide>0&&!shelter){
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
        if(!shelter)for(const k of sides){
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
      const van=kind==="ambulance",service=van&&(floor===B||floor===F1),paint=van?ivory:[0x426273,0x815648,0x939f9b][variant||0];
      if(floor===B)block(0,.006,0,2.34,.008,4.99,0x423f39);
      block(0,.70,0,2.18,.69,4.78,paint,service?"plain":"plaster");
      block(0,1.13,-1.54,2.10,.18,1.22,paint,service?"plain":"plaster");
      block(0,1.16,1.61,2.05,.15,1.05,paint,"plaster");
      block(0,1.34,variant===2&&!van?-.33:.18,1.93,.57,variant===2&&!van?1.58:2.53,0x18282b);
      block(0,1.67,variant===2&&!van?-.32:.19,2.01,.13,variant===2&&!van?1.42:2.27,paint,"plaster");
      block(0,1.40,-1.12,1.92,.055,.78,0x1d383e,"plain",0,0,dir*.68);
      if(variant!==2||van)block(0,1.40,1.49,1.92,.055,.64,0x203238,"plain",0,0,-dir*.65);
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
          wheel((floor===B?1.065:1.1)*s,1.53*k,.39);
          part(new T.CylinderGeometry(.21,.21,.14,10),x+(floor===B?1.074:1.105)*s,.39,z+1.53*k,"plain",steel,0,PI/2);
          if(floor!==B&&floor!==F1)block(1.53*s,.009,.5*k,.085,.016,4.78,0xd4bd83);
        }
      }
      for(const v of [-2.39,2.39])block(0,.42,v,2.24,.13,.14,dark);
      block(0,.74,-2.405,1.25,.22,.06,dark);
      for(let i=0;i<7;i++)block(-.48+i*.16,.74,-2.447,.026,.17,.03,steel);
      block(0,.46,-2.445,.48,.12,.022,ivory);
      block(0,.58,2.447,.48,.12,.022,ivory);
      for(const k of sides)block(k*.64,1.234,.82,.023,.026,1.43,dark);
      if(service){
        block(0,1.50,-.92,2.11,.76,.078,0x213435);
        for(const s of sides){
          block(s*1.021,1.59,-1.021,.09,.70,.09,ivory, "plain",0,0,dir*.37);
          block(s*1.047,.949,-1.21,.092,.115,2.22,red);
        }
        block(0,1.865,-.881,2.14,.176,.61,ivory);
        block(0,1.22,-1.898,.52,.024,.139,red);
        block(0,1.22,-1.898,.139,.024,.48,red);
      }
      if(variant===1&&!van){
        block(0,1.47,.69,2.02,.86,3.14,0x203238);
        block(0,1.94,.66,2.07,.11,3.29,paint);
        for(const s of sides){
          for(const v of [-.85,.17,1.14,2.20])block(s*1.015,1.47,v,.055,.86,.11,paint);
          block(s*.77,2.025,.67,.065,.064,2.52,dark);
          block(s*.93,1.31,2.285,.113,.66,.087,red);
        }
      }
      if(variant===2&&!van){
        // Short cab, recessed cargo bed and tailgate.
        block(0,1.32,.424,2.05,.63,.09,paint);
        block(0,1.24,1.47,1.96,.052,1.81,0x354043);
        for(const s of sides)block(s*1.012,1.22,1.44,.128,.391,1.85,paint);
        block(0,1.223,2.33,2.02,.39,.092,paint);
      }
      if(van){
        block(0,1.53,.87,2.25,1.77,3.09,ivory);
        block(0,1.13,.87,2.27,.24,3.1,red);
        if(service)block(0,1.59,2.42,.033,1.57,.023,dark);
        if(service)for(const s of sides){
          block(s*.526,1.88,2.426,.82,.62,.026,dark);
          block(s*.526,1.88,2.442,.42,.12,.012,red);
          block(s*.526,1.88,2.442,.12,.42,.012,red);
        }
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
      for(let j=0;j<26;j++)block(w*.49,.08+j*.117,0,.05,.08,d,steel);
      for(const s of sides)block(w*.31,.9,(d/2-.13)*s,.24,1.8,.24,0xffb43b);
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
        block(0,.88,0,w-.09,1.48,d-.045,role==="washer"?ivory:steel);
        for(const v of [-d*.23,d*.23]){
          part(arc(Math.min(.34,w*.29),.05,18),x-wallSide*w*.49,.79,z+v*dir,"plain",steel,-wallSide*PI/2);
          part(new T.CircleGeometry(Math.min(.29,w*.25),18),x-wallSide*w*.51,.79,z+v*dir,"plain",dark,-wallSide*PI/2);
          block(-wallSide*w*.46,1.38,v,.045,.08,.4,0x4c6967);
        }
      }else if(dept==="electrical"){
        block(0,1.10,0,w-.06,2.04,d-.065,0x718780,"plain");
        for(const k of sides){
          const face=-wallSide*w*.49;
          block(face,1.48,k*d*.23,.025,.46,d*.34,dark);
          for(let j=0;j<4;j++)block(face-wallSide*.02,1.39+j*.092,k*d*.23,.028,.037,d*.21,0xa9b9ab);
          block(face,1.05,k*d*.23,.04,.14,.10,red);
        }
      }else if(dept==="pump"){
        round(0,1.72,d*.21,.22,.22,.41,steel);
        round(0,1.92,d*.21,.25,.25,.055,dark);
        block(0,1.55,-d*.21,w*.55,.32,.34,0x456e68);
        part(arc(.21,.034,18),x,1.77,z-d*.21*dir,"plain",red,0,0,PI/2);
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
// Shared meshes are batched by 20 m zones. Only silhouette geometry
// is built for the whole floor. Detailed cells are built as they enter
// the active viewing range, and distant inactive detail can be reclaimed.
function fixtures(group,plan,floor,build){
  const assets=new Map(),cells=new Map(),cupboardModels=new Map();
  const matrix=new T.Matrix4(),owned=new Set();
  let updateNo=0;
  for(const source of plan.props){
    if(["stairwell","lift","ramp","mast"].includes(source.kind))continue;
    const p=["scanner","station","shelf","unit","bed","bench","cart"].includes(source.kind)?furnishingContext(source,plan):source;
    const key=[p.kind,p.model,p.w,p.d,p.dir,p.variant,p.bell,p.route,p.dept,p.role,p.model||p.kind==="shelf"||p.kind==="unit"?p.wallSide:0,p.model==="partition"||p.model==="stallDoor"?p.roomName:"",!!p.shelter].join("/");
    const zone=[Math.floor(p.x/20),Math.floor(p.z/20)].join("/");
    if(!cells.has(zone))cells.set(zone,{x:Math.floor(p.x/20)*20+10,z:Math.floor(p.z/20)*20+10,items:new Map(),used:0});
    const items=cells.get(zone).items;if(!items.has(key))items.set(key,[]);
    items.get(key).push(p);
  }
  for(const cell of cells.values()){
    const simple=new T.Group(),lod=build(simple);
    group.add(simple);cell.simple=simple;
    for(const items of cell.items.values())for(const p of items){
      const h=({divider:2.28,openLeaf:2.28,screen:2.05,ct:2.19,mri:2.3,partition:2.27,stallDoor:2.27,washer:2.1,dryer:2.1,switchboard:2.6,reservoir:2.9,porcelain:1})[p.model]??(({car:1.6,ambulance:2.4,bed:p.role==="anesthesia"?1.60:.85,shelf:2.2,tank:3,tree:5,pillar:ceiling(floor),unit:1.65,scanner:p.role==="primary"?1.95:1.55})[p.kind]||1);
      const tint=p.kind==="bed"?ivory:p.kind==="car"?0x536d70:p.kind==="shelf"?0x627d76:steel;
      lod.box(p.x,h/2,p.z,p.w,h,p.d,"plain",tint);
    }
    lod.finish();
  }
  function cupboardModel(p){
    const key=[p.w,p.d,p.wallSide,p.dept].join("/");
    if(cupboardModels.has(key))return cupboardModels.get(key);
    // Two real leaves hinge from the lower compartment. A 10 cm
    // central gap preserves a narrow, believable peek from inside.
    const c=p.d-.055,depth=c/2-.085,models=[];
    for(const k of sides){
      const leaf=new T.Group(),lb=build(leaf);
      lb.box(0,.61,-k*depth/2,.052,1.14,depth,"plaster",p.dept==="pharmacy"?ivory:0x627d76);
      lb.box(-p.wallSide*.046,.83,-k*(depth-.13),.042,.18,.045,"plain",dark);
      lb.finish();models.push({k,leaf});
    }
    cupboardModels.set(key,models);return models;
  }
  function makeDetail(cell){
    if(cell.detail)return;
    const detail=new T.Group(),merged=new Map();
    cell.detail=detail;cell.cupboards=[];group.add(detail);cell.used=updateNo;
    for(const [key,items] of cell.items){
      if(!assets.has(key)){
        const model=new T.Group(),b=build(model);
        furnishings(b,floor,{...items[0],x:0,z:0});b.finish();assets.set(key,model);
      }
      for(const mesh of assets.get(key).children){
        if(items.length>=4){
          const copies=new T.InstancedMesh(mesh.geometry,mesh.material,items.length);
          items.forEach((p,i)=>copies.setMatrixAt(i,matrix.makeTranslation(p.x,0,p.z)));
          detail.add(copies);
        }else{
          if(!merged.has(mesh.material))merged.set(mesh.material,[]);
          for(const p of items)merged.get(mesh.material).push(mesh.geometry.clone().translate(p.x,0,p.z));
        }
      }
      for(const p of items)if(p.kind==="shelf"&&p.shelter!=null){
        const leaves=cupboardModel(p).map(({k,leaf})=>{
          const copy=leaf.clone();copy.position.set(p.x-p.wallSide*(p.w/2-.045),0,p.z+k*(p.d/2-.075));detail.add(copy);return {k,copy};
        });
        cell.cupboards.push({id:p.shelter,wallSide:p.wallSide,leaves});
      }
    }
    for(const [material,shapes] of merged){
      const geometry=mergeGeometries(shapes);
      if(geometry){detail.add(new T.Mesh(geometry,material));owned.add(geometry);for(const shape of shapes)shape.dispose();}
      else for(const shape of shapes){detail.add(new T.Mesh(shape,material));owned.add(shape);}
    }
  }
  function releaseDetail(cell){
    if(!cell.detail)return;
    cell.detail.traverse(mesh=>{
      if(owned.delete(mesh.geometry))mesh.geometry.dispose();
      if(mesh.isInstancedMesh)mesh.dispose();
    });
    group.remove(cell.detail);cell.detail=null;cell.cupboards=[];
  }
  return (viewer,range,game)=>{
    updateNo++;
    const sameFloor=viewer.floor===floor||viewer.transit?.end?.floor===floor;
    const activeRange=sameFloor?range:0;
    const warm=[],inactive=[];
    const openings=new Map();
    for(const p of Object.values(game?.players||{})){
      const hide=p?.hospitalHide;
      if(hide?.kind==="shelf"&&hide.phase!=="hidden")openings.set(hide.id,hospitalHideVisual(hide)?.door||0);
    }
    for(const hunter of [game?.ghost,game?.partner]){
      const search=hunter?.wardrobeSearch;
      if(hunter?.floor===floor&&search){
        openings.set(search.number,Math.max(openings.get(search.number)||0,hospitalInspect(search)));
      }
    }
    for(const c of cells.values()){
      const d=Math.hypot(c.x-viewer.x,c.z-viewer.z),close=d<activeRange;
      if(close){makeDetail(c);c.used=updateNo;}
      else if(activeRange&&d<activeRange+7&&!c.detail)warm.push({c,d});
      if(c.detail){
        c.detail.visible=close;
        if(close)for(const {id,wallSide,leaves} of c.cupboards){
          const open=openings.get(id)||0;
          for(const {k,copy} of leaves)copy.rotation.y=wallSide*k*open*PI*.48;
        }
        else inactive.push(c);
      }
      c.simple.visible=!close&&d<(viewer.type?HUNTER_VISUAL_RANGE+15:55);
    }
    // Prewarm only one extra cell each frame, not every distant zone.
    if(warm.length){warm.sort((a,b)=>a.d-b.d);makeDetail(warm[0].c);warm[0].c.detail.visible=false;}
    // A viewer can cross all 134 rooms without retaining every merged
    // detail geometry indefinitely. Keep the recent 8 inactive cells.
    inactive.sort((a,b)=>b.used-a.used);
    for(const c of inactive.slice(8))releaseDetail(c);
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
  const ward=floor===F2,roof=floor===ROOF,parking=floor===B,opd=floor===F1,h=ceiling(floor);
  const accent=[0xe7a948,0x79d1be,0x99badd,0xef8051][floor-B];
  // One texture/material atlas per hospital floor. All 134 unique room
  // and route labels used to be separate materials and individual draws.
  const plates=[];
  const plate=(text,x,y,z,w,h,angle=0,bg="#123e3a",ink="#e5ffed",pitch=0)=>{
    plates.push({text,x,y,z,w,h,angle,bg,ink,pitch});
  };
  function finishPlates(){
    if(!plates.length)return;
    // Repeated arrows and zone letters share texels. The B1 atlas stays
    // within 2048² even with all 112 individual space numbers.
    const cells=new Map();
    for(const q of plates){
      const key=[q.text,q.bg,q.ink].join("/");
      if(!cells.has(key))cells.set(key,cells.size);
      q.cell=cells.get(key);
    }
    const cols=opd||ward?10:parking?12:8,rows=Math.ceil(cells.size/cols);
    const tileW=opd||ward?204:parking?168:256,tileH=opd||ward?Math.min(86,Math.floor(2048/rows)):parking?64:96;
    const canvas=document.createElement("canvas");canvas.width=cols*tileW;canvas.height=rows*tileH;
    const c=canvas.getContext("2d");
    const painted=new Set();
    for(const q of plates){
      const i=q.cell;if(painted.has(i))continue;painted.add(i);
      c.save();c.translate((i%cols)*tileW,Math.floor(i/cols)*tileH);
      c.fillStyle=q.bg;c.fillRect(0,0,tileW,tileH);
      c.strokeStyle=q.ink;c.lineWidth=2;c.strokeRect(6,6,tileW-12,tileH-12);
      c.fillStyle=q.ink;
      if(opd&&clinicGraphic(c,q.text,tileW,tileH,plan)){c.restore();continue;}
      {
        // Compensate for tall, narrow pillar numbers and long signboards.
        const aspect=q.w/q.h;
        c.scale(tileW/(aspect*96),tileH/96);
        drawSignText(c,q.text,aspect*96,96);
      }
      c.restore();
    }
    const mat=sign("","#123e3a","#e5ffed"),old=mat.uniforms.image.value,tex=new T.CanvasTexture(canvas);
    // No mipmaps: adjacent atlas cells should never bleed into a sign.
    tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;
    mat.uniforms.image.value=tex;old?.dispose();
    for(const q of plates){
      const i=q.cell,geo=new T.PlaneGeometry(q.w,q.h),uv=geo.attributes.uv,col=i%cols,row=Math.floor(i/cols);
      for(let j=0;j<uv.count;j++)uv.setXY(j,(col+(1+uv.getX(j)*(tileW-2))/tileW)/cols,(rows-row-1+(1+uv.getY(j)*(tileH-2))/tileH)/rows);
      part(geo,q.x,q.y,q.z,mat,0xffffff,q.angle,0,q.pitch);
    }
  }
  const shafts=plan.props.filter(p=>p.kind==="stairwell"||p.kind==="lift");
  const ramps=plan.props.filter(p=>p.kind==="ramp");
  const ground=floor===F1?grounds:outlines[floor];
  part(slab(ground,parking?[]:floor===F1?[...shafts,...ramps]:shafts,false),0,0,0,parking||roof?"plaster":"tile",parking?0x787672:roof?0x879baa:0xdaece5,0,0,-PI/2);
  if(!roof)part(slab(outlines[floor],parking?[...shafts,...ramps]:shafts,true),0,h-.025,0,"plaster",0xb8c9c3,0,0,PI/2);
  // The authored world boundary remains the simulation limit. Cut only
  // its rendered section behind an exit gate, so a raised leaf leads to
  // the short visible exterior apron instead of another concrete wall.
  function renderedWall(w){
    const gate=floor===F1&&w.edge&&Math.abs(w.z-60)<.01&&Math.abs(w.x)<.01?{x:0,z:60,width:7.5}:
      floor===F1&&w.edge&&Math.abs(w.x+70)<.01&&Math.abs(w.z)<.01?{x:-70,z:-10,width:7.5}:
      floor===B&&w.edge&&Math.abs(w.z-40)<.01&&Math.abs(w.x)<.01?{x:0,z:40,width:5}:null;
    if(!gate)return [w];
    const c=Math.cos(w.angle||0),s=-Math.sin(w.angle||0),mid=(gate.x-w.x)*c+(gate.z-w.z)*s;
    const lo=mid-gate.width/2-.05,hi=mid+gate.width/2+.05;
    return [[-w.w/2,lo],[hi,w.w/2]].filter(([a,b])=>b-a>.05).map(([a,b])=>({...w,x:w.x+c*(a+b)/2,z:w.z+s*(a+b)/2,w:b-a}));
  }
  for(const w of plan.walls.flatMap(renderedWall)){
    const H=w.fence?3:w.cover?2.15:w.edge&&roof?1.1:h;
    if(w.guard){
      box(w.x,.49,w.z,w.w,.98,w.d,"wall");
      box(w.x,3.21,w.z,w.w,1.58,w.d,"wall");
      for(const y of [.98,2.42])box(w.x,y,w.z,w.w,.075,.26,"plain",steel);
      for(const s of sides)box(w.x+s*(w.w/2-.034),1.7,w.z,.068,1.46,.21,"plain",teal);
      box(w.x,1.7,w.z,.033,1.46,.185,"plain",steel);
      continue;
    }
    if(w.window){
      box(w.x,.5,w.z,w.w,1,w.d,"wall");
      box(w.x,4.1,w.z,w.w,1.4,w.d,"wall");
      continue;
    }
    const undergroundRoom=parking&&!w.edge&&!w.cover;
    box(w.x,H/2,w.z,w.w,H,w.d,parking&&!undergroundRoom||roof&&(w.edge||w.cover)?"plaster":"wall",undergroundRoom?0xd3d5b7:floor===F2?0xc3cee4:0xffffff,w.angle);
    box(w.x,H===1.1?1.12:.89,w.z,w.w+.03,.093,w.d+.065,"plain",H===1.1?dark:accent,w.angle);
    if(!w.edge)box(w.x,.115,w.z,w.w+.02,.16,w.d+.03,"plain",dark);
  }
  // Two edge strips turn back at both mouths of a real through passage.
  // Nothing painted here adds a barrier, a prompt or an AI-only shortcut.
  for(const {x,z,w,d} of plan.passages)for(const s of sides){
    const u=x+s*(w/2-.16);
    box(u,.021,z,.067,.006,d,"plain",accent);
    for(const k of sides)box(u-s*.127,.022,z+k*(d/2-.12),.32,.006,.084,"plain",accent);
  }
  const setDetail=fixtures(group,plan,floor,build);
  // Public authored work types add their actual switches, terminal sockets
  // and mechanical controls to the existing worktop. Secret answers and
  // live puzzle state never affect this geometry. All hardware fits the
  // station footprint; merged with the static floor batches.
  const authoredWork=new Map();
  const recordWork=q=>{if(q?.floor===floor&&q.questType&&Number.isInteger(q.id)){
    if(!authoredWork.has(q.id))authoredWork.set(q.id,new Set());
    authoredWork.get(q.id).add(q.questType);
  }};
  for(let c=0;c<(hospital.chapters?.length||0);c++)
    for(const q of hospital.caseChapter({questMode:true,extra:42},c))recordWork(q);
  for(const route of Reflect.get(hospital,"questEscapePlans")??hospital.escapePlans??[])for(const q of route.prep||[])recordWork(q);
  // Only a few moving controls within the viewer's range are drawn. They
  // consume the public work pose, never choice/nonce or secret outcomes.
  // Either the randomized fuse search or the gate-card search can be
  // assigned to any B1 equipment store. Fit both to the same worktop.
  if(ward)for(const r of plan.rooms.filter(r=>r.zone==="clean"))
    recordWork({floor,id:r.id,questType:"pickup"});
  if(opd)for(const id of [3,14])recordWork({floor,id,questType:"pickup"});
  if(parking)for(const r of plan.rooms.slice(9,13)){
    for(const questType of ["pickup","safe"])recordWork({floor,id:r.id,questType});
  }
  const workControls=[];
  const animatedControl=(r,type,kind,x,y,z,make)=>{
    const obj=new T.Group(),m=build(obj);make(m);m.finish();obj.position.set(x,y,z);group.add(obj);
    workControls.push({r,type,kind,x,y,z,obj});return obj;
  };
  const workHardware=(r,types)=>{
    const p=plan.props.find(q=>q.kind==="station"&&q.roomName===r.name&&Math.abs(q.x-r.x)<r.w/2&&Math.abs(q.z-r.z)<r.d/2);
    if(!p||!types)return;
    const z=p.z-r.dir*(p.d/2-.105),x=p.x,dir=r.dir,y=r.style==="power"?1.32:1.09;
    if(types.has("fuse")||types.has("wires")){
      const x=p.x+basementControlOffset(p,types.has("fuse")?"fuse":"wires");
      // Two ceramic fuse contacts / low-voltage terminal clips on a small
      // insulated mounting plate, at the same playable station edge.
      box(x,y,z,.43,.095,.19,"plain",dark);
      for(const s of sides){box(x+s*.115,y+.06,z,.075,.034,.14,"plain",ivory);box(x+s*.115,y+.082,z-.03*dir,.035,.013,.07,"plain",0xbba259);}
      if(types.has("wires"))for(const s of sides)wire([[x+s*.15,y+.065,z],[x+s*.20,y+.12,z+.10*dir],[x+s*.08,y+.10,z+.14*dir]],.011,s<0?0xa64b32:0x386c8b);
      // Hinge along the far edge: cover swings away from the player's hand.
      animatedControl(r,types.has("fuse")?"fuse":"wires","panel",x,y+.105,z+.11*dir,m=>{
        m.box(0,0,-.115*dir,.46,.031,.235,"plain",0x678482);
        m.box(0,.018,-.18*dir,.12,.034,.032,"plain",steel);
        for(const k of sides)m.box(k*.18,.019,-.16*dir,.027,.027,.027,"plain",0x333c3b);
      });

    }
    if(types.has("bell")&&r.bedsideBell){
      const {contact:c,side}=r.bedsideBell;
      // Three marked call buttons on the aisle face of the real bed's
      // headboard. Bracket extends down into the rail so it cannot float.
      box(c.x-side*.14,.925,c.z,.18,.19,.13,"plain",steel);
      box(c.x-side*.055,c.y,c.z,.095,.19,.31,"plain",dark);
      box(c.x-side*.009,c.y,c.z,.018,.16,.285,"plain",ivory);
      for(const [n,tint] of [red,0xc8aa5b,0x679883].entries()){
        const bz=c.z+(n-1)*.091;
        part(new T.CylinderGeometry(.032,.036,.024,12),c.x,c.y,bz,"plain",tint,0,side*PI/2);
        box(c.x+side*.013,c.y+.058,bz,.014,.009,.030,"plain",dark);
      }
    }else if(types.has("bell")){
      box(x,1.087,z,.25,.087,.21,"plain",dark);
      part(new T.CylinderGeometry(.058,.069,.043,14),x,1.149,z,"plain",red);
      box(x+.075,1.125,z,.032,.022,.056,"plain",ivory);
    }
    if(types.has("cctv")&&r.name!=="CCTV"){
      // Offline recorder: no false promise of live video, just a four-channel
      // display, recording deck, play/seek buttons and knob.
      box(x,1.13,z+.10*dir,.61,.19,.31,"plain",dark);
      box(x,1.145,z-.065*dir,.54,.12,.025,"plain",steel);
      for(let i=0;i<4;i++)box(x-.17+i*.09,1.152,z-.081*dir,.052,.041,.013,"neon",i===0?red:0x6b9e90);
      box(x,1.32,z+.17*dir,.56,.29,.06,"plain",dark);
      for(const u of sides)for(const v of sides)box(x+u*.128,1.32+v*.063,z+.125*dir,.232,.104,.013,"plain",0x456161);
      box(x,1.064,z-.07*dir,.48,.035,.13,"plain",dark);
      for(let i=0;i<5;i++)box(x-.16+i*.08,1.09,z-.07*dir,.048,.016,.053,"plain",steel);
    }
    if(types.has("computer")&&r.style==="power"){
      // Service terminal mounted over the equipment console, with a panel
      // at the near edge that a hand can actually reach.
      box(x,1.58,z+.13*dir,.57,.34,.08,"plain",dark);
      box(x,1.59,z+.078*dir,.49,.245,.02,"plain",0x486668);
      for(let i=0;i<3;i++)box(x-.05,1.65-i*.06,z+.065*dir,.32,.014,.012,"neon",0x6baf9b);
      box(x,1.155,z-.065*dir,.57,.065,.17,"plain",dark);
      for(let i=0;i<8;i++)for(const row of [-1,1])box(x-.22+i*.063,1.199,z-.065*dir+row*.04,.043,.016,.034,"plain",steel);
    }
    if(types.has("generator")){
      if(parking)box(x,1.25,z+.04*dir,.45,.221,.119,"plain",steel);
      box(x,1.25,z-.045*dir,.46,.22,.055,"plain",dark);
      for(const u of [-.16,.16])box(x+u,1.29,z-.082*dir,.08,.065,.024,"neon",u<0?0x739e8b:red);
      box(x,1.235,z-.085*dir,.21,.052,.03,"plain",steel);
      part(new T.CylinderGeometry(.047,.047,.025,12),x,1.30,z-.096*dir,"plain",ivory,0,0,PI/2);
      for(const k of sides){
        part(new T.CylinderGeometry(.016,.016,.017,10),x+k*.20,1.22,z-.081*dir,"plain",ivory,0,0,PI/2);
        box(x+k*.20,1.22,z-.091*dir,.023,.004,.003,"plain",dark);
      }
    }
    if(types.has("pickup")){
      if(parking&&r.style==="power")box(x,1.285,z+.08*dir,.5,.07,.26,"plain",dark);
      const top=r.style==="power"?1.32:r.style==="lobby"?1.16:1.035;
      // Table-mounted openable parts drawer; no collision beyond worktop.
      box(x,top+.085,z+.08*dir,.45,.17,.24,"plain",0x596d67);
      animatedControl(r,"pickup","drawer",x,top+.055,z+.025*dir,m=>{
        m.box(0,0,0,.385,.022,.17,"plain",steel);
        m.box(0,.055,-.08*dir,.405,.11,.035,"plain",0x9aaba2);
        for(const k of sides)m.box(k*.18,.043,0,.024,.086,.17,"plain",steel);
        m.box(0,.059,-.11*dir,.15,.025,.028,"plain",dark);
      });
    }
    if(types.has("safe")){
      const x=p.x+basementControlOffset(p,"safe");
      box(x,1.15,z+.045*dir,.46,.24,.23,"plain",0x576663);
      box(x,1.15,z-.078*dir,.43,.20,.032,"plain",0x697b76);
      part(new T.CylinderGeometry(.054,.054,.028,14),x-.11,1.16,z-.103*dir,"plain",dark,0,0,PI/2);
      box(x-.11,1.188,z-.12*dir,.014,.05,.025,"plain",ivory);
      box(x+.11,1.15,z-.107*dir,.18,.14,.024,"plain",dark);
      for(let j=0;j<3;j++)for(let k=0;k<3;k++)box(x+.055+k*.05,1.193-j*.043,z-.122*dir,.037,.032,.015,"plain",ivory);
    }
    if(types.has("valve")){
      if(parking)box(x,1.35,z+.137*dir,.121,.12,.16,"plain",steel);
      if(r.style!=="power")box(x,1.115,z,.25,.17,.21,"plain",steel);
      box(x,1.29,z,.27,.22,.18,"plain",dark);
      animatedControl(r,"valve","wheel",x,1.35,z-.105*dir,m=>{
        m.part(arc(.16,.019,18),0,0,0,"plain",red);
        for(const a of [0,PI/3,2*PI/3])m.box(0,0,0,.026,.30,.026,"plain",red,0,a);
        m.box(0,0,0,.051,.051,.048,"plain",steel);
      });
    }
    if(types.has("mechanism")){
      const u=x+.23;
      box(u,1.08,z,.24,.05,.22,"plain",steel);
      animatedControl(r,"mechanism","lever",u,1.09,z,m=>{
        m.box(0,.10,0,.042,.21,.04,"plain",dark);
        m.box(0,.20,0,.13,.051,.063,"plain",0x9b6c3c);
      });
    }
  };
  for(const c of plan.props.filter(p=>p.kind==="exitControl")){
    const east=c.route===1,station={x:c.x+(east?.70:0),z:c.z-(east?0:.70),floor:c.floor};
    const lever=animatedControl({station,dir:east?1:-1},"mechanism","exitLever",c.x+(east?.228:0),1.105,c.z-(east?0:.228),m=>{
      m.box(0,.065,0,.036,.15,.036,"plain",steel);
      m.box(0,.15,0,.10,.046,.068,"plain",0xa87a49);
    });
    lever.rotation.y=east?PI/2:0;
  }
  const theatreLights=[],doors=[],signs=[],roomLights=[],roomDoors=[],exitIndicators=[],roomLampModels=new Map(),roomLeafModels=new Map(),routeGates=[],exitHardware=[],liftCalls=[];
  // Individual hardware on the real terminal approach. The existing
  // pedestal is not duplicated: only its controls and moving details sit
  // on the fascia. Saved stage progress sets their stable positions.
  for(const q of plan.props.filter(p=>p.kind==="exitControl")){
    const root=new T.Group();root.position.set(q.x,0,q.z);root.rotation.y=q.route===1?PI/2:PI;group.add(root);
    const m=build(root),i=q.route,metal=0x778d8c,black=0x283a3c,rust=0x925b3e;
    const lampSet=[];
    if(i===0){
      m.box(0,1.22,.231,.32,.24,.036,"plain",black);
      for(let k=0;k<12;k++)m.box((k%3-1)*.062,1.19+(Math.floor(k/3)-1.5)*.043,.257,.044,.031,.018,"plain",0x74908c);
      m.box(0,1.335,.252,.165,.042,.036,"plain",metal);
      m.box(0,1.337,.279,.105,.011,.026,"plain",black);
      for(const tint of [0xcb493b,0xd3a14d,0x65d5a2]){
        const g=new T.Group(),a=build(g);a.box(0,1.40,.257,.11,.034,.023,"neon",tint);a.finish();root.add(g);lampSet.push(g);
      }
    }else if(i===1){
      m.box(0,1.21,.245,.22,.12,.026,"plain",rust);
      m.box(0,1.26,.275,.15,.037,.05,"plain",metal);
    }else{
      m.box(0,1.28,.235,.27,.12,.052,"plain",black);
      const chain=new T.Group();chain.position.set(.26,.18,.15);root.add(chain);
      const c=build(chain);
      for(let j=0;j<15;j++)c.part(new T.TorusGeometry(.042,.01,5,9),0,j*.086,0,"plain",rust,0,j%2?PI/2:0,0);
      c.finish();exitHardware.push({i,chain,root});
    }
    m.finish();if(lampSet.length)exitHardware.push({i,lampSet});
  }
  let updateRoof=null,aircraft=null,landingLamps=null,signalFlare=null;
  function escapeGate(i,x,z,w,angle){
    // Same authored gate footprint, but no static wall across the visual
    // opening after the host's real exit countdown completes.
    const obj=new T.Group();obj.position.set(x,0,z);obj.rotation.y=angle;group.add(obj);
    const leaves=[];
    if(i===2){
      const m=build(obj);
      m.box(0,1.5,0,w,3,.23,"plaster",steel);
      for(let k=0;k<18;k++)m.box(0,.10+k*.16,.13,w,.033,.043,"plain",dark);
      m.box(0,.15,.16,w,.15,.09,"plain",0xa59766);m.finish();
    }else{
      for(const side of sides){
        const leaf=new T.Group();obj.add(leaf);leaf.position.x=side*w*.5;
        const m=build(leaf),u=-side*w*.25;
        m.box(u,1.5,0,w*.5-.025,3,.20,i===0?"window":"plaster",i===0?0x6b918a:steel);
        for(const y of [.10,1.12,2.93])m.box(u,y,.12,w*.5-.025,.105,.08,"plain",dark);
        for(const edge of [0,-side*w*.5])m.box(edge-side*.035,1.5,.055,.07,2.9,.12,"plain",steel);
        if(i===1)for(let k=0;k<8;k++)m.box(u,.23+k*.31,.135,w*.48,.034,.033,"plain",dark);
        m.box(-side*(w*.5-.22),1.22,.16,.18,.065,.08,"plain",0x9b6c3c);m.finish();leaves.push({side,leaf});
      }
    }
    for(const side of sides)box(x+side*(w/2+.13)*Math.cos(angle),1.63,z-side*(w/2+.13)*Math.sin(angle),.24,3.26,.26,"plain",dark,angle);
    box(x,3.17,z,w+.5,.33,.34,"plain",dark,angle);
    const obstacles=[];
    if(i===1){
      // A wheeled stretcher and cabinet are packed inside the already
      // blocked exit alcove. Both translate sideways with saved progress.
      // Never intrude into the walkable station before opening.
      for(const side of sides){
        const g=new T.Group();g.position.set(side*.97,0,.47);obj.add(g);const b=build(g);
        if(side<0){
          b.box(0,.82,0,1.82,.18,.77,"plain",0x789f95);
          b.box(0,.94,0,1.75,.11,.68,"plain",ivory);
          b.box(0,.17,0,1.46,.10,.56,"plain",steel);
          for(const u of sides)for(const v of sides){
            b.box(u*.77,.48,v*.29,.06,.60,.065,"plain",steel);
            b.part(new T.CylinderGeometry(.105,.105,.065,8),u*.77,.105,v*.29,"plain",dark,0,0,PI/2);
          }
        }else{
          b.box(0,.88,0,1.2,1.76,.62,"plain",0x8c9b8e);
          for(let k=0;k<4;k++){b.box(0,.30+k*.37,.33,1.12,.33,.06,"plain",0x74837c);b.box(0,.30+k*.37,.38,.17,.04,.06,"plain",steel);}
        }
        b.finish();obstacles.push({g,side});
      }
    }
    routeGates.push({i,obj,leaves,w,obstacles});
    const outsideX=x-Math.sin(angle)*3.0,outsideZ=z-Math.cos(angle)*3.0;
    box(outsideX,-.038,outsideZ,w+.03,.08,5.7,"plaster",0x505c5e,angle);
    for(const s of sides){
      box(outsideX+s*w*.44*Math.cos(angle),.012,outsideZ-s*w*.44*Math.sin(angle),.075,.018,5.3,"plain",0xc1ad77,angle);
      if(i===2)box(outsideX+s*(w/2+.15)*Math.cos(angle),1.30,outsideZ-s*(w/2+.15)*Math.sin(angle),.23,2.6,5.7,"plaster",0x687675,angle);
    }
  }
  for(const r of plan.rooms){
    const {x,z,dir,name,front}=r;
    if(roof)roofRoom(b,r,plan,plate,animatedControl);
    else workHardware(r,authoredWork.get(r.id));
    if(parking)finishDepartment(b,r,plan,plate);
    if(opd)finishClinic(b,r,plate);
    if(ward)finishInpatient(b,r,plan,plate);
    if(roof)box(x,h,z,r.w+.23,.16,r.d+.24,"plaster");
    // Every room has a switchable ceiling fixture. The shader uses a
    // bounded room mask; no point lights or shadow maps per room.
    const lampTint=ward?zoneColors[r.zone].light:r.id%3?0x97b9ac:0xc29e69;
    if(!roomLampModels.has(lampTint)){
      const model=new T.Group(),lb=build(model);lb.box(0,h-.287,0,1.76,.026,.25,"neon",lampTint);lb.finish();roomLampModels.set(lampTint,model);
    }
    const lit=roomLampModels.get(lampTint).clone();lit.position.set(x,0,z);
    if(parking||opd||ward)for(const k of sides)box(x+k*.73,h-.075,z,.046,.145,.12,"plain",steel);
    box(x,h-.19,z,1.84,.14,.32,"plain",dark);
    box(x,h-.27,z,1.76,.029,.25,"plain",0x485b59);
    group.add(lit);roomLights.push({r,lit});
    if(r.style==="lobby"||roof)continue;
    const width=name==="ฉุกเฉิน"?2.4:r.style==="bed"?1.55:1.52;
    // Legacy room front frame fallback when testing this renderer by
    // itself. In the complete map, dynamic door frames own the opening.
    if(!plan.doors.some(q=>Math.abs(q.x-x)<.02&&Math.abs(q.z-front)<.02))
      for(const s of sides)box(x+s*width/2,1.18,front,.089,2.36,.24,"plain",teal);
    box(x,(h+2.34)/2,front,width+.04,h-2.34,.2,"wall");
    box(x,2.76,front,2.47,.7,.24,"plain",dark);
    plate(opd?outpatientSign(r):r.code+" · "+(parking&&r.id===3?"เตรียมรถกู้ชีพ":name),x,2.76,front-dir*.13,2.42,.67,dir>0?PI:0,ward?zoneColors[r.zone].sign:undefined);
    box(x,2.39,front-dir*.14,2.37,.036,.06,"plain",accent);
    if(r.style==="surgery"){
      const x0=ward?plan.props.find(p=>p.roomName===name&&p.model==="theatre").x:parking?plan.props.find(p=>p.model==="autopsy").x:x-r.w/2+1.24;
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
    const height=2.34,tint=q.kind==="room"?0x5d8079:steel,key=W+"/"+tint;
    if(!roomLeafModels.has(key)){
      const model=new T.Group(),p=build(model);
      p.box(0,height/2,0,W,height,.12,"plain",tint);
      p.box(0,.27,0,W-.08,.29,.14,"plain",0x485c58);
      p.box(0,1.68,.065,Math.min(.38,W*.32),.57,.027,"plain",dark);
      p.box(0,1.68,.084,Math.min(.32,W*.27),.50,.014,"plain",0x4d656a);
      for(const k of sides){p.box(W*.38,1.05,k*.082,.13,.034,.058,"plain",steel);p.box(W*.39,1.05,k*.145,.035,.19,.04,"plain",dark);}
      p.finish();roomLeafModels.set(key,model);
    }
    const leaf=roomLeafModels.get(key).clone();group.add(leaf);leaf.position.set(q.x,0,q.z);leaf.rotation.y=A;
    // Retract into the longer partition on offset service doors.
    const slideSign=horizontal&&q.x>plan.rooms.find(r=>r.code===q.roomCode).x?-1:1;
    roomDoors.push({q,leaf,W,A,slideSign,slide:W+.04});
    for(const k of sides){
      const v=k*(W/2+.035);
      box(q.x+Math.cos(A)*v,1.18,q.z-Math.sin(A)*v,.065,2.36,.24,"plain",steel,A);
    }
    box(q.x,2.38,q.z,W+.12,.105,.24,"plain",steel,A);
    // Rear/side openings also have full lintels, not invisible wall gaps.
    if(!roof&&!plan.rooms.some(r=>Math.abs(r.x-q.x)<.02&&Math.abs(r.front-q.z)<.02))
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
    plate((roof?"บันได ":"STAIRS  ")+id+"  ·  "+levelCode(floor),x,h-.44,z-dir*.094,4,.76,dir>0?PI:0);
    box(x,1.1,z+dir*2,.13,2.2,4,"plain",teal);
    if(!parking)box(x+1.35,-.06,z+dir*.12,2.7,.12,.25,"tile");
    if(!roof)box(x-1.35,-.06,z+dir*.12,2.7,.12,.25,"tile");
    if(!roof){
      const n=Math.round(h/.34),rise=h/(2*n),run=4/n;
      for(let j=0;j<n;j++)for(const s of sides){
        const y=(s<0?j+1:2*n-j-1)*rise,at=z+dir*(j+.5)*run;
        box(x+s*1.36,y-rise/2,at,2.66,rise,run+.01,"plaster",steel);
        box(x+s*1.36,y+.008,at-dir*run*.4,2.66,.015,.053,"plain",0xffc074);
      }
      box(x,h/2-.09,z+dir*5.5,5.6,.18,3,"plaster");
      box(x,h/2+1.9,z+dir*6.85,2,.06,.08,"neon",accent);
      for(const s of sides){
        wire([[x+s*2.55,(s<0?0:h)+.93,z],[x+s*2.55,h/2+.93,z+dir*4],[x+s*2.55,h/2+.93,z+dir*6]],.044,ivory);
        // Internal sloping railing follows each tread and stops before
        // the freely walkable U-turn at the shared half landing.
        wire([[x+s*.19,(s<0?0:h)+.94,z],[x+s*.19,h/2+.94,z+dir*4]],.039,ivory);
        for(const d of [.16,1.30,2.65,3.88]){
          const y=s<0?h*.5*d/4:h-h*.5*d/4;
          box(x+s*.19,y+.47,z+dir*d,.045,.94,.045,"plain",steel);
        }
      }
    }
    if(roof||parking){
      const offset=roof?-1.37:1.37;
      box(x+offset,1.4,z+dir*.1,2.69,2.8,.19,"wall");
      if(roof)box(x,h,z+3.45*dir,5.8,.12,7.4,"plaster");
    }
  }
  const grilles=[];
  for(const q of plan.ports){
    const {x,z,dir:s,kind}=q;
    if(kind==="vent"){
      box(x+s*.54,.56,z,.08,1.09,1.46,"plain",steel);
      box(x+s*.48,.56,z,.038,.93,1.3,"plain",dark);
      if(q.mate){
        const grille=new T.Group(),m=build(grille);
        for(let i=0;i<7;i++)m.box(0,-.13-i*.13,0,.06,.038,1.23,"plain",steel);
        m.finish();grille.position.set(x+s*.45,1.07,z);group.add(grille);
        grilles.push({grille,q});
      }else for(let i=0;i<7;i++)box(x+s*.45,.16+i*.13,z,.06,.038,1.23,"plain",steel);
      box(x+s*.43,1.08,z,.034,.046,.85,"neon",0x5ff5cd);
      plate(ward?"ท่อ • "+q.name:"VENT",x+s*.42,1.33,z,ward?1.42:.87,.29,-s*PI/2);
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
      plate(roof?"L"+(q.id+1)+" "+q.name+" · RF-005":(ward?"ลิฟต์":"")+q.name+" · "+levelCode(floor),x,2.95,23.88,2.74,.59,PI);
      for(let i=0;i<4;i++){
        const pos=x-.87+i*.58;
        plate(levelCode(B+i),pos,2.41,23.82,.48,.27,PI,"#111515");
        const led=glow(group,pos,2.29,23.74,.43,.27,0xff7630,1);signs.push({id:q.id,floor:B+i,led});
      }
      box(x,2.42,23.88,2.4,.28,.07,"plain",dark);
      // Physically mounted call buttons at every floor, matching
      // the authored interaction x+1.54,z23.85.
      box(x,.006,24.061,2.78,.019,.252,"plain",steel);
      box(x,.019,24.04,2.75,.009,.047,"plain",dark);
      box(x+1.54,1.23,23.885,.212,.45,.063,"plain",dark);
      for(const y of [1.157,1.314])part(new T.CylinderGeometry(.061,.061,.04,10),x+1.54,y,23.84,"plain",steel,0,PI/2);
      plate("▲",x+1.54,1.314,23.81,.09,.085,PI);
      plate("▼",x+1.54,1.157,23.81,.09,.085,PI);
      const lit=glow(group,x+1.54,1.385,23.818,.13,.083,0xffb34f,.75);liftCalls.push({id:q.id,lit});
      if(roof)box(x,h,25.3,3.72,.16,2.86,"plaster");
    }
  }
  if(!roof)for(const z of [0,21.6,-22]){
    for(let x=-45;x<=45;x+=5){
      if(parking||opd||ward){
        if(Math.abs(x)>=40&&z!==0)continue;
        box(x,h-.083,z,.185,.147,1.38,"plain",steel);
      }
      box(x,h-.19,z,.48,.17,2.16,"plain",dark);
      for(const s of sides)box(x+s*.11,h-.29,z,.093,.03,2.1,"neon",x%3?0xb4d7c9:0xce573d);
    }
    if(!parking&&!opd&&!ward)for(const s of sides)box(0,.011,z+1.63*s,79,.013,.077,"plain",accent);
    if(ward)continue;
    for(let j=0;j<3;j++)box(0,h-.22-j*.105,z-1.85,88,.087,.087,"plain",j?steel:red);
    for(let i=0;i<36;i++)box(-43+i*2.45,h-.26,z-1.85,.033,.53,.13,"plain",dark);
    if(!parking&&!opd&&!ward)for(const s of sides){
      const x=10*s;
      box(x,2.97,z,.12,.62,3.89,"plain",dark);
      for(const k of sides)plate("STAIRS  ·  "+levelCode(floor)+"  ·  LIFT",x+.073*k,2.97,z,3.8,.56,k*PI/2);
    }
  }
  if(ward)finishInpatientRoutes(b,plate);
  const ripple=[],rampGates=[];
  if(parking){
    finishGarage(b,plan,plate);
    const panes=plan.walls.filter(w=>w.guard).map(w=>
      new T.PlaneGeometry(w.w,1.44).translate(w.x,1.7,w.z));
    group.add(new T.Mesh(mergeGeometries(panes),new T.MeshBasicMaterial({
      color:0x72aea6,transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    })));
    for(const z of [-11.8,11.8]){
      box(0,h-.43,z,91,.39,.71,"plaster",0x6f8787);
      for(let x=-43;x<44;x+=7){
        box(x,h-.69,z,1.4,.08,.55,"plain",dark);
        for(let v=0;v<6;v++)box(x-.59+v*.228,h-.739,z,.052,.026,.54,"plain",steel);
      }
      for(const k of sides){
        box(0,h-.57,z+k*.7,90,.095,.095,"plain",k>0?red:0x647e80);
        for(let x=-42;x<44;x+=8)box(x,h-.294,z+k*.7,.075,.578,.075,"plain",steel);
      }
    }
    for(const q of plan.pools){
      part(new T.CircleGeometry(1.95,32),q.x,.017,q.z,"plain",0x293f47,0,0,-PI/2);
      const g=new T.Group(),c=build(g);c.part(arc(.83,.018),0,.028,0,"plain",ivory,0,0,PI/2);c.finish();
      g.position.set(q.x,0,q.z);group.add(g);ripple.push(g);
    }
    escapeGate(2,0,40,5,PI);
    plate("P  ·  EXIT",-.41,3.535,39.547,2.44,.355,PI);
    for(const {x} of ramps){
      const angle=-Math.atan2(h,28),length=Math.hypot(h,28);
      // Put the top face, not the slab centre, at each landing.
      box(x,h/2-.07*Math.cos(angle),-.07*Math.sin(angle),7,.14,length,"plaster",0x787672,0,0,angle);
      for(const s of sides){
        box(x+s*3.424,h/2+.65,0,.15,1.30,length,"plaster",ivory,0,0,angle);
        box(x+s*2.93,h/2+.012,0,.107,.012,length,"plain",accent,0,0,angle);
      }
      for(let i=-6;i<=6;i++)box(x,h/2+i*h/14+.012,i*2,1.3,.012,.099,"plain",steel,0,0,angle);
      const gate=new T.Group(),gb=build(gate);
      gb.box(x,1.41,-14,6.87,2.82,.12,"plaster",steel);
      for(let j=0;j<12;j++)gb.box(x,.12+j*.23,-14.08,6.85,.042,.046,"plain",dark);
      gb.finish();group.add(gate);rampGates.push(gate);
    }
  }
  // Escape indicators correspond to authoritative route state.
  for(const [i,f,x,z,angle] of [[0,F1,0,56,PI],[1,F1,-67,-10,PI/2],[2,B,0,37,PI],[3,ROOF,pad.x,pad.z,0]])if(f===floor){
    for(const s of sides)box(x+s*.85*Math.cos(angle),.024,z-s*.85*Math.sin(angle),.14,.02,2.2,"plain",0xc0b47a,angle);
    box(x,.027,z,1.66,.021,.15,"plain",0xc0b47a,angle);
    const at={x:x+Math.sin(angle)*-.7,z:z+Math.cos(angle)*-.7};
    const mark=glow(group,at.x+(i===1?.245:0),i===3?1.91:1.27,at.z-(i===0||i===2?.245:0),i===3?.42:.17,i===3?.42:.17,0x9b442d,.66);
    exitIndicators.push({i,mark,x:at.x,z:at.z});
  }
  const entrance=new T.Group();group.add(entrance);
  const glassLeaves=[];let frontSlide=null;
  let consolePower,cctv;
  if(opd){
    finishOutpatientRoutes(b,plan,plate);
    // A local power light only. Only the existing host-authorized CCTV
    // view may render a live feed. No extra camera passes or actor markers.
    cctv=plan.props.find(p=>p.model==="desk25");
    consolePower=glow(group,cctv.x-.818,1.486,cctv.z+cctv.d*.5,.158,.132,0x61cd9f,.58);
    for(const side of sides){
      const leaf=new T.Group(),glass=build(leaf);
      glass.box(0,1.39,0,2.96,2.78,.23,"window");
      glass.box(0,1.28,-.16,2.96,.08,.09,"plain",steel);
      for(const edge of sides)glass.box(edge*1.45,1.39,0,.05,2.78,.25,"plain",steel);
      glass.finish();entrance.add(leaf);glassLeaves.push({leaf,side});
    }
    box(0,3.8,40,6,2,.27,"plain",dark);
    plate("HOSPITAL   ·   03:33",0,3.74,40.16,5,.87);
    plate("ทางออก  ·  EXIT",0,3.42,39.84,4,.77,PI);

    for(const s of sides){
      box(3*s,1.67,40,.25,3.34,.31,"plain",steel);

      for(const z of [-40,40])for(let j=1;j<7;j++){
        const x=s*(7+5.4*j);
        box(x,2.1,z+Math.sign(z)*.16,4,2.35,.07,"window",0x597377);
        for(const k of sides)box(x+k*.84,2.1,z+Math.sign(z)*.21,.065,2.35,.07,"plain",steel);
      }
      // Terminate both lanes at the open ramp, never draw asphalt
      // across the slope or add a collisionless pole across the apron.
      for(const [z,d] of [[-32,36],[32,36]])
        box(s*60,.009,z,6,.02,d,"plaster",0x596461);
      box(s*61.25,.012,0,3.5,.02,28,"plaster",0x596461);
      box(0,.012,s*47,124,.02,7,"plaster",0x606864);
    }
    for(const [i,x,z,a,name] of [[0,0,59.7,PI,"ประตูหลัก"],[1,-69.7,-10,PI/2,"ฉุกเฉิน"]]){
      escapeGate(i,x,z,7.5,a);
      plate(name,x+Math.sin(a)*.25,3.43,z+Math.cos(a)*.25,3.4,.62,a);
    }
  }
  if(roof){
    part(arc(13.7,.16,72),pad.x,.026,pad.z,"plain",0xf2bd62,0,0,PI/2);
    for(const s of sides)box(pad.x+3.67*s,.02,pad.z,1.68,.03,11,"plain",ivory);
    box(pad.x,.021,pad.z,7,.03,1.66,"plain",ivory);
    // The authored lamp fixtures exist before power, but only the actual
    // completed wiring preparation energizes their lenses and halos.
    const live=new T.Group(),lb=build(live),halos=[];
    for(let i=0;i<20;i++){
      const x=pad.x+14*Math.sin(i*PI/10),z=pad.z+14*Math.cos(i*PI/10);
      box(x,.075,z,.24,.15,.24,"plain",0x596661);
      box(x,.162,z,.19,.043,.19,"plain",0x4a5751);
      const color=i%5===0?0xf2bb70:0x9de6c6;
      lb.box(x,.194,z,.17,.022,.17,"neon",color);
      halos.push(glow(group,x,.23,z,1.16,1.16,color,.62));
    }
    lb.finish();group.add(live);live.visible=false;for(const halo of halos)halo.visible=false;
    landingLamps={live,halos};
    // Reusable, bounded signal light and smoke; no per-frame geometry
    // creation or fake host trigger. The renderer only draws when the
    // committed route timestamp exists and the signal has not expired.
    const signal=new T.Group(),sb=build(signal);
    sb.ball(0,0,0,.082,.082,.082,"neon",0xffb677);
    sb.finish();group.add(signal);
    const flareHalo=glow(signal,0,0,0,2.5,2.5,0xff3f14,.92);
    const smokeGeometry=new T.BufferGeometry(),smokePositions=new Float32Array(28*3);
    smokeGeometry.setAttribute("position",new T.BufferAttribute(smokePositions,3));
    const plume=new T.Points(smokeGeometry,new T.PointsMaterial({map:flareHalo.material.map,color:0xb9b0a2,size:.43,opacity:.23,transparent:true,depthWrite:false}));
    plume.frustumCulled=false;group.add(plume);signal.visible=plume.visible=false;
    signalFlare={signal,flareHalo,plume,smokeGeometry,smokePositions};
    updateRoof=roofDeck(b,group,build,plan,plate,glow);
    // Painted maintenance lanes and edge guard rails sit on the existing
    // 1.1 m parapet; don't place decorative colliders in the walking route.
    for(const w of plan.walls.filter(w=>w.edge&&!w.fence)){
      box(w.x,1.28,w.z,w.w,.09,.075,"plain",dark,w.angle);
      for(let i=1;i<Math.ceil(w.w/4);i++){
        const u=-w.w/2+i*w.w/Math.ceil(w.w/4);
        box(w.x+(w.cos??1)*u,1.20,w.z+(w.sin??0)*u,.07,.22,.07,"plain",steel);
      }
    }

    // Rescue aircraft lands beside the real escape stand. Cabin has an
    // actual open side door and floor, rather than a solid ellipsoid through
    // which the boarding visual would have to pass. The aircraft is scenery:
    // actual host victory still requires the existing route completion.
    const body=new T.Group(),m=build(body),hull=0x446c6d,trim=0xadb0a0;
    m.part(new T.SphereGeometry(1,20,12).scale(1.17,.83,1.18),0,1.36,1.30,"plain",hull);
    m.part(new T.SphereGeometry(1,18,12).scale(1.01,.57,.89),0,1.56,1.73,"plain",0x293e49);
    m.part(new T.SphereGeometry(1,20,12).scale(1.10,.77,.91),0,1.37,-1.39,"plain",hull);
    m.box(0,.59,.04,2.10,.16,2.53,"plain",0x53666a);
    m.box(0,2.19,.02,2.11,.17,2.51,"plain",hull);
    m.box(-1.06,1.39,.0,.17,1.48,2.47,"plain",hull);
    m.box(-1.15,1.57,.05,.055,.55,.89,"plain",0x344951);
    for(const z of [-1.10,1.08])m.box(1.066,1.38,z,.14,1.46,.22,"plain",hull);
    m.box(1.07,2.14,0,.14,.16,2.25,"plain",hull);
    m.box(1.10,.69,0,.12,.19,2.25,"plain",trim);
    m.box(-.63,.91,0,.57,.09,1.44,"plain",0x718582);
    m.box(-.92,1.34,0,.11,.76,1.44,"plain",0x718582);
    for(const s of sides){
      m.box(s*.85,.50,.22,.085,.92,.12,"plain",steel,0,0,s*.23);
      m.box(s*.97,.065,.21,.13,.13,3.65,"plain",steel);
      m.box(s*.97,.24,2.06,.12,.28,.15,"plain",steel,0,0,-.44);
      m.box(s*.51,.18,.22,.11,.10,1.14,"plain",steel,0,PI/2);
    }
    // Boarding platform attached to the rail and cabin sill.
    m.box(1.26,.30,0,.52,.065,.62,"plain",steel);
    m.box(1.18,.45,-.35,.07,.39,.08,"plain",steel);
    m.box(1.18,.45,.35,.07,.39,.08,"plain",steel);
    m.part(new T.CylinderGeometry(.24,.40,4.15,12),0,1.39,-3.0,"plain",hull,0,0,PI/2);
    m.box(0,1.58,-4.91,.17,1.58,.74,"plain",hull,0,0,.24);
    m.box(0,1.45,-3.96,2.03,.09,.65,"plain",trim);
    m.box(0,2.27,.08,.40,.35,.68,"plain",dark);
    m.part(new T.CylinderGeometry(.085,.085,.37,10),0,2.58,.08,"plain",steel);
    m.box(-.74,1.85,1.82,.085,.047,.53,"plain",trim,0,0,.2);
    m.box(.74,1.85,1.82,.085,.047,.53,"plain",trim,0,0,-.2);
    m.box(0,1.04,2.05,.27,.11,.13,"neon",0xffd995);
    m.box(-1.10,1.61,.42,.045,.42,.78,"plain",0x344b54);
    m.box(-1.10,1.58,-.57,.045,.40,.58,"plain",0x344b54);
    // Rescue livery stripe, nose search lamp and tail navigation lamps.
    m.box(-1.153,.95,0,.048,.14,2.19,"plain",0xdfad70);
    m.box(1.09,.94,-1.09,.045,.11,.23,"plain",0xdfad70);
    m.box(0,.80,2.18,.30,.17,.13,"plain",dark);
    m.box(0,.80,2.254,.21,.102,.021,"neon",0xffecbb);
    m.box(-1.04,1.11,-1.87,.07,.08,.075,"neon",0xff7758);
    m.box(1.04,1.11,-1.87,.07,.08,.075,"neon",0x90d6a5);
    m.box(0,2.33,-4.91,.085,.075,.075,"neon",0xe7a858);
    m.finish();
    const door=new T.Group(),dm=build(door);dm.box(0,0,0,.097,1.40,1.76,"plain",hull);
    dm.box(.057,.16,0,.027,.54,1.19,"plain",0x283f47);
    dm.box(.06,-.30,.56,.035,.067,.19,"plain",trim);
    dm.finish();door.position.set(1.15,1.42,0);body.add(door);
    const rotor=new T.Group(),r=build(rotor);rotor.position.set(0,2.81,.08);
    r.part(new T.CylinderGeometry(.24,.24,.14,12),0,0,0,"plain",steel);
    for(let k=0;k<4;k++){const a=k*PI/2;r.box(0+Math.sin(a)*2.22,0,Math.cos(a)*2.22,.30,.045,4.15,"plain",0x454c49,a);r.box(Math.sin(a)*4.12,.006,Math.cos(a)*4.12,.31,.047,.21,"plain",trim,a);}
    r.finish();body.add(rotor);
    // Rotor sweep is a subtle single transparent annulus, so under sparse
    // mobile frames the moving blades still read as a spinning rotor.
    const rotorBlur=new T.Mesh(new T.RingGeometry(2.1,4.15,32),new T.MeshBasicMaterial({color:0x8eaaab,transparent:true,opacity:.065,depthWrite:false,side:T.DoubleSide}));
    rotorBlur.rotation.x=-PI/2;rotorBlur.position.set(0,2.813,.08);body.add(rotorBlur);
    const tail=new T.Group(),tailBlade=build(tail);tail.position.set(.16,1.78,-4.9);
    for(const a of [0,PI/2])tailBlade.box(0,0,0,.06,1.35,.14,"plain",0x66706d,0,0,a);
    tailBlade.finish();body.add(tail);group.add(body);body.visible=false;aircraft={body,rotor,tail,door};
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
      // Genuine mobile trolley with continuous aisle-side push handle and
      // exposed wheel brakes, not the static cabinet used for room props.
      part.box(0,.29,0,1.45,.07,.64,"plain",steel);
      part.box(0,.84,0,1.52,.085,.70,"plain",ivory);
      for(const k of sides)for(const l of sides)part.box(.69*k,.54,.30*l,.055,.63,.055,"plain",steel);
      for(const k of sides)part.box(.68*k,.98,-.34,.05,.22,.05,"plain",steel);
      part.box(0,1.04,-.422,1.42,.057,.058,"plain",dark);
      for(let j=0;j<3;j++)part.box(-.48+j*.35,.96,.07,.26,.13,.32,"plain",j===1?0x91674b:0x79928b);
      const wheels=[];
      for(const k of sides)for(const l of sides){
        const wheel=new T.Group(),w=build(wheel);
        w.part(new T.CylinderGeometry(.115,.115,.08,12),0,0,0,"plain",dark,0,0,PI/2);
        w.box(0,0,.048,.12,.028,.017,"plain",steel);w.finish();
        wheel.position.set(k*.65,.115,l*.265);obj.add(wheel);wheels.push(wheel);
        part.box(.65*k,.245,.265*l,.09,.15,.12,"plain",steel);
        part.box(.65*k,.15,.265*l-.11,.10,.035,.16,"plain",red);
      }
      part.finish();group.add(obj);return {obj,q,wheels};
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
    if(roof){
      const mount=plan.walls.filter(w=>w.cover).sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z))[0];
      const x=Math.max(mount.x-mount.w*.49,Math.min(mount.x+mount.w*.49,q.x));
      const z=Math.max(mount.z-mount.d*.49,Math.min(mount.z+mount.d*.49,q.z));
      box(x,2.84,z,.097,1.48,.097,"plain",steel);
      box((x+q.x)/2,3.564,(z+q.z)/2,Math.hypot(x-q.x,z-q.z)+.06,.083,.074,"plain",steel,-Math.atan2(z-q.z,x-q.x));
    }
    box(q.x,parking?3.405:3.19,q.z,.053,parking?1.16:.82,.053,"plain",steel);
    box(q.x,2.83,q.z,.31,.23,.47,"plain",dark,q.yaw);
    box(q.x,2.68,q.z,.08,.055,.08,"neon",red);
  }
  finishPlates();
  b.finish();
  const lights=Array.from({length:10},()=>{
    const mark=new T.Group(),m=build(mark);
    m.part(new T.OctahedronGeometry(.147),0,0,0,"neon",0xffc65a);
    glow(mark,0,0,0,1.2,1.2,0xffbd38,.78);m.finish();group.add(mark);return mark;
  });
  return {group,update(game,t,viewer,range){
    setDetail(viewer,range,game);
    rain.visible=viewer.floor===floor&&(roof||floor===F1&&(Math.abs(viewer.x)>51||Math.abs(viewer.z)>41));
    if(rain.visible)rain.position.set(viewer.x,1.8-(t*8)%4,viewer.z);
    const state=game.hospital;
    updateRoof?.(state,t,viewer);
    const actors=Object.values(game.players||{}).filter(p=>p?.floor===floor&&p.questPose&&!p.hidden&&!p.eliminated);
    for(const c of workControls){
      const {r,type,kind,obj}=c;
      obj.visible=Math.hypot(c.x-viewer.x,c.z-viewer.z)<Math.max(14,range+4);
      if(!obj.visible)continue;
      const q=actors.find(p=>Math.hypot(p.questPose.x-r.station.x,p.questPose.z-r.station.z)<.22&&(p.questPose.type===type||kind==="panel"&&["fuse","wires"].includes(p.questPose.type)))?.questPose;
      const elapsed=t-(c.lastWorkTime??t);
      c.lastWorkTime=t;
      c.visualPose=followQuestPose(c.visualPose,q?{...q,hospital:true}:null,elapsed);
      const stage=hospitalWorkPhase(c.visualPose),v=stage?.fraction||0;
      if(kind==="panel")obj.rotation.x=r.dir*(q?(stage?.motion==="drawer"?-1.8*Math.min(1,v*1.6):-1.8):0);
      if(kind==="drawer")obj.position.z=c.z-r.dir*(q?(stage?.motion==="drawer"?.16*Math.min(1,v*1.6):.16):0);
      if(kind==="wheel")obj.rotation.z=q?.type==="valve"&&stage?.working?.80*Math.sin(v*PI*2):0;
      if(kind==="lever"||kind==="exitLever")obj.rotation.x=-r.dir*(.24+(stage?.working&&stage.motion==="lever"?.72*T.MathUtils.smoothstep(v,0,.35)*(1-T.MathUtils.smoothstep(v,.65,1)):0));
    }
    for(const {obj,q,wheels} of devices){
      const pose=devicePose(q,state);
      obj.visible=!state.used.includes(q.id);
      if(q.kind==="curtain")obj.scale.x=pose.w/q.w;
      const at=obj.position.x||pose.x,next=at+(pose.x-at)*.18;
      obj.position.set(next,0,pose.z);
      if(wheels)for(const wheel of wheels)wheel.rotation.z-=(next-at)/.115;
    }
    if(consolePower)consolePower.visible=game.installed>=2&&Math.hypot(viewer.x-cctv.x,viewer.z-cctv.z)<12;
    for(const {grille,q} of grilles){
      grille.visible=Math.hypot(q.x-viewer.x,q.z-viewer.z)<range+7;
      if(!grille.visible)continue;
      // Only authorized transit data already visible to this viewer.
      let open=0;
      for(const a of Object.values(game.players)){
        const t=a?.transit;
        if(t?.kind!=="vent"||t.end.floor!==floor||Math.abs(t.end.z-q.z)>.01)continue;
        if(Math.abs(t.end.x-q.x)>2.61)continue;
        const v=1-t.remaining/t.duration;
        const phase=q.dir===t.dir?v:1-v;
        open=Math.max(open,Math.min(1,phase*10,(.42-phase)*8));
      }
      grille.scale.y=1-open*.91;
    }
    const frontTarget=state.closed.front?0:1;
    frontSlide=frontSlide==null?frontTarget:frontSlide+(frontTarget-frontSlide)*.26;
    if(Math.abs(frontSlide-frontTarget)<.015)frontSlide=frontTarget;
    entrance.visible=glassLeaves.length>0&&frontSlide<1;
    for(const {leaf,side} of glassLeaves)leaf.position.set(side*(1.49+3.04*frontSlide),0,40);

    for(const {i,obj,w,leaves,obstacles} of routeGates){
      const state50=exitChoreography(game,i),lift=state.exitOpenings!=null||game.exitOpenings!=null?state50.leaf:parkingShutter(state,hospital.escapePlans[i].wait,i);
      obj.visible=true;
      if(i===2){
        // 0%, 30%, 60%, then fully raised. Never snap to the reset pose.
        obj.scale.y=1-lift;obj.position.y=3*lift;obj.visible=lift<.999;
      }else if(i===0){
        // Slide both glass/steel leaves into their surrounding structure.
        for(const {side,leaf} of leaves){leaf.position.x=side*w*.5*(1+lift);leaf.visible=true;}
      }else{
        for(const {side,leaf} of leaves){leaf.rotation.y=-side*PI*.48*lift;leaf.visible=true;}
        for(const {g,side} of obstacles){const a=side<0?Math.max(0,Math.min(1,(state50.progress-.25)*4)):Math.max(0,Math.min(1,(state50.progress-.5)*4));g.position.x=side*(.97+2.15*a);g.position.z=.47-.28*a;g.rotation.y=side*.18*a;}
      }
    }
    for(const o of exitHardware){
      const p=exitChoreography(game,o.i).progress;
      if(o.lampSet){const n=p>=1?2:p>=.5?1:0;for(const [k,l] of o.lampSet.entries())l.visible=k===n;}
      if(o.chain){o.chain.position.y=.18+.072*Math.sin(p*50*Math.PI*2);}
    }
    const post=game.result==="won"&&state.escapedRoute===3?viewer?.hospitalBoarding:null;
    if(landingLamps){
      const lit=(state.routeProgress?.[3]||0)>=2;
      landingLamps.live.visible=lit;
      for(const halo of landingLamps.halos){
        halo.visible=lit;halo.material.opacity=.54+.065*Math.sin(t*1.55);
      }
    }
    if(signalFlare){
      const pose=hospitalFlarePose(state,post),{signal,flareHalo,plume,smokeGeometry,smokePositions}=signalFlare;
      signal.visible=!!pose&&pose.glow>.01;plume.visible=!!pose&&pose.smoke>.01;
      if(pose){
        signal.position.set(pose.x,pose.y,pose.z);
        flareHalo.material.opacity=pose.glow*(.77+.07*Math.sin(t*6));
        plume.material.opacity=.25*pose.smoke;
        for(let i=0;i<28;i++){
          const age=Math.max(0,pose.age-i*.19),spread=.14+.019*i;
          // Trail grows only behind the already launched signal; capped
          // at 28 reusable points, with slow deterministic wind drift.
          const y=1.55+5.1*(Math.min(1,age/1.7)**2)*(3-2*Math.min(1,age/1.7))-.28*Math.max(0,age-1.7);
          smokePositions[i*3]=pad.x+.25+age*.14+Math.sin(i*2.17+t*.4)*spread;
          smokePositions[i*3+1]=Math.max(.6,y)+.018*i;
          smokePositions[i*3+2]=pad.z-.25-age*.09+Math.cos(i*1.67+t*.36)*spread;
        }
        smokeGeometry.setDrawRange(0,Math.min(28,1+Math.floor(pose.age/.19)));
        smokeGeometry.attributes.position.needsUpdate=true;
      }
    }
    if(aircraft){
      const pose=hospitalAircraftPose(state,post);aircraft.body.visible=!!pose;
      if(pose){
        aircraft.body.position.set(pose.x,pose.y,pose.z);
        aircraft.body.rotation.y=pose.yaw;
        aircraft.door.position.z=-1.58*pose.door;
        aircraft.rotor.rotation.y=t*24;aircraft.tail.rotation.x=t*28;
      }
    }
    for(const [id,lamp] of theatreLights)lamp.visible=!!state.lights[id];
    for(const {r,lit} of roomLights)lit.visible=!!state.lights[r.code]&&Math.hypot(r.x-viewer.x,r.z-viewer.z)<(viewer.type?HUNTER_VISUAL_RANGE+15:55);
    for(const d of roomDoors){
      const {q,leaf,W,A}=d,target=state.closed[q.id]?0:W+.04;
      d.slide+=(target-d.slide)*.42;
      if(Math.abs(target-d.slide)<.015)d.slide=target;
      leaf.visible=target===0||d.slide<W;
      if(leaf.visible)leaf.position.set(q.x+Math.cos(A)*d.slide*d.slideSign,0,q.z-Math.sin(A)*d.slide);
    }
    for(const {i,mark,x,z} of exitIndicators){
      const prepared=state.routes?.includes(i),at=state.routeReadyAt?.[i];
      const ready=game.exitOpenings!=null?!!game.exitOpenings[i]?.open:at!=null&&(state.liftClock??0)>=at&&(i===3||prepared);
      mark.material.color.setHex(ready?0x68bc82:prepared?0xc49e59:0x9b442d);
      mark.visible=Math.hypot(viewer.x-x,viewer.z-z)<(viewer.type?HUNTER_VISUAL_RANGE:42);
    }
    for(const gate of rampGates)gate.visible=game.installed<2;
    for(const obj of ripple)obj.scale.setScalar(.37+(t*.7)%1.55);
    for(const {obj,q} of supplies)obj.visible=!state.used.includes(q.id);
    const riders=[game.ghost,game.partner,...Object.values(game.players)].map(p=>p?.transit).filter(a=>a?.kind==="lift");
    for(const {q,side,leaf} of doors){
      const ride=riders.find(a=>a.car===q.id&&Math.abs(a.y-elevation(floor))<.1);
      const open=hospital.liftDoorOpen?.(state,q.id,floor)??ride?.open??0;
      leaf.position.set(q.x+side*(.67+open*1.25),1e-3,24);leaf.visible=open<.998;
    }
    for(const {id,floor,led} of signs)led.visible=game.installed>=2&&state.cars[id]===floor;
    for(const {id,lit} of liftCalls){
      const trip=state.liftTrips?.[id],door=hospital.liftDoorOpen?.(state,id,floor)??0;
      lit.visible=game.installed>=2&&(door>.01||trip?.destination===floor||trip?.origin===floor);
      lit.material.color.setHex(door>.95?0x65d49d:0xffb34f);
    }
    const tasks=viewer?.job?[...currentTasks(game,viewer),...escapeTasks(state)].filter(q=>q.floor===floor):[];
    for(const [i,mark] of lights.entries()){
      const q=tasks[i];mark.visible=!!q;
      if(q){mark.position.set(q.x,1.46+.09*Math.sin(t*3),q.z);mark.rotation.y=t*2;}
    }
  }};
}
// Only the duct is a cutaway. The lift car moves inside the hospital scene.
export function travelShot(build,sign){
  const scene=new T.Scene(),tunnel=new T.Group();
  scene.background=new T.Color(0x020606);
  scene.add(tunnel);
  const duct=build(tunnel);
  const hands=[];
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


  }
  duct.box(0,.54,-9,1.22,1.1,.06,"neon",0x8bc4a9);
  for(let i=0;i<8;i++)duct.box(0,.08+i*.135,-8.89,1.2,.085,.06,"plain",dark);
  duct.finish();
  return {scene,pose(camera,p,u){
    const a=p.transit,v=1-a.remaining/a.duration,phase=v*PI*6;
    u.lamp.value=1.25;u.power.value=.35;u.blind.value=u.ghostSight.value=0;
    u.exposure.value=1.65*Math.min(1,v*10,(1-v)*10);
    // Host holds the body at the entry until emergence. The first-person
    // inset travels the actual distance between the two F2 anchors.
    const length=p.floor===F2?Math.hypot(a.end.x-p.x,a.end.z-p.z):8.44;
    const z=.7-length*v;
    camera.position.set(.033*Math.sin(phase),.425+.037*Math.cos(phase*2),z);
    camera.rotation.set(-.24-.084*Math.sin(phase),0,.026*Math.sin(phase),"YXZ");
    hands.forEach((hand,i)=>{
      const t=phase+i*PI;
      hand.position.set((i?1:-1)*.238,.124+.06*Math.sin(t),z-.47-.161*Math.cos(t));
      hand.rotation.x=.35+.13*Math.sin(t);
    });
  }};
}
