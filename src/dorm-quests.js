import { finishRound } from "./round-outcome.js";
import { levelName, sites, zoneNames, drawers } from "./dorm-plan.js";
import { distance, sight } from "./floor.js";
import { publishQuestCompletion } from "./quest-completion.js";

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
export const ROUND_SECONDS=18*60+33;
export const EARLIEST_ESCAPE=Math.ceil(ROUND_SECONDS/2); // 09:17 of actual host simulation time
export const humanCount=g=>g.dorm?.humanCount??1;
export const escapeReady=g=>(g.team?.time??g.dorm?.elapsed??0)>=EARLIEST_ESCAPE;
const bells=["bell1","bell2","bell3"];
const allBells=g=>bells.every(id=>done(g,id));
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
  safe:task(212,"เปิดตู้กุญแจ","keypad","รหัสตู้คือเลขท้ายห้องตามลำดับกริ่งที่แม่กด","ตู้ผู้ดูแลมีลูกกุญแจติดป้าย ‘312’ กับใบสั่งปิดประตูหนีไฟของเจ้าของหอ",["bell1","bell2","bell3"],{zone:2}),
  unlock:task("312-lock","ไขประตู 312","pins","กุญแจจากตู้ 212 ไขได้ครึ่งเดียว จัดสลักที่ขึ้นสนิมให้เข้าที่","กริ่งทั้งชั้นดังพร้อมกัน ไฟทางเดินดับลง เทปของแม่ยังอยู่บนโต๊ะเมย์",["safe"]),
  tape:task(312,"ซ่อมเทปของเมย์","splice","ต่อเทปตามเวลาเพื่อฟังคำสั่งที่แม่อัดไว้","เจ้าของหอสั่งล่ามโซ่กันเด็กหนีเที่ยว แม่กลับมาหาเมย์ตามนัด แต่ทั้งคู่ติดอยู่หลังประตูดาว",["unlock"]),
  roofRelay:task("ห้องเครื่อง","ตรวจชุดระบายควันบนดาดฟ้า","pins","หลังพบรูปทางหนีไฟ ตรวจกลไกที่พาแม่กลับมาหาเมย์บนชั้นบน","พบร่องรอยว่าชุดระบายควันถูกล็อกค้างในคืนไฟไหม้ ส่งใบตรวจนี้พร้อมเทป",["photo"]),
  report:task("ล็อบบี้","ส่งเทปให้พยาบาล","tune","ส่งเทปพร้อมทะเบียนและภาพกล้องจากเครื่องวิทยุที่ล็อบบี้ ก่อนที่หอจะถูกรื้อ","พยาบาลรับหลักฐานครบแล้ว ‘คราวนี้รายงานจะมีชื่อทั้งสองคน รีบออกมาก่อนประตูปิด!’",["tape","roofRelay"]),
  fireKey:task("แม่บ้าน","หยิบกุญแจบันได C","pins","กุญแจชุดนี้เปิดบันไดเหล็กด้านนอกและทางหนีบนดาดฟ้า","ปลดกลอนบันได C ด้านตะวันออกแล้ว",[],{optional:true}),
  rearKey:task("ครัว","หากุญแจรั้วหลัง","match","แม่ครัวเก็บลูกกุญแจรั้วหลังไว้ในพวงที่ป้ายหลุด","ได้กุญแจประตูบริการด้านหลังหอ",[],{optional:true}),
  frontKey:task("แผงฉุกเฉินนอกหอ","ปลดรีเลย์ลานหน้า","pins","ตรวจกล่องรีเลย์นอกอาคาร เปิดวงจรประตูหน้าโดยไม่ให้ไฟลัดวงจร","กลไกประตูหน้าพร้อมรับไฟฉุกเฉิน",[],{optional:true}),
  front:task("ประตูหน้า","ปลดกลอนรั้วหน้า","timing","จากล็อบบี้ใกล้ที่สุดเมื่อเตรียมรีเลย์ลานหน้าแล้ว ใช้ไฟส่วนกลางจ่ายกระแสเข้ากลอนทั้งสาม · ลานหน้าเปิดโล่ง ระวังผีเฝ้ารั้ว","ออกทางประตูหน้า",["report","frontKey"],{zone:0}),
  fire:task("หนีไฟ","เปิดทางหนีไฟ","balance","ใช้กุญแจบันได C แล้วปรับแรงดันกลอนฉุกเฉินบนดาดฟ้า · เดินไกลจากชั้นหนึ่ง แต่ใกล้กว่าทางพื้นดินเมื่ออยู่ชั้นสามหรือดาดฟ้า","ออกทางหนีไฟดาดฟ้า",["report","fireKey"]),
  rear:task("รั้วหลัง","ไขรั้วบริการ","pins","ใช้กุญแจจากครัวผ่านประตูบริการทางเหนือ · ต้องเดินผ่านทางเดินยาว มีมุมกำบังให้เปลี่ยนเส้นทางหากผีเฝ้าลานหน้า","ออกทางรั้วหลัง",["report","rearKey"])
};
for(const [i,n] of bellRooms.entries())tasks["bell"+(i+1)]=task(n,"คืนสัญญาณกริ่ง "+(i+1)+"/3","echo",
  "กดตามไฟที่กะพริบเพื่อกู้เลขท้ายห้อง ตู้กุญแจ 212 ใช้เลขทั้งสามเรียงตามเวลากดกริ่ง","กริ่งจุดที่ "+(i+1)+" ส่งสัญญาณกลับมา",
  ["roll","footage","photo"],{zone:4});
