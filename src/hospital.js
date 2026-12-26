import { B,F1,F2,ROOF,hospitalPlans,levels,levelName,levelCode,pad,elevation,hospitalClear,devicePose,closedDoors } from "./hospital-plan.js";
import { distance,sight,hospitalPassable } from "./floor.js";
import { addItem,full } from "./inventory.js";
import { animate } from "./actor-motion.js";
import { hideDuration } from "./hospital-hide-motion.js";

export const hospitalScenario={
  map:"โรงพยาบาลร้าง",episode:"เวรสุดท้ายของสายฝน",mode:"เนื้อเรื่อง",seconds:1593,
  intro:"สิบเจ็ดปีหลังโรงพยาบาลปิด วิทยุกู้ภัยรับเสียงพยาบาลสายฝนอีกครั้ง “รถคันที่สามยังไม่ได้ออกจากตึก ช่วยดูรายชื่อให้ที”",
};
const station=(floor,id)=>{
  const r=hospitalPlans[floor].rooms[id];
  return {...r.station,name:r.name,id};
};
const panel=station(B,0);
// Independent objectives within a chapter can be split between teammates.
// Keep narrative text and coordinates out of network snapshots.
export const chapters=[
  [
    [F1,8,"เปิดใบคัดกรอง","กู้ภัยส่งผู้ป่วยมา 8 คน แต่ในใบรับตัวมีเพียง 5 ชื่อ ขอบกระดาษเขียนว่า “ตรวจกล้องรถคันที่สาม”"],
    [B,3,"เปิดกล้องรถกู้ชีพ","ภาพสุดท้ายเป็นเปลว่างสามเตียง สายฝนกำลังถอดฟิวส์ออกจากลิฟต์เพื่อหยุดมันที่ชั้นใต้ดิน"],
  ],[
    [F1,3,"เก็บฟิวส์ตู้ยา","ใต้กล่องยามีป้ายติดฟิวส์ “ห้องไฟ B1”", "fuse"],
    [B,2,"เก็บฟิวส์ช่าง","สมุดซ่อมระบุว่าลิฟต์รับคำสั่งจากดาดฟ้าเองทุกคืน เวลา 03:33","fuse"],
  ],[
    [B,0,"ต่อไฟลิฟต์","ลิฟต์ใช้ได้แล้ว เสียงเคาะดังมาจากชั้นสอง สามครั้ง แล้วเงียบไป","panel"],
  ],[
    [F1,5,"ค้นป้ายข้อมือ","มีรอยตัดบนป้ายข้อมือสามเส้น เลขเตียงยังอ่านได้"],
    [F1,1,"กู้ทะเบียนที่ถูกลบ","ชื่อที่หายไปคือ ดาว จันทร์ และแสง พวกเขาถูกย้ายขึ้นวอร์ดหลังโรงพยาบาลประกาศปิด"],
    [F1,0,"ส่องฟิล์มปอด","ฟิล์มทั้งสามใบประทับเวลาเดียวกัน แต่มีลายมือแพทย์เขียนทับว่า “ไม่เคยรับตัว”"],
    [F1,7,"เทียบรหัสตัวอย่าง","รหัสจากห้องแล็บตรงกับเตียง 201 ถึง 203 สายฝนยังตามหาญาติของทั้งสาม"],
  ],[
    [F2,0,"ต่อสายออกซิเจน","สายออกซิเจนถูกถอดจากผนังในคืนที่ไฟดับ"],
    [F2,1,"ปลดล็อกระบบฉุกเฉิน","ประตูห้องผ่าตัดเปิดได้แล้ว ใต้รถเข็นมีเทปบันทึกการส่งเวร"],
    [F2,7,"ฟังเทปส่งเวร","สายฝนฝากไว้ว่า “เรียกชื่อพวกเขาตามคิวไฟหัวเตียง อย่าให้ใครถูกลืมอีก”"],
  ],[
    [F2,4,"ตอบรับเตียง 201","ดาวตอบกลับทางอินเตอร์คอม “ฝากบอกแม่ว่าฉันมาถึงแล้ว”"],
    [F2,5,"ตอบรับเตียง 202","จันทร์บอกว่า “สายฝนไม่ได้ทิ้งเรา เธอติดอยู่ในลิฟต์”"],
    [F2,6,"ตอบรับเตียง 203","แสงกระซิบว่า “ส่งรายชื่อขึ้นเสาวิทยุบนดาดฟ้านะ”"],
  ],[
    [F2,2,"บันทึกเสียงผู้ป่วย","เสียงทั้งสามถูกรวมเป็นไฟล์เดียว มีเสียงหายใจของคนที่สี่แทรกอยู่ท้ายเทป"],
    [B,4,"เปิดสมุดยาม","ยามลงชื่อคนติดในลิฟต์เพียงคนเดียว สายฝนยังอยู่ในนั้นตอนช่างเชื่อมประตูปิด"],
    [F1,6,"ลงชื่อเวรสุดท้าย","คุณเติมชื่อสายฝนลงช่องที่ว่าง เสียงเครื่องพิมพ์ทำงานทั้งที่ไม่มีกระดาษ"],
  ],[
    [ROOF,3,"สตาร์ตเครื่องสำรอง","เครื่องส่งสัญญาณของโรงพยาบาลกลับมาทำงาน ไฟสถานะบนเสาวิทยุติดขึ้น"],
    [ROOF,1,"ปรับเสารับสัญญาณ","ความถี่ 33.3 เปิดแล้ว ปลายสายรอรายชื่อผู้สูญหาย"],
  ],[
    [ROOF,0,"ส่งรายชื่อทั้งสี่","ศูนย์รับแจ้งเหตุตอบรับข้อมูลครบสี่ชื่อ “รับทราบ ปิดเวรได้” ไฟลิฟต์ดับลงทีละชั้น"],
  ],[
    [F2,2,"ยืนยันปิดเวรสุดท้าย","ที่ห้องควบคุม รายชื่อทั้งสี่ได้รับการยืนยันในบันทึกเวรแล้ว สายฝนวางสาย คุณเลือกทางออกได้แล้ว"],
  ],
].map(group=>group.map(([floor,id,title,line,kind="task"])=>({
  ...station(floor,id),title,line,kind,
})));
export const taskTotal=chapters.flat().length;
// More survivors can investigate extra wings in parallel. Keep this choice
// for the whole round so a disconnect cannot invalidate an active task.
const additional=[
  [3,F1,"ธนาคารเลือด","ตรวจเลือดสำรอง","สามถุงที่เบิกคืนนั้นยังอยู่ครบ ไม่มีใครมารับ"],
  [4,F2,"ห้องแยก","ปลดล็อกห้องแยก","เสียงเคาะในห้องว่างดังตามคิวไฟเรียกพยาบาล"],
  [6,B,"ห้องเก็บศพ","ตรวจป้ายชื่อในห้องศพ","ในลิ้นชักที่สี่มีป้ายชื่อสายฝนและบัตรพนักงานที่ยังไม่ถูกเจาะคืน"],
  [7,ROOF,"เครื่องลิฟต์","สับสวิตช์สื่อสารฉุกเฉิน","เสียงในช่องลิฟต์เงียบลง ไฟรับส่งสัญญาณกลับมาแล้ว"],
].map(([chapter,floor,name,title,line])=>({chapter,...station(floor,hospitalPlans[floor].rooms.find(r=>r.name===name).id),title,line,kind:"task"}));
export const caseChapter=(h,id)=>[...(chapters[id]||[]),...additional.slice(0,h.extra||0).filter(q=>q.chapter===id)];
export const caseTotal=h=>taskTotal+(h.extra||0);
// A route is never unlocked merely by reaching a floor or by counting
// duplicates. Every authored chapter (including round-fixed extra tasks)
// must have been completed by the host in the normal sequence.
export function hospitalCaseComplete(h){
  if(h.chapter!==chapters.length||h.log.length!==caseTotal(h))return false;
  let offset=0;
  for(let c=0;c<chapters.length;c++){
    const n=caseChapter(h,c).length;
    const entries=h.log.slice(offset,offset+n);
    if(entries.some(([chapter,index])=>chapter!==c||!Number.isInteger(index)||index<0||index>=n)||
       new Set(entries.map(([,index])=>index)).size!==n)return false;
    offset+=n;
  }
  return true;
}
const callStage=5;
export const callOrder=h=>h.order.map(i=>201+i).join(" → ");
export function initHospital(game,random=Math.random){
  const order=[0,1,2];
  for(let i=2;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  game.map="hospital";
  game.hospital={chapter:0,done:[],log:[],order,used:[],closed:{},lights:{},cars:[F1,F1,B,F2],liftClock:0,liftTrips:{},routeProgress:{},routeReadyAt:{},alarms:{}};
  game.hospital.extra=Math.min(4,Math.floor(Object.keys(game.players).length/2));
  game.stage="hospital";
  game.seconds=hospitalScenario.seconds;
  game.fuses=[{taken:false},{taken:false}];
  game.decoys=[];
  for(const [i,p] of Object.values(game.players).entries()){
    Object.assign(p,{x:[0,-1.2,1.2,-2.4][i%4]+Math.floor(i/4)*.6,z:.4+Math.floor(i/4),floor:F1,yaw:Math.PI});
  }
  for(const [i,g] of [game.ghost,game.partner].entries()){
    if(g)Object.assign(g,{x:i?12:-12,z:0,floor:i?F2:B});
  }
  for(const floor of levels)for(const x of [-10.9,11]){
    const item={type:x<0?"light":"ward",id:game.nextItemId++};
    if(item.type==="light")item.battery=180;
    game.drops.push({x,z:-1.65,floor,item});
  }
}
export const inCallStage=h=>h.chapter===callStage;
export function currentTasks(game,p){
  const h=game.hospital;
  if(inCallStage(h))return [chapters[h.chapter][h.order[h.done.length]]];
  if(h.chapter===1||h.chapter===2){
    const tasks=chapters[1].filter((_,i)=>!game.fuses[i].taken);
    for(const d of game.drops)if(d.item.type==="fuse")tasks.push({...d,title:"เก็บฟิวส์ที่ตก",name:"จุดสีฟ้า",kind:"pickup"});
    if(p?.items?.some(item=>item.type==="fuse")||!tasks.length)tasks.unshift(chapters[2][0]);
    return tasks;
  }
  return caseChapter(h,h.chapter).filter((_,i)=>!h.done.includes(i));
}
export function hospitalMission(game,p){
  const h=game.hospital,tasks=currentTasks(game,p);
  const next=tasks.find(t=>t.floor===p?.floor)??tasks[0];
  if(!next){
    if(!hospitalCaseComplete(h))return {title:"ตรวจบันทึกภารกิจ",hint:"ทางหนีทั้ง 4 ยังล็อก"};
    const exits=escapeTasks(h);
    const t=exits.filter(q=>(h.routeProgress?.[q.route]||0)>0).sort((a,b)=>(h.routeProgress[b.route]||0)-(h.routeProgress[a.route]||0))[0];
    if(!t)return {title:"เปิดทางหนีทั้ง 4 แล้ว",hint:"เลือกเส้นทางในสมุด M"};
    const ready=h.routeReadyAt?.[t.route],wait=ready==null?0:Math.max(0,Math.ceil(ready-h.liftClock));
    return {title:wait?"รอ "+escapePlans[t.route].name+" "+wait+" วิ":t.title,hint:levelCode(t.floor)+" · "+t.name,target:t};
  }
  const metres=p?.floor===next.floor?" · "+Math.ceil(Math.hypot(p.x-next.x,p.z-next.z))+" ม.":"";
  const hint=(inCallStage(h)?levelCode(F2)+" · "+callOrder(h):levelCode(next.floor)+" · "+next.name+metres)+" · ทางหนีล็อก "+h.log.length+"/"+caseTotal(h);
  return {title:next.title+(next.kind==="panel"?" "+game.installed+"/2":""),hint,target:next};
}
// All passengers of a car share a single host clock and trip. Unlike the
// round timer, this clock cannot jump when a player is caught. No relay or
// client chooses coordinates, arrival time, or a seat.
export const HOSPITAL_LIFT_CAPACITY=6;
const liftActors=game=>[game.ghost,game.partner,...Object.values(game.players)].filter(Boolean);
// Transit is normally private and unattackable across floors. Only actors
// sharing this physical cabin can see each other while in the ride.
export function sameLiftTrip(a,b){
  const x=a?.transit,y=b?.transit;
  return !!a&&!!b&&a!==b&&x?.kind==="lift"&&y?.kind==="lift"&&x.car===y.car&&Number.isFinite(x.started)&&x.started===y.started;
}
const liftElapsed=(h,trip)=>(h.liftClock||0)-trip.started;
function liftBoarding(h,trip,floor){
  return trip.origin===floor&&liftElapsed(h,trip)<=trip.departure-.9&&
    (trip.seats||[]).length<HOSPITAL_LIFT_CAPACITY;
}
export function liftCanBoard(game,floor,id,destination){
  if(game.installed<2)return false;
  const h=game.hospital,trip=h.liftTrips?.[id];
  return !trip||liftBoarding(h,trip,floor)&&(destination==null||destination===trip.destination);
}
export function liftDoorOpen(h,id,floor){
  const trip=h.liftTrips?.[id];
  if(!trip)return 0;
  const t=liftElapsed(h,trip);
  if(floor===trip.origin)return clamp(Math.min((t-trip.wait)/.35,(trip.departure-t)/.35));
  if(floor===trip.destination)return clamp(Math.min((t-trip.arrive)/.35,(trip.duration-t)/.35));
  return 0;
}
export function tickHospitalLifts(game,dt){
  const h=game.hospital;
  if(!h)return;
  h.liftClock=(h.liftClock||0)+dt;
  // A car still completes its course when every passenger disconnects.
  // Seats are occupancy only, not player identities.
  for(const [id,trip] of Object.entries(h.liftTrips||{})){
    trip.seats=liftActors(game).filter(p=>p.transit?.kind==="lift"&&p.transit.car===Number(id)).map(p=>p.transit.seat);
    const elapsed=liftElapsed(h,trip);
    if(elapsed>=trip.arrive)h.cars[id]=trip.destination;
    if(elapsed>=trip.duration-1e-8)delete h.liftTrips[id];
  }
}
export function hospitalTravel(game,p){
  if(!p||p.transit||p.hidden||p.hospitalHide||p.camera!=null||p.eliminated||p.downed)return null;
  const port=hospitalPlans[p.floor]?.ports.find(q=>distance(p,q)<1.46&&sight(p,q,game));
  if(!port)return null;
  if(port.kind==="vent"&&!p.job)return null;
  if(port.kind==="lift"&&game.installed<2)return {kind:"locked",text:"ลิฟต์ดับ · ติดตั้งฟิวส์ที่ B1 ("+game.installed+"/2)"};
  const verb=({lift:"ลิฟต์",stairs:"บันได",ramp:"ทางลาด",vent:"มุดท่อ"})[port.kind];
  if(port.kind==="lift"&&!liftCanBoard(game,p.floor,port.id))
    return {kind:"locked",text:"ลิฟต์เต็มหรือกำลังเดินทาง · ใช้ตัวข้าง ๆ"};
  if(port.kind==="ramp"&&game.installed<2)return {kind:"locked",text:"ประตูเหล็กล็อกอยู่ · คืนไฟก่อน"};
  const trip=port.kind==="lift"?game.hospital.liftTrips?.[port.id]:null;
  return {kind:port.kind,verb,port,...(trip?{destination:trip.destination}:{}),
    text:port.kind==="lift"?"ลิฟต์"+port.name+" · "+(trip?"ขึ้นร่วมไป "+levelCode(trip.destination):levelCode(game.hospital.cars[port.id])+" · เลือกชั้น"):verb+" → "+port.name};
}
// Recompute the origin from the host's actor. No packet may supply coordinates.
export function startTravel(game,p,request){
  const a=hospitalTravel(game,p);
  if(!a?.port)return false;
  const q=a.port,kind=q.kind;
  let end=q.end,duration=kind==="vent"?2.65:kind==="ramp"?5.8:4.4;
  const ride={kind,origin:{x:p.x,z:p.z,floor:p.floor},dir:q.dir};
  if(kind==="lift"){
    const floor=levels.find(n=>request==="lift:"+n);
    if(!floor||floor===p.floor||!liftCanBoard(game,p.floor,q.id,floor))return false;
    const h=game.hospital;
    const trips=h.liftTrips??={};
    let trip=trips[q.id];
    const occupied=new Set(liftActors(game).filter(a=>a.transit?.kind==="lift"&&a.transit.car===q.id).map(a=>a.transit.seat));
    const seat=Array.from({length:HOSPITAL_LIFT_CAPACITY},(_,i)=>i).find(i=>!occupied.has(i));
    if(seat==null)return false;
    if(!trip){
      const wait=.55+.65*Math.abs(h.cars[q.id]-p.floor),departure=wait+3;
      const arrive=departure+1.1+.7*Math.abs(floor-p.floor);
      trip={origin:p.floor,destination:floor,started:h.liftClock||0,wait,departure,arrive,duration:arrive+1.6,seats:[]};
    }
    const column=[0,-.8,.8][seat%3],row=Math.floor(seat/3);
    end={x:q.x+column,z:q.z-.2-row*.65,floor};
    if(!hospitalClear(end.x,end.z,floor,game))return false;
    trips[q.id]=trip;
    trip.seats=[...occupied,seat];
    const elapsed=liftElapsed(h,trip);
    Object.assign(ride,{car:q.id,cabX:q.x,seat,seatZ:25.32+row*.83,started:trip.started,
      wait:trip.wait,departure:trip.departure,arrive:trip.arrive,
      enterStart:Math.max(trip.wait+.25,elapsed)});
    duration=trip.duration;
  }else if(request!==true)return false;
  if(kind==="stairs")ride.core=q.core;
  const yaw=kind==="lift"?0:kind==="ramp"?(end.floor===B?0:Math.PI):kind==="vent"?-q.dir*Math.PI/2:q.dir>0?0:Math.PI;
  const elapsed=kind==="lift"?(game.hospital.liftClock||0)-ride.started:0;
  p.transit={...ride,yaw,duration,remaining:duration-elapsed,end,name:kind==="lift"?levelName(end.floor):q.name,
    ...(kind==="lift"?{y:elevation(p.floor),open:0}:{})};
  p.motion=0;p.running=false;p.light=false;
  delete p.repair;
  return true;
}
const clamp=t=>Math.max(0,Math.min(1,t));
const mix=(a,b,t)=>a+(b-a)*clamp(t);
export function tickTravel(p,input,dt,game){
  const a=p.transit;
  if(!a)return false;
  if(input)input.use=input.skill=input.perk=input.attack=input.ward=input.drop=input.channel=input.decoy=false;
  if(a.kind==="lift"&&a.started!=null)a.remaining=a.duration-((game.hospital.liftClock||0)-a.started);
  else a.remaining-=dt;
  const elapsed=a.duration-a.remaining,t=elapsed/a.duration,from=a.origin,to=a.end;
  const y=elevation(from.floor),top=elevation(to.floor);
  if(a.kind==="stairs"){
    // Two flights in the same shaft, joined by a level half-landing.
    const {x,z,dir}=a.core,k=Math.sign(top-y);
    const u=clamp((t-.42)/.16),first=clamp((t-.1)/.32),last=clamp((t-.58)/.31);
    p.x=mix(from.x,x-1.35*k,t/.1)+2.7*k*u;
    p.z=mix(from.z,z,t/.1)+dir*(first-last)*5.36-.95*dir*clamp((t-.89)/.11);
    a.y=mix(y,top,(clamp(first*1.35)+clamp((last-.26)*1.35))/2);
    a.look=(dir>0?Math.PI:0)+dir*k*Math.PI*clamp((t-.37)/.26);
    a.pitch=k>0?-.21:-.76;
  }else if(a.kind==="lift"){
    const boarding=clamp(Math.min((elapsed-a.wait)/.35,(a.departure-elapsed)/.35));
    const exiting=clamp(Math.min((elapsed-a.arrive)/.35,a.remaining/.35));
    a.open=Math.max(boarding,exiting);
    const enter=clamp((elapsed-a.enterStart)/.65),leave=clamp((elapsed-a.arrive-.35)/.9);
    a.y=mix(y,top,(elapsed-a.departure)/(a.arrive-a.departure));
    p.x=mix(from.x,to.x,enter);p.z=mix(from.z,a.seatZ,enter)+(to.z-a.seatZ)*leave;
    a.look=Math.PI*(1-clamp((elapsed-a.enterStart-.2)/.5));
    a.pitch=.29;
  }else if(a.kind==="ramp"){
    p.x=mix(from.x,to.x,t);p.z=mix(from.z,to.z,t);a.y=mix(y,top,t);a.look=a.yaw;a.pitch=-.1;
  }
  if(a.remaining<=1e-8){
    Object.assign(p,to,{yaw:a.yaw+(p.job?0:Math.PI),pitch:0});
    delete p.transit;
  }
  return true;
}
// A forward step onto the first tread also starts the flight. E is an
// alternative for touch users and allows bots to use exactly the same path.
export function enterFlight(game,p){
  const q=hospitalPlans[p.floor].ports.find(q=>q.core&&Math.abs(p.x-q.x)<1&&
    (q.core.z-p.z)*q.dir<.54&&(q.core.z-p.z)*q.dir>0);
  if(q)startTravel(game,p,true);
}
// Four alternative routes unlock simultaneously after the whole case.
// Each requires distinct preparations followed by a defended evacuation window.
const escapeStation=(floor,name,title)=>({...station(floor,hospitalPlans[floor].rooms.find(r=>r.name===name).id),title});
export const ESCAPE_WAIT_SECONDS=15;
export const escapePlans=[
  ["ประตูหน้า",[
    escapeStation(B,"อุปกรณ์ 2","ค้นบัตรผ่านสำรองในคลัง"),
    escapeStation(F1,"ลงทะเบียน","ปลดล็อกระบบควบคุมประตูรั้ว"),
  ],F1,0,56,"ประตูรั้วหน้า"],
  ["ฉุกเฉิน",[
    escapeStation(F2,"เวชภัณฑ์","ค้นมือจับปลดล็อกฉุกเฉิน"),
    escapeStation(F1,"กู้ชีพ 1","ต่อมือจับปลดสลักฉุกเฉิน"),
  ],F1,-67,-10,"ทางออกฉุกเฉิน"],
  ["ลานจอดรถ",[
    escapeStation(F1,"เก็บของ 1","หาอุปกรณ์สตาร์ตเครื่องไฟ"),
    escapeStation(B,"เครื่องกำเนิดไฟ","เดินเครื่องเปิดประตูเหล็ก"),
  ],B,0,37,"ประตูเหล็ก B1"],
  ["เฮลิคอปเตอร์",[
    escapeStation(ROOF,"อุปกรณ์ 1","ค้นพลุส่งสัญญาณ"),
    escapeStation(ROOF,"อุปกรณ์ 2","เตรียมไฟนำร่อนลาน ฮ."),
  ],ROOF,pad.x,pad.z,"ลาน ฮ."],
].map(([name,stations,floor,x,z,where],i)=>{
  const prep=stations.map((point,phase)=>({...point,kind:"unlock",route:i,phase}));
  return {name,key:prep[0],prep,wait:i===3?12:ESCAPE_WAIT_SECONDS,exit:{floor,x,z,name:where,title:"หนีทาง"+name,kind:"leaveSite",route:i}};
});
export function escapeTasks(h){
  return hospitalCaseComplete(h)?escapePlans.map((plan,i)=>plan.prep[h.routeProgress?.[i]||0]||plan.exit):[];
}
// A closed door occludes an aim ray to its centre. Test the near face,
// not the opposite side of a wall; require a real, adjacent actor.
function doorFace(p,d){
  const alongX=d.w>d.d,side=Math.sign(alongX?p.z-d.z:p.x-d.x)||1;
  return {...d,x:d.x+(alongX?0:side*(d.w/2+.06)),z:d.z+(alongX?side*(d.d/2+.06):0)};
}
const insideLeaf=(p,d)=>p?.floor===d.floor&&Math.abs(p.x-d.x)<d.w/2+.23&&Math.abs(p.z-d.z)<d.d/2+.23;
const leafOccupies=(p,d)=>!!p&&!p.eliminated&&(
  !p.hidden&&!p.transit&&insideLeaf(p,d)||
  p.hospitalHide&&[p.hospitalHide.exit,p.hospitalHide.entered].some(q=>insideLeaf(q,d)));
export function hospitalDoorAction(game,p,requested=null){
  if(!game.hospital||!p||p.transit||p.hidden||p.hospitalHide||p.eliminated||p.downed)return null;
  const h=game.hospital,plan=hospitalPlans[p.floor];
  if(!plan)return null;
  const door=plan.doors.filter(d=>(requested==null||d.id===requested)&&distance(p,d)<1.36&&sight(p,doorFace(p,d),game))
    .sort((a,b)=>distance(p,a)-distance(p,b))[0];
  if(!door)return null;
  if(door.id==="front"&&game.installed<2&&!h.routes?.includes(0))return null;
  const closed=!!h.closed[door.id];
  const forward=p.job?-1:1;
  const dx=door.x-p.x,dz=door.z-p.z,range=Math.hypot(dx,dz);
  // Open a closed leaf while walking up to it, but do not let an open
  // door's prompt mask a switch or task behind the player.
  if(door.id!=="front"&&!closed&&requested==null&&range>.15&&(forward*(Math.sin(p.yaw)*dx+Math.cos(p.yaw)*dz))<range*.55)return null;
  if(!closed&&[game.ghost,game.partner,...Object.values(game.players)].some(q=>leafOccupies(q,door)))
    return {kind:"locked",text:"มีคนขวางประตู"};
  return{kind:"door",text:(closed?"เปิด":"ปิด")+(door.id==="front"?"ประตูอัตโนมัติ":"ประตู "+door.roomCode),verb:closed?"เปิด":"ปิด",
    point:{...door,kind:"door",door:door.id}};
}
export function toggleHospitalDoor(game,p,id){
  const action=hospitalDoorAction(game,p,id);
  if(action?.kind!=="door")return false;
  const h=game.hospital,q=action.point;
  h.closed[id]=!h.closed[id];
  h.event=(h.event||0)+1;h.last={kind:"door",x:q.x,z:q.z,floor:q.floor};
  return true;
}
export function hospitalUtility(game,p,ghost=false){
  const h=game.hospital;
  const plan=hospitalPlans[p.floor];
  const door=hospitalDoorAction(game,p);
  // Opening a blocked path is more important than nearby furnishings.
  if(door?.kind==="door"&&h.closed[door.point.door])return door;
  const point=plan.spots.map(q=>q.kind==="push"?{...q,x:devicePose(plan.devices.find(d=>d.id===q.id),h).x}:q).filter(q=>q.kind!=="door"&&(!ghost||q.kind==="switch")&&!h.used.includes(q.id)&&distance(p,q)<1.36&&
    (q.kind==="curtain"||sight(p,q,game))).sort((a,b)=>distance(a,p)-distance(b,p))[0];
  if(!point||door?.kind==="door"&&distance(p,door.point)<=distance(p,point))return door;
  const {kind,id}=point;
  if(kind==="hide"&&Object.values(game.players).some(a=>!a.eliminated&&(a.hidden===id||a.hospitalHide?.id===id)))return {kind:"locked",text:"ที่ซ่อนนี้มีคนอยู่แล้ว"};
  if(kind==="hide"&&[game.ghost,game.partner].some(g=>g?.active&&!g.delay&&!g.stun&&!g.frozen&&distance(p,g)<2.5&&sight(p,g,game)))
    return {kind:"locked",text:"ผีมองอยู่ สลัดให้หลุดก่อน"};
  if(kind==="camera"&&game.installed<2)return {kind:"locked",text:"กล้องดับ · คืนไฟลิฟต์ก่อน"};
  if(kind==="heal"&&p.lives>=2)return {kind:"locked",text:"พลังชีวิตเต็มแล้ว"};
  if(kind==="supply"&&full(p))return {kind:"locked",text:"ของเต็ม"};
  const text={glass:"ทุบกระจก",push:"ผลักรถเข็น",curtain:h.closed[id]?"ปิดม่าน":"เปิดม่าน",hide:"ซ่อน"+point.name,camera:"ดูกล้องสด · 15 วิ",switch:(h.lights[point.roomCode]?"ปิดไฟ ":"เปิดไฟ ")+point.roomCode,
    heal:"ใช้ชุดปฐมพยาบาล",supply:"เก็บ"+(id%2?"ยันต์":"ไฟฉาย"),door:h.closed.front?"เปิดประตูอัตโนมัติ":"ปิดประตูอัตโนมัติ"}[kind];
  return {kind,text,point,verb:kind==="switch"?(h.lights[point.roomCode]?"ปิด":"เปิด"):"ใช้"};
}
// Leave through the same authored approach. The actor becomes targetable
// in the clear tile at exit START and stays there until the visual crawl
// finishes. No immunity, collision bypass, duplicated item or stale input.
export function leaveHospitalHide(game,p,immediate=false){
  const hide=p.hospitalHide;
  if(!hide)return false;
  const exit=[hide.exit,hide.entered].find(q=>q&&hospitalClear(q.x,q.z,q.floor,game));
  if(!exit)return false;
  if(hide.phase==="enter"){
    // Hit/disconnect before concealment: the current body position is
    // already a valid approach, so do not grant a free teleport.
    if(!hospitalClear(p.x,p.z,p.floor,game))Object.assign(p,exit);
  }else Object.assign(p,exit,{yaw:hide.yaw,pitch:0});
  Object.assign(p,{hidden:0,hideTime:0,running:false,light:false});
  if(immediate||hide.phase==="enter"||hide.phase==="exit"){
    delete p.hospitalHide;
  }else{
    const duration=hideDuration(hide.kind,"exit");
    Object.assign(hide,{phase:"exit",duration,remaining:duration,exit:{...exit}});
    animate(p,"leave");
  }
  return true;
}
export function tickHospitalHide(game,p,input,dt){
  const hide=p.hospitalHide;
  if(!hide)return false;
  if(p.eliminated||p.downed){leaveHospitalHide(game,p,true);return false;}
  const use=input?.use===true;
  if(input)input.use=input.ward=input.skill=input.drop=input.channel=input.attack=input.perk=input.decoy=false;
  p.running=false;p.light=false;p.motion=0;delete p.repair;
  if(hide.phase==="hidden"){
    p.hideTime+=dt;
    if(use||p.hideTime+1e-9>=p.quiet+6){
      const timed=!use;
      if(leaveHospitalHide(game,p)&&timed)p.ejections=(p.ejections||0)+1;
    }
    return true;
  }
  hide.remaining=Math.max(0,hide.remaining-dt);
  if(hide.phase==="enter"){
    // First move only along the verified free segment to the authored
    // approach. Keep the actual hitbox in the aisle, visible to hunters,
    // until the entire crawl/closet motion is finished.
    const t=Math.min(1,(1-hide.remaining/hide.duration)/.28),v=t*t*(3-2*t);
    const q={x:hide.entered.x+(hide.exit.x-hide.entered.x)*v,z:hide.entered.z+(hide.exit.z-hide.entered.z)*v,floor:p.floor};
    if(!hospitalClear(q.x,q.z,q.floor,game)||!hospitalPassable(p,q,closedDoors(game,p.floor))){
      leaveHospitalHide(game,p,true);return true;
    }
    Object.assign(p,q,{yaw:hide.yaw,pitch:0});
    if(hide.remaining<=1e-9){
      // Concealment is a single authorized host event at the actual prop.
      Object.assign(p,{x:hide.x,z:hide.z,hidden:hide.id,hideTime:0});
      hide.phase="hidden";hide.remaining=0;
    }
  }else if(hide.phase==="exit"&&hide.remaining<=1e-9)delete p.hospitalHide;
  return true;
}
export function utility(game,p,q){
  if(p.hospitalHide)return false;
  const h=game.hospital;
  switch(q.kind){
    case "hide":
      if(!q.shelter||p.hospitalHide||p.downed||p.eliminated||p.transit||Object.values(game.players).some(a=>!a.eliminated&&(a.hidden===q.id||a.hospitalHide?.id===q.id)))return false;
      if(!hospitalClear(q.shelter.exit.x,q.shelter.exit.z,q.floor,game)||!hospitalPassable(p,q.shelter.exit,closedDoors(game,p.floor)))return false;
      // Host owns the actual approach and shelter anchor. During the
      // animation the survivor remains attackable at a valid free tile.
      const duration=hideDuration(q.shelter.kind,"enter");
      p.hospitalHide={...q.shelter,id:q.id,phase:"enter",duration,remaining:duration,enterYaw:p.yaw,
        entered:{x:p.x,z:p.z,floor:p.floor}};
      Object.assign(p,{hidden:0,hideTime:0,quiet:14,running:false,light:false});
      delete p.guardDash;delete p.repair;
      animate(p,"hide");
      break;
    case "push":case "curtain":{
      const device=hospitalPlans[q.floor].devices.find(d=>d.id===q.id);
      const next=devicePose(device,{closed:{[q.id]:!h.closed[q.id]}});
      if([game.ghost,game.partner,...Object.values(game.players)].some(v=>leafOccupies(v,next)))return false;
      h.closed[q.id]=!h.closed[q.id];break;
    }
    case "glass":h.used.push(q.id);break;
    case "door":return toggleHospitalDoor(game,p,q.door);
    case "camera":p.camera=0;p.monitorTime=15;break;
    case "switch":
      if(!hospitalPlans[q.floor]?.rooms.some(r=>r.code===q.roomCode))return false;
      h.lights[q.roomCode]=!h.lights[q.roomCode];break;
    case "heal":p.lives=Math.min(2,p.lives+1);h.used.push(q.id);break;
    case "supply":if(!addItem(game,q.id%2?"ward":"light",p))return false;h.used.push(q.id);break;
  }
  h.event=(h.event||0)+1;
  h.last={kind:q.kind,x:q.x,z:q.z,floor:q.floor};
  return true;
}
export function hospitalAction(game,p){
  const travel=hospitalTravel(game,p);
  if(travel)return travel;
  const h=game.hospital;
  const door=hospitalDoorAction(game,p);
  if(door?.kind==="door"&&h.closed[door.point.door])return door;
  const near=q=>distance(p,q)<1.65&&sight(p,q,game);
  if(near(panel)&&game.installed<2){
    if(h.chapter!==1&&h.chapter!==2)return {kind:"locked",text:"ตรวจเบาะแสก่อนเก็บฟิวส์"};
    const item=p.items.find(i=>i.type==="fuse");
    return item?{kind:"panel",chapter:h.chapter,items:[item],text:"ติดตั้งฟิวส์ "+(game.installed+1)+"/2"}:{kind:"locked",text:"ต้องใช้ฟิวส์ · "+game.installed+"/2"};
  }
  // Main case takes precedence over a locked route marker at the same station.
  const tasks=caseChapter(h,h.chapter);
  const index=tasks.findIndex((q,i)=>near(q)&&(!h.done.includes(i)||inCallStage(h)));
  if(index>=0){
    const task=tasks[index];
    if(task.kind==="fuse"&&full(p))return {kind:"locked",text:"ของเต็ม · ทิ้งของก่อนเก็บฟิวส์"};
    return {kind:task.kind,chapter:h.chapter,text:task.title,index,verb:task.kind==="fuse"?"หยิบ":"ตรวจ"};
  }
  if(p.job){
    const routeTask=escapeTasks(h).find(t=>near(t));
    if(routeTask){
      if(routeTask.kind==="leaveSite"){
        const ready=h.routeReadyAt?.[routeTask.route],plan=escapePlans[routeTask.route];
        if(ready!=null&&ready>h.liftClock)return {kind:"locked",text:"รอ"+plan.name+" · "+Math.ceil(ready-h.liftClock)+" วิ"};
        return {...routeTask,text:ready==null?(routeTask.route===3?"จุดพลุ":"เปิดทางหนี")+" · "+plan.wait+" วิ":routeTask.title,verb:ready==null?(routeTask.route===3?"จุดพลุ":"เปิด"):"หนี"};
      }
      return {...routeTask,text:routeTask.title,verb:"ตรวจ"};
    }
    if(!hospitalCaseComplete(h)&&escapePlans.some(plan=>[...plan.prep,plan.exit].some(near)))
      return {kind:"locked",text:"ทางหนีล็อก · ทำภารกิจหลัก "+h.log.length+"/"+caseTotal(h)};
  }
  return hospitalUtility(game,p);
}
export function hospitalInteract(game,p,a,request){
  if(a.port)return startTravel(game,p,request);
  if(request!==true)return false;
  const h=game.hospital;
  if(a.point)return utility(game,p,a.point);
  if(a.kind==="unlock"||a.kind==="leaveSite"){
    if(!hospitalCaseComplete(h)||game.result)return false;
    const target=escapeTasks(h).find(t=>t.route===a.route&&t.kind===a.kind&&t.phase===a.phase);
    // Re-check even if a stale action was queued by another player.
    if(!target||!p.job||p.eliminated||p.downed||p.transit||p.hidden||p.hospitalHide||p.camera!=null||distance(p,target)>=1.65||!sight(p,target,game))return false;
    if(a.kind==="unlock"){
      const progress=(h.routeProgress??={});
      progress[a.route]=(progress[a.route]||0)+1;
      if(progress[a.route]===escapePlans[a.route].prep.length){
        (h.routes??=[]).push(a.route);
        if(a.route===0)h.closed.front=false;
      }
      animate(p,"clue");
      return true;
    }
    const readiness=h.routeReadyAt??={};
    if(readiness[a.route]==null){readiness[a.route]=h.liftClock+escapePlans[a.route].wait;return true;}
    if(h.liftClock<readiness[a.route])return false;
    h.escape=escapePlans[a.route].name;game.result="won";return true;
  }
  // No stale chapter index, invented item, or hidden/transiting actor
  // can advance the main case via a queued host action.
  if(!["task","panel","fuse"].includes(a.kind)||!p.job||p.eliminated||p.downed||p.transit||p.hidden||p.hospitalHide||p.camera!=null||game.result)return false;
  const resolved=hospitalAction(game,p);
  if(!resolved||resolved.kind!==a.kind||resolved.chapter!==a.chapter||resolved.index!==a.index)return false;
  if(a.kind==="panel"){
    if(!a.items?.length||a.items[0]!==resolved.items[0])return false;
    p.items=p.items.filter(i=>i!==a.items[0]);game.installed++;
    animate(p,"panel");
    if(game.installed===2){h.log.push([2,0]);h.chapter=3;h.done=[];}
    return true;
  }
  if(inCallStage(h)&&a.index!==h.order[h.done.length]){
    h.done=[];game.mistakes++;
    return true;
  }
  if(a.kind==="fuse"){
    if(!addItem(game,"fuse",p))return false;
    game.fuses[a.index].taken=true;
  }
  animate(p,a.kind==="task"?"clue":a.kind);
  h.done.push(a.index);
  if(!inCallStage(h)||!h.log.some(([c,i])=>c===h.chapter&&i===a.index))h.log.push([h.chapter,a.index]);
  if(h.done.length===caseChapter(h,h.chapter).length){
    h.chapter++;h.done=[];
    if(h.chapter===chapters.length){
      // Legacy/stale pre-gate route state is not a completed preparation.
      // Both the choice and countdown start fresh at the case transition.
      h.routeProgress={};h.routeReadyAt={};h.routes=[];
    }
  }
  return true;
}

// Only the host resolves the room code. Approaches and spawn points are
// pre-authored walkable locations, never a coordinate sent by a client.
export function hospitalWarp(game,g,request){
  if(!game.hospital||g.type!=="blackout"||!g.active||g.delay||g.stun||g.frozen||g.power||g.attack||
    g.listenTime||g.wardrobeSearch||g.transit||g.warpWait>0||typeof request!=="string")return false;
  const room=levels.flatMap(f=>hospitalPlans[f].rooms).find(r=>request==="warp:"+r.code);
  if(!room)return false;
  const actors=[game.ghost,game.partner,...Object.values(game.players)];
  const point=[room.warp,room.spawn,room.station].find(q=>hospitalClear(q.x,q.z,q.floor,game)&&
    !actors.some(p=>p&&p!==g&&!p.eliminated&&[p,p.transit?.end].some(a=>a?.floor===q.floor&&Math.hypot(q.x-a.x,q.z-a.z)<3)));
  if(!point)return false;
  Object.assign(g,point,{warpWait:45,delay:1.5,trail:null,roam:null,heard:null,noises:[],motion:0});
  return true;
}
