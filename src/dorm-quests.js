import { levelName, sites, zoneNames, drawers } from "./dorm-plan.js";

// Each discovery belongs to the team's case file. A disconnect cannot strand
// half a recording or the only key on someone else's belt.
export const introduction = "สิบปีก่อน เจ้าของหอแจ้งว่าทุกคนรอดจากไฟไหม้ พยาบาลเวรดึกจำได้ว่ายังขาดเมย์กับแม่ ก่อนหอถูกรื้อพรุ่งนี้ เธอขอให้คุณหาหลักฐานแล้วส่งออกจากล็อบบี้";
export const pages = [
  [201,"แม่เป็นแม่บ้านกะดึก เลิกงานเมื่อไหร่ก็กลับมานอนกับหนูที่ 312"],
  [205,"แม่ยืมเครื่องอัดเสียงจากพี่ห้อง 205 บอกว่าจะเก็บเสียงคนสั่งล็อกทางหนีไฟ"],
  [302,"นาฬิกาหยุดตอนควันลอดใต้ประตู หนูได้ยินกริ่งแรกดังขึ้น"],
  [305,"แม่วาดดาวไว้ที่ประตูหนีไฟชั้นสอง เรานัดกันว่าถ้าพลัดกันให้ไปรอตรงนั้น"],
  ["เก็บหลักฐาน","ข้างหลังรูปมีลายมือพี่พยาบาล ‘ฉันเห็นแม่กลับมาจับมือเมย์แล้ว แต่โซ่นั่นเปิดจากข้างในไม่ได้’"]
];
export const routes=["front","fire","rear"];
export const bellRooms=[308,310,311];
export function shuffle(list,rand=Math.random){
  const copy=list.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
const task=(site,title,type,why,record,requires=[],extra={})=>({site,title,type,why,record,requires,...extra});
export const tasks={
  tools:task("ห้องช่าง","หาฟิวส์สำรอง","match","ไฟดับทั้งหอ คู่มือช่างบอกว่าฟิวส์อยู่ในลิ้นชักที่มีตราประจำวงจร","ได้ฟิวส์ 2 ตัว เปิดไฟส่วนกลางเพื่ออ่านทะเบียนและเปิดกล้อง",[],{supply:true}),
  spare:task("ซักรีด","ค้นกล่องอะไหล่","match","ช่างเก็บฟิวส์ไว้อีกสองตัวข้างเครื่องซักผ้า","ได้ฟิวส์ 2 ตัวสำหรับปีกหอพัก",[],{supply:true}),
  extra:task("รปภ.","เปิดตู้สำรอง","match","เปิดไฟเพิ่มเพื่อช่วยทีมสำรวจทางหนีสำรอง","ได้ฟิวส์สำรองอีก 2 ตัว",[],{supply:true}),
  breaker:task("ไฟฟ้า","ต่อวงจร","circuit","เลือกโซนแล้วต่อขั้วให้ครบ ใช้ฟิวส์หนึ่งตัวต่อโซน","คืนไฟแล้ว"),
  roll:task("สำนักงาน","เทียบรายชื่อ","register","เทียบใบเช่ากับรายงานอพยพ หาคนที่หายไปจากบัญชี","ทะเบียน 312 มีชื่อเมย์กับแม่ ทั้งสองชื่อหายจากรายงานอพยพ ในแฟ้มมีซองรูปจากชมรมห้อง 207",[],{zone:0}),
  footage:task("CCTV","กู้ภาพคืนไฟไหม้","frames","ตรวจลำดับภาพจากกล้องทางเดินว่าคืนนั้นแม่ไปไหน","แม่กลับขึ้นไปปลุกคนบนชั้นสาม กริ่งฉุกเฉินสามจุดบันทึกลำดับที่เธอเดินผ่าน",[],{zone:0}),
  photo:task(207,"ต่อรูปถ่าย","pairs","รูปของชมรมถ่ายภาพอาจบอกได้ว่าแม่ลูกนัดกันที่ไหน","รูปถ่ายมีดาวที่ประตูหนีไฟชั้นสอง แม่เขียนไว้ว่า ‘เมย์ รอแม่ตรงนี้’ ส่วนกุญแจห้องแม่อยู่ในตู้ 212",["roll"]),
  safe:task(212,"เปิดตู้กุญแจ","keypad","รหัสตู้คือเลขท้ายห้องตามลำดับกริ่งที่แม่กด","ตู้ผู้ดูแลมีลูกกุญแจติดป้าย ‘312’ กับใบสั่งปิดประตูหนีไฟของเจ้าของหอ",["bell3"],{zone:2}),
  unlock:task("312-lock","ไขประตู 312","pins","กุญแจจากตู้ 212 ไขได้ครึ่งเดียว จัดสลักที่ขึ้นสนิมให้เข้าที่","กริ่งทั้งชั้นดังพร้อมกัน ไฟทางเดินดับลง เทปของแม่ยังอยู่บนโต๊ะเมย์",["safe"]),
  tape:task(312,"ซ่อมเทปของเมย์","splice","ต่อเทปตามเวลาเพื่อฟังคำสั่งที่แม่อัดไว้","เจ้าของหอสั่งล่ามโซ่กันเด็กหนีเที่ยว แม่กลับมาหาเมย์ตามนัด แต่ทั้งคู่ติดอยู่หลังประตูดาว",["unlock"]),
  report:task("ล็อบบี้","ส่งเทปให้พยาบาล","tune","ส่งเทปพร้อมทะเบียนและภาพกล้องจากเครื่องวิทยุที่ล็อบบี้ ก่อนที่หอจะถูกรื้อ","พยาบาลรับหลักฐานครบแล้ว ‘คราวนี้รายงานจะมีชื่อทั้งสองคน รีบออกมาก่อนประตูปิด!’",["tape"]),
  fireKey:task("แม่บ้าน","หยิบกุญแจบันได C","pins","กุญแจชุดนี้เปิดบันไดเหล็กด้านนอกและทางหนีบนดาดฟ้า","ปลดกลอนบันได C ด้านตะวันออกแล้ว",[],{optional:true}),
  rearKey:task("ครัว","หากุญแจรั้วหลัง","match","แม่ครัวเก็บลูกกุญแจรั้วหลังไว้ในพวงที่ป้ายหลุด","ได้กุญแจประตูบริการด้านหลังหอ",[],{optional:true}),
  front:task("ประตูหน้า","ปลดกลอนรั้วหน้า","timing","ออกจากล็อบบี้ไปทางใต้ ใช้ไฟส่วนกลางจ่ายกระแสเข้ากลอนทั้งสาม","ออกทางประตูหน้า",["report"],{zone:0}),
  fire:task("หนีไฟ","เปิดทางหนีไฟ","balance","ใช้กุญแจบันได C แล้วปรับแรงดันกลอนฉุกเฉินบนดาดฟ้า","ออกทางหนีไฟดาดฟ้า",["report","fireKey"]),
  rear:task("รั้วหลัง","ไขรั้วบริการ","pins","ใช้กุญแจจากครัวผ่านประตูบริการทางเหนือ","ออกทางรั้วหลัง",["report","rearKey"])
};
for(const [i,n] of bellRooms.entries())tasks["bell"+(i+1)]=task(n,"คืนสัญญาณกริ่ง "+(i+1)+"/3","echo",
  "กดตามไฟที่กะพริบเพื่อกู้เลขท้ายห้อง ตู้กุญแจ 212 ใช้เลขทั้งสามเรียงตามเวลากดกริ่ง","กริ่งจุดที่ "+(i+1)+" ส่งสัญญาณกลับมา",
  i?["bell"+i]:["roll","footage","photo"],{zone:4});
export const names = Object.keys(tasks);
export const done=(g,id)=>g.dorm.done.includes(id);
export const target=(g,id)=>sites[id.startsWith("bell")?g.order[Number(id.at(-1))-1]:tasks[id].site];
export const siteName=(g,id)=>{
  const at=target(g,id);
  return levelName(at.floor)+" · "+(typeof at.id==="number"?"ห้อง "+at.id:at.id==="312-lock"?"หน้าห้อง 312":at.id);
};
export const pinCode=g=>g.order.map(n=>n%10).join("");
export function newDorm(game,rand=Math.random){
  game.seconds=18*60+33;
  game.dorm={done:[],power:0,spares:0,opened:[],supplies:shuffle(Array.from({length:drawers.length},(_,i)=>i),rand).slice(0,18),
    incident:null,nextScare:22,serial:0,curtains:[],cartMoved:false,cartZ:0};
  game.order=shuffle(bellRooms,rand);
  game.fuses=[];
  game.roomDoors={};game.roomLights=0;game.decoys=[];game.drops=[];
  for(const [i,p] of Object.values(game.players).entries())Object.assign(p,{v2:true,x:(i-1.5)*.7,z:14,floor:1});
  Object.assign(game.ghost,{v2:true,x:8,z:-9.8,floor:2});
}
export const available=(g,id)=>{
  const t=tasks[id];
  return !!t&&!done(g,id)&&t.requires.every(k=>done(g,k))&&
    (t.zone==null||!!(g.dorm.power&(1<<t.zone)))&&(id!=="breaker"||g.dorm.spares>0&&g.dorm.power!==63);
};
export const neededZone=g=>[0,4,2].find(i=>!(g.dorm.power&(1<<i)));
export function objectives(g){
  if(done(g,"report"))return routes.map(k=>available(g,k)?k:tasks[k].requires.find(r=>!done(g,r))).filter(Boolean);
  const zone=neededZone(g);
  const power=zone==null?[]:g.dorm.spares?["breaker"]:["tools","spare","extra"].filter(k=>available(g,k));
  const story=names.filter(k=>!tasks[k].optional&&!tasks[k].supply&&k!=="breaker"&&available(g,k));
  return zone===0?[...power,...story]:[...story,...power];
}
export function chapter(g){
  if(done(g,"report"))return "5/5 หนีออกจากหอ";
  if(done(g,"bell3"))return "4/5 เทปของแม่";
  if(done(g,"roll")&&done(g,"footage")&&done(g,"photo"))return "3/5 ตามรอยกริ่ง";
  if(g.dorm.power&1)return "2/5 สองชื่อที่หายไป";
  return "1/5 คืนไฟให้หอ";
}
export function dormMission(g,p){
  const list=objectives(g);
  const id=p?.work?.id||list.find(k=>!Object.values(g.players).some(ally=>ally.work?.id===k))||list[0]||g.dorm.exit||"front";
  const t=tasks[id],zone=neededZone(g);
  const hint=siteName(g,id);
  let title=t.title;
  if(id==="breaker"&&zone!=null)title="เปิดไฟ "+zoneNames[zone];
  if(id.startsWith("bell"))title+=" · ห้อง "+target(g,id).id;
  if(done(g,"report")&&!p?.work)title="เลือกทางหนีในแผนที่";
  return {id,title,hint,target:target(g,id),why:t.why};
}
export function record(g,id){
  if(id.startsWith("zone"))return "ไฟกลับมาแล้ว · "+zoneNames[Number(id.at(-1))];
  if(id==="footage")return tasks[id].record+" · "+g.order.join(" → ");
  if(id==="bell3")return "ตัวเลขท้ายห้อง "+g.order.join(" → ")+" คือรหัสตู้ผู้ดูแล "+pinCode(g);
  if(id.startsWith("bell"))return tasks[id].record+" · ห้อง "+target(g,id).id;
  return tasks[id].record;
}
export function complete(g,id,zone){
  if(!available(g,id))return false;
  const d=g.dorm;
  if(id==="breaker"){
    if(!Number.isInteger(zone)||zone<0||zone>5||d.power&(1<<zone))return false;
    d.power|=1<<zone;d.spares--;g.installed++;
    d.done.push("zone"+zone);
  }else{
    d.done.push(id);
    if(tasks[id].supply)d.spares+=2;
    if(id.startsWith("bell"))g.rung++;
    if(routes.includes(id)){d.exit=id;g.result="won";}
  }
  g.stage=done(g,"report")?"exit":done(g,"tape")?"radio":done(g,"unlock")?"case":done(g,"bell3")?"key":
    done(g,"footage")&&done(g,"roll")&&done(g,"photo")?"bells":d.power&1?"evidence":"search";
  return true;
}