// Six independently actionable evidence / equipment checks per additional
// human-controlled survivor. Bots help but never inflate the assignment size.
// Each station is physical and distinct; these are completed jobs, not taps.
const audits=[
  [2,201,"ตรวจกลอนห้องพยาน","pins","roll","มือจับที่เสียรูปยืนยันแรงกระแทกจากภายใน"],
  [2,202,"ประกอบชิ้นส่วนกระจก","pairs","roll","เศษกระจกจากทางหนีตรงกับภาพในรายงาน"],
  [2,208,"วัดแรงดันท่อน้ำรั่ว","balance","photo","ท่อดับเพลิงขาดแรงดันตามเวลาที่เกิดเหตุ"],
  [2,301,"เทียบเศษฟิวส์ไหม้","match","footage","พบฟิวส์ผิดชนิดจากตู้ควบคุม"],
  [2,302,"กู้หน้าปัดนาฬิกาห้อง","timing","footage","นาฬิกาหยุดตรงกับเวลา 03:33"],
  [2,"โรงอาหาร","ตรวจชุดสัญญาณส่วนรวม","pins",null,"สัญญาณเตือนในโรงอาหารถูกตัดก่อนอพยพ"],
  [3,203,"จับคู่ชิ้นส่วนกุญแจที่ทิ้งไว้","pairs","roll","ชิ้นกุญแจตรงกับกลอนทางหนี"],
  [3,205,"ปรับเครื่องรับเสียงพยาน","tune","roll","ยืนยันต้นทางเครื่องบันทึกของแม่"],
  [3,210,"ตรวจชิ้นส่วนแฟ้มดับเพลิง","match","photo","เลขรหัสเอกสารไม่ตรงกับรายงานอพยพ"],
  [3,303,"ทดสอบสายเรียกเข้า","tune","footage","ได้เวลาสุดท้ายที่มีคนโทรจากชั้นสาม"],
  [3,304,"ตรวจสลักผนังแตก","pins","footage","รอยผ่านผนังช่วยยืนยันเส้นทางของผู้รอดชีวิต"],
  [3,"ปั๊มน้ำ","ทดสอบวาล์วปั๊มบนดาดฟ้า","balance","photo","ปั๊มไม่ได้จ่ายน้ำในช่วงสัญญาณเตือน"],
  [4,204,"เรียงขั้วเครื่องเตือนควัน","match",null,"พบขั้วเครื่องเตือนควันที่ถูกถอด"],
  [4,206,"ตรวจชุดล็อกห้องว่าง","pins","roll","กลอนไม่มีชุดปลดฉุกเฉินจากด้านใน"],
  [4,209,"จับคู่ป้ายเตียงกับรูปถ่าย","pairs","photo","ยืนยันรายชื่อจากทะเบียนห้องพัก"],
  [4,305,"ยืนยันหน้าปัดประตูดาว","timing","photo","บันทึกหลักฐานจุดนัดพบของแม่ลูก"],
  [4,306,"จัดชุดสลักประตูชั้นสาม","pins","footage","พบกลอนฝืดและร่องรอยการใช้งานผิดปกติ"],
  [4,"อ่านหนังสือ","ประกอบภาพแผนผังเก่า","pairs","roll","พบแผนผังทางหนีที่ไม่ตรงกับอาคารจริง"],
  [5,211,"จับคู่ป้ายวงจรเก่า","match",null,"บันทึกวงจรที่ถูกตัดก่อนเกิดเหตุ"],
  [5,307,"ตรวจขั้วหัวตรวจควัน","pins","footage","หัวตรวจควันถูกติดตั้งผิดแนว"],
  [5,309,"ตรวจหน้าปัดต้นเพลิง","timing","footage","บันทึกเวลาที่ไฟเริ่มจากวงจรต้นเพลิง"],
  [5,"นั่งเล่น","กู้สัญญาณเครื่องรับส่วนรวม","tune","roll","ได้ข้อมูลเสียงแจ้งเตือนที่ขาดช่วง"],
  [5,"น้ำรวม","ทดสอบวาล์วดับเพลิง","balance","photo","วาล์วห้องน้ำรวมปิดค้าง"],
  [5,"พื้นที่ไฟไหม้","ประกอบชิ้นส่วนหลักฐานไหม้","pairs","footage","ยืนยันว่าร่องรอยสอดคล้องกับเทปของแม่"],
];
for(const [i,[scale,site,title,type,req,clue]] of audits.entries()){
  tasks["audit"+(i+1)]=task(site,title,type,
    "ตรวจสภาพอุปกรณ์ ณ จุดจริง จัดชิ้นส่วนให้ถูกต้องแล้วบันทึกผลไว้ในสำนวนร่วม",clue,
    req?[req]:[],{scale});
}
export const names = Object.keys(tasks);
export const activeTask=(g,id)=>!!tasks[id]&&(tasks[id].scale??1)<=humanCount(g);
export const activeAudits=g=>names.filter(id=>tasks[id].scale&&activeTask(g,id));
export const plannedWork=g=>18+6*(humanCount(g)-1);
export const pendingEvidence=g=>activeAudits(g).filter(id=>!done(g,id));
const caseWork=["roll","footage","photo",...bells,"safe","unlock","tape","roofRelay","report"];
// Count only the work needed for a route: optional extra fuse supplies,
// redundant zones and alternative exit keys never inflate completion.
export function completedWork(g){
  const count=ids=>ids.filter(id=>done(g,id)).length;
  return count(caseWork)+Math.min(2,count(["tools","spare","extra"]))+
    count(["zone0","zone4","zone2"])+count(activeAudits(g))+
    Number(routes.some(id=>done(g,id+"Key")))+Number(routes.some(id=>done(g,id)));
}
export const done=(g,id)=>g.dorm.done.includes(id);
export const target=(g,id)=>sites[/^bell[1-3]$/.test(id)?g.order[Number(id.at(-1))-1]:tasks[id]?.site];
export const siteName=(g,id)=>{
  const at=target(g,id);
  return levelName(at.floor)+" · "+(typeof at.id==="number"?"ห้อง "+at.id:at.id==="312-lock"?"หน้าห้อง 312":at.id);
};
export const pinCode=g=>g.order.map(n=>n%10).join("");
export function newDorm(game,rand=Math.random){
  game.seconds=ROUND_SECONDS;
  const count=Math.max(1,Math.min(5,Object.values(game.players).filter(p=>!p.bot).length));
  // Defence caches rise slowly with the real survivor count. More players
  // do not get proportionally more wards to chain-stun one hunter.
  const supplies=shuffle(Array.from({length:drawers.length},(_,i)=>i),rand).slice(0,12+count*2);
  game.dorm={done:[],humanCount:count,requiredTasks:18+6*(count-1),elapsed:0,escapedSlots:[],power:0,spares:0,opened:[],
    supplies,wardCaches:supplies.slice(0,Math.min(4,2+Math.floor(count/2))),
    incident:null,nextScare:22,serial:0,curtains:[],cartMoved:false,cartZ:0};
  game.order=shuffle(bellRooms,rand);
  game.fuses=[];
  game.roomDoors={};game.roomLights=0;game.decoys=[];game.drops=[];
  for(const [i,p] of Object.values(game.players).entries())Object.assign(p,{v2:true,x:(i-1.5)*.7,z:14,floor:1});
  Object.assign(game.ghost,{v2:true,x:8,z:-9.8,floor:2});
}
export const available=(g,id)=>{
  const t=tasks[id];
  if(!t||!g.dorm||!activeTask(g,id)||g.result||!t.requires.every(k=>done(g,k)))return false;
  if(t.zone!=null&&!(g.dorm.power&(1<<t.zone)))return false;
  if(id==="report"&&pendingEvidence(g).length)return false;
  if(routes.includes(id)&&done(g,id))return escapeReady(g);
  return !done(g,id)&&(id!=="breaker"||g.dorm.spares>0&&g.dorm.power!==63);
};
export const neededZone=g=>[0,4,2].find(i=>!(g.dorm.power&(1<<i)));
export function objectives(g){
  if(done(g,"report")){
    const next=routes.map(k=>available(g,k)?k:tasks[k].requires.find(r=>!done(g,r)&&available(g,r))).filter(Boolean);
    return [...new Set(next)];
  }
  const zone=neededZone(g);
  const power=zone==null?[]:g.dorm.spares?["breaker"]:["tools","spare","extra"].filter(k=>available(g,k));
  const story=names.filter(k=>!tasks[k].optional&&!tasks[k].supply&&k!=="breaker"&&available(g,k));
  return zone===0?[...power,...story]:[...story,...power];
}
export function chapter(g){
  if(done(g,"report"))return "5/5 หนีออกจากหอ";
  if(allBells(g))return "4/5 เทปของแม่";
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
  if(done(g,"report")&&!p?.work)title=escapeReady(g)?"เลือกทางหนีในแผนที่":"เตรียมทางหนี · ประตูเปิดหลัง 09:17";
  if(id==="report"&&!p?.work&&pendingEvidence(g).length)title="รวบรวมหลักฐานจากทีม";
  return {id,title,hint,target:target(g,id),why:t.why};
}
export function record(g,id){
  if(id.startsWith("zone"))return "ไฟกลับมาแล้ว · "+zoneNames[Number(id.at(-1))];
  if(routes.includes(id))return (Object.values(g.players).some(p=>p.escaped&&p.escapeRoute===id)||g.dorm.exit===id)
    ?tasks[id].record:"ปลดล็อกทางออกแล้ว · "+tasks[id].site;
  if(id==="footage")return tasks[id].record+" · "+g.order.join(" → ");
  if(bells.includes(id))return tasks[id].record+" · ห้อง "+target(g,id).id+
    (allBells(g)?" · ตัวเลขท้ายห้อง "+g.order.join(" → ")+" คือรหัสตู้ผู้ดูแล "+pinCode(g):"");
  return tasks[id].record;
}
export function finishDormRound(g){
  if(g.result||Object.values(g.players).some(p=>!p.eliminated))return false;
  if(g.dorm.escapedSlots.length)return finishRound(g,"won");
  return false;
}
export function finishDormEscape(g,p,id){
  // Called only from a host-side, range-checked interaction. Do not infer
  // valid completion from a client-supplied route, claimed time, or result.
  // Revalidate the key, power and actual elapsed time even for an
  // already-completed route; never use the completion flag as sole authority.
  if(!routes.includes(id)||!available(g,id)||!done(g,id)||
     !p||p.eliminated||p.downed||p.hidden||p.camera!=null)return false;
  const at=target(g,id);
  if(p.floor!==at.floor||distance(p,at)>1.85||!sight(p,at,g))return false;
  const slot=Object.keys(g.players).find(key=>g.players[key]===p);
  if(slot==null||g.dorm.escapedSlots.includes(slot))return false;
  p.escaped=true;p.escapeRoute=id;p.eliminated=true;p.light=false;p.running=false;
  delete p.work;delete p.repair;
  g.dorm.escapedSlots.push(slot);
  g.dorm.exit??=id;
  finishDormRound(g);
  return true;
}
export function complete(g,id,zone,p){
  if(!available(g,id)||done(g,id))return false;
  const d=g.dorm;
  if(id==="breaker"){
    if(!Number.isInteger(zone)||zone<0||zone>5||d.power&(1<<zone))return false;
    d.power|=1<<zone;d.spares--;g.installed++;
    d.done.push("zone"+zone);
  }else{
    d.done.push(id);
    if(tasks[id].supply)d.spares+=2;
    if(id.startsWith("bell"))g.rung++;
    if(routes.includes(id)&&escapeReady(g)&&p)finishDormEscape(g,p,id);
  }
  const station=target(g,id);
  if(station)publishQuestCompletion(g,station);
  g.stage=done(g,"report")?"exit":done(g,"tape")?"radio":done(g,"unlock")?"case":allBells(g)?"key":
    done(g,"footage")&&done(g,"roll")&&done(g,"photo")?"bells":d.power&1?"evidence":"search";
  return true;
}
