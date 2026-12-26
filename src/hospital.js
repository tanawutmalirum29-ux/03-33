import { B,F1,F2,ROOF,hospitalPlans,levels,levelName,levelCode,lift } from "./hospital-plan.js";
import { distance,sight } from "./floor.js";
import { addItem,full } from "./inventory.js";
import { animate } from "./actor-motion.js";

export const hospitalScenario={
  map:"โรงพยาบาลร้าง",episode:"เวรสุดท้ายของสายฝน",mode:"เนื้อเรื่อง",seconds:1233,
  intro:"สิบเจ็ดปีหลังโรงพยาบาลปิด วิทยุกู้ภัยรับเสียงพยาบาลสายฝนอีกครั้ง “รถคันที่สามยังไม่ได้ออกจากตึก ช่วยดูรายชื่อให้ที”",
};
const station=(floor,id)=>{
  const r=hospitalPlans[floor].rooms[id];
  return {...r.station,name:r.name,id};
};
const panel=station(B,0);
const landing={x:0,z:17,floor:ROOF,name:"ลาน ฮ."};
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
    [ROOF,3,"สตาร์ตเครื่องสำรอง","ไฟลานจอดเฮลิคอปเตอร์กะพริบ เสียงใบพัดดังใกล้ขึ้น"],
    [ROOF,1,"ปรับเสารับสัญญาณ","ความถี่ 33.3 เปิดแล้ว ปลายสายรอรายชื่อผู้สูญหาย"],
  ],[
    [ROOF,0,"ส่งรายชื่อทั้งสี่","ศูนย์กู้ภัยตอบรับครบสี่ชื่อ “รับทราบ ปิดเวรได้” ไฟลิฟต์ดับลงทีละชั้น"],
  ],[
    [ROOF,-1,"จุดพลุขอความช่วยเหลือ","เฮลิคอปเตอร์ลดระดับลงเหนือดาดฟ้า","escape"],
  ],
].map(group=>group.map(([floor,id,title,line,kind="task"])=>({
  ...(id<0?landing:station(floor,id)),title,line,kind,
})));
export const taskTotal=chapters.flat().length;
const callStage=5;
export const callOrder=h=>h.order.map(i=>201+i).join(" → ");
export function initHospital(game,random=Math.random){
  const order=[0,1,2];
  for(let i=2;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  game.map="hospital";
  game.hospital={chapter:0,done:[],log:[],order};
  game.stage="hospital";
  game.seconds=hospitalScenario.seconds;
  game.fuses=[{taken:false},{taken:false}];
  game.decoys=[];
  for(const [i,p] of Object.values(game.players).entries()){
    Object.assign(p,{x:[0,-1.2,1.2,-2.4][i%4]+Math.floor(i/4)*.6,z:17.9+Math.floor(i/4),floor:F1,yaw:Math.PI});
  }
  for(const [i,g] of [game.ghost,game.partner].entries()){
    if(g)Object.assign(g,{x:i?18:-18,z:0,floor:i?F2:B});
  }
  for(const floor of levels)for(const x of [-10.9,11]){
    const item={type:x<0?"light":"ward",id:game.nextItemId++};
    if(item.type==="light")item.battery=180;
    game.drops.push({x,z:-2.5,floor,item});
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
  return (chapters[h.chapter]||[]).filter((_,i)=>!h.done.includes(i));
}
export function hospitalMission(game,p){
  const h=game.hospital,tasks=currentTasks(game,p);
  const next=tasks.find(t=>t.floor===p?.floor)??tasks[0];
  if(!next)return {title:"ส่งรายชื่อแล้ว",hint:""};
  const hint=inCallStage(h)?levelCode(F2)+" · "+callOrder(h):levelCode(next.floor)+" · "+next.name;
  return {title:next.title+(next.kind==="panel"?" "+game.installed+"/2":""),hint,target:next};
}
export function hospitalTravel(game,p){
  if(!p||p.transit||p.eliminated||p.downed)return null;
  const port=hospitalPlans[p.floor]?.ports.find(q=>distance(p,q)<1.46&&sight(p,q,game));
  if(!port)return null;
  if(port.kind==="vent"&&!p.job)return null;
  if(port.kind==="lift"&&game.installed<2)return {kind:"locked",text:"ลิฟต์ดับ · ติดตั้งฟิวส์ที่ B1 ("+game.installed+"/2)"};
  const verb=port.kind==="lift"?"ลิฟต์":port.kind==="stairs"?"บันได":"มุดท่อ";
  return {kind:port.kind,verb,port,text:port.kind==="lift"?"เรียกลิฟต์ · เลือกชั้น":verb+" → "+port.name};
}
// Recompute the origin from the host's actor. No packet may supply coordinates.
export function startTravel(game,p,request){
  const a=hospitalTravel(game,p);
  if(!a?.port)return false;
  let end=a.port.end,duration=a.kind==="vent"?2.65:1.35;
  if(a.kind==="lift"){
    const floor=levels.find(n=>request==="lift:"+n);
    if(!floor||floor===p.floor)return false;
    end={...lift,z:-14.85,floor};
    duration=1.6+.55*Math.abs(floor-p.floor);
  }else if(request!==true)return false;
  const yaw=a.kind==="lift"?Math.PI:(a.kind==="vent"?-1:1)*a.port.dir*Math.PI/2;
  p.transit={kind:a.kind,yaw,duration,remaining:duration,end,name:a.port.name??levelName(end.floor)};
  p.motion=0;p.running=false;p.light=false;
  delete p.repair;
  return true;
}
export function tickTravel(p,input,dt){
  if(!p.transit)return false;
  if(input)input.use=input.skill=input.perk=input.attack=input.ward=input.drop=input.channel=input.decoy=false;
  if((p.transit.remaining-=dt)<=1e-8){
    Object.assign(p,p.transit.end,{yaw:p.transit.yaw+(p.job?0:Math.PI),pitch:0});
    delete p.transit;
  }
  return true;
}
export function hospitalAction(game,p){
  const travel=hospitalTravel(game,p);
  if(travel)return travel;
  const h=game.hospital;
  const near=q=>distance(p,q)<1.65&&sight(p,q,game);
  if(near(panel)&&game.installed<2){
    const item=p.items.find(i=>i.type==="fuse");
    return item?{kind:"panel",items:[item],text:"ติดตั้งฟิวส์ "+(game.installed+1)+"/2"}:{kind:"locked",text:"ต้องใช้ฟิวส์ · "+game.installed+"/2"};
  }
  const tasks=chapters[h.chapter];
  const index=tasks?.findIndex((q,i)=>near(q)&&(!h.done.includes(i)||inCallStage(h)));
  if(index==null||index<0)return null;
  const task=tasks[index];
  if(task.kind==="fuse"&&full(p))return {kind:"locked",text:"ของเต็ม · ทิ้งของก่อนเก็บฟิวส์"};
  return {kind:task.kind,text:task.title,index,verb:task.kind==="escape"?"จุดพลุ":task.kind==="fuse"?"หยิบ":"ตรวจ"};
}
export function hospitalInteract(game,p,a,request){
  if(a.port)return startTravel(game,p,request);
  if(request!==true)return false;
  const h=game.hospital;
  if(a.kind==="panel"){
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
  if(h.done.length===chapters[h.chapter].length){h.chapter++;h.done=[];}
  if(a.kind==="escape")game.result="won";
  return true;
}
