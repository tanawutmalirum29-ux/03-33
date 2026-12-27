import {turnDial} from "./quest-dial.js";
import { newVent, turnDuct, ventFlow } from "./dorm-vent.js";
import { pinCode, shuffle, tasks, target, neededZone } from "./dorm-quests.js";
import { zoneNames } from "./dorm-plan.js";

// Only the host holds a board. An input is a button on the currently
// displayed revision, never an answer, new puzzle state, or completion flag.
const random=n=>Math.floor(Math.random()*n);
const rotate=(n,k)=>Array.from({length:n},(_,i)=>(i+k)%n);
const socket=["● 12 V","▲ 24 V","◆ 48 V","■ 9 V"];
const keyTags=["ดอกกลม • 02","ดอกแบน • 05","ดอกแฉก • 07","ดอกเหลี่ยม • 09"];
// Separate cameras and recovered media contain different events. Timestamp and
// tape counter establish order without exposing the shuffled answer.
const cctvStreams=[
 ["03:24  รปภ.เดินออกจากป้อม","03:26  คนขนของปิดประตูบริการ","03:29  ควันเริ่มขึ้น","03:30  แม่วิ่งขึ้นบันได","03:31  กริ่งดัง","03:33  แม่กลับมาที่ดาว"],
 ["03:25  แม่ออกจากห้องพัก","03:27  เมย์อ่านหนังสือในห้อง","03:29  แสงไฟทางเดินกะพริบ","03:30  คนเปิดประตูห้อง 302","03:32  แม่วิ่งผ่านกล้อง 09","03:33  เงาเมย์ที่ประตูดาว"],
 ["03:22  ประตูดาวถูกปิด","03:25  แม่บ้านผ่านโถง","03:28  เส้นโซ่ที่กลอนมองเห็นได้","03:30  คนวิ่งมาจากบันได","03:32  เด็กมารอหน้าเครื่องหมายดาว","03:33  แม่ยืนข้างเด็กที่ประตู"]
];
const tapeReels=[
 ["00:02  เสียงเปิดเครื่องบันทึก","00:08  เจ้าของหอ • ล่ามโซ่ไว้","00:14  แม่ • ได้ยินสัญญาณเตือน","00:21  แม่ • ไฟไหม้! ปลุกเด็กก่อน","00:28  พยาบาล • เมย์รอที่ดาว","00:34  แม่ • กลับมาแล้วลูก ประตูเปิดไม่ได้"],
 ["00:03  เสียงประตูชั้นล่างปิด","00:09  เสียงโซ่กระทบกลอน","00:16  เวรดึก • กลิ่นควันมาจากชั้นบน","00:23  แม่ • ให้เด็กไปบันได","00:30  พยาบาล • พบแม่ที่ทางเดิน","00:38  เสียงแม่เรียกเมย์ที่ประตูดาว"],
 ["00:01  เสียงพยาบาลเปิดวิทยุ","00:07  วิทยุ • รายงานไฟไหม้","00:15  วิทยุ • พบเด็กที่ทางเดิน","00:20  พยาบาล • แม่กลับเข้าไปหา","00:27  วิทยุ • ทางหนีเปิดไม่ได้","00:35  เสียงพยาบาลบันทึกสองชื่อที่หายไป"]
];
const bearings=["↑","→","↓","←"];
const signals=["●","▲","◆"];
const digitPad=["1","2","3","4","5","6","7","8","9","ลบ","0","ยืนยัน"];
const freq=n=>(90+n/10).toFixed(1);
const roman=["I","II","III","IV","V","VI"];
// Each phase represents a distinct element of the physical work. No
// completion gate is driven by a fixed elapsed-time counter.
const stagePlans={
  vent:["vent","pins"],
  match:["match","pins","timing"],
  circuit:["circuit","timing","circuit"],
  register:["register","register"],
  frames:["frames","frames","frames","pins"],
  pairs:["pairs","pairs","pins"],
  echo:["echo","echo"],
  keypad:["keypad","combination","pins"],
  pins:["pins","pins"],
  splice:["splice","splice","splice","pins"],
  tune:["tune","timing","tune"],
  timing:["timing","timing","pins"],
  balance:["balance","timing","balance","pins"]
};
const stages={
  vent:["ต่อท่อระบายควัน","ปลดสลักพัดลม"],
  match:["จำแนกอะไหล่","ปรับหน้าสัมผัส","ทดสอบความต่อเนื่อง"],
  circuit:["ต่อสายจ่าย","ทดสอบโหลด","ต่อสายกลับ"],
  register:["สมุดทะเบียนชั้นสอง","สมุดทะเบียนชั้นสาม"],
  frames:["กล้องบันได","กล้องทางเดิน","กล้องประตูดาว","ปรับหัวอ่านภาพ"],
  pairs:["ฟิล์มต้นฉบับ","ฟิล์มสำรอง","จัดเฟรมหลักฐาน"],
  echo:["สัญญาณต้นทาง","สัญญาณปลายสาย"],
  keypad:["เปิดรหัส","หมุนรหัสชั้นใน","สลักยึดถาด"],
  pins:["สลักหลัก","สลักสำรอง"],
  splice:["เทปต้นฉบับ","เทปสำรอง","วิทยุพยาน","จัดหัวอ่านเทป"],
  tune:["รับคลื่นต้นทาง","ทดสอบวงจรส่ง","รับคลื่นยืนยัน"],
  timing:["ทดสอบหน้าสัมผัสซ้าย","ทดสอบหน้าสัมผัสขวา","สลักนิรภัย"],
  balance:["ตั้งแรงดันเปล่า","ทดสอบโหลด","ตั้งแรงดันใช้งาน","ปลดสลักฉุกเฉิน"]
};
const isKeyMatch=(id)=>id==="rearKey"||tasks[id]?.keyTags;
const isAudit=id=>id.startsWith("audit")||id==="roofRelay";
const tags=["● A","▲ B","◆ C","■ D"];
// Two actual source ledgers, with distinct mismatched and absent entries.
// A missing name is not the same thing as a present name assigned to the wrong
// room. Excerpt selection is random; each row is judged against its own records.
const ledgerSources=[
 [[201,"ก้อง"],[202,"วิมล"],[203,"ส้ม"],[204,"ต้น"],[205,"ลุงเอก"],[206,"พลอย"],[207,"เนย"],[208,"นิด"],[209,"ออย"],[212,"ผู้ดูแล"]],
 [[301,"วิชัย"],[302,"แอน"],[303,"สายใจ"],[304,"ตาล"],[305,"พิม"],[306,"อร"],[308,"ป่าน"],[310,"นนท์"],[312,"เมย์"],[312,"แม่บ้าน"]]
];
const evacuationRecords=[
 [[201,"ก้อง"],[203,"วิมล"],[203,"ส้ม"],[204,"ต้น"],[205,"ลุงเอก"],[206,"พลอย"],[208,"เนย"],[208,"นิด"],[209,"ออย"],[212,"ผู้ดูแล"]],
 [[301,"วิชัย"],[302,"แอน"],[304,"สายใจ"],[304,"ตาล"],[305,"พิม"],[306,"อร"],[308,"ป่าน"],[310,"นนท์"],[311,"เวรดึก"],[307,"มาลี"]]
];
const resident=([room,name])=>({room,name});
function makeRegister(phase){
  const list=evacuationRecords[phase].map(resident);
  return shuffle(ledgerSources[phase]).map(entry=>{
    const source=resident(entry),record=list.find(r=>r.name===source.name);
    const records=shuffle(list.filter(r=>r.name!==source.name)).slice(0,record?3:4);
    if(record)records.push(record);
    return {source,records:shuffle(records)};
  });
}
const answerForLedger=({source,records})=>{
  const record=records.find(r=>r.name===source.name);
  return !record?1:record.room===source.room?0:2;
};
function scrambled(list){
  const result=shuffle(list);
  return result.every((x,i)=>x===list[i])?[...result.slice(1),result[0]]:result;
}
export function drillBoard(game,id,phase=0){
  const board=boardFor(game,id);
  const type=board.plan[phase];
  const practice=phase?initPhase(board,type):board;
  practice.plan=[type];
  practice.phaseLabel=stages[board.rootType][phase];
  return practice;
}
export function boardFor(game,id){
  const type=tasks[id].type;
  const plan=isKeyMatch(id)?["match","pins","pins"]:stagePlans[type];
  return initPhase({id,type,rootType:type,plan,step:0,errors:0,feedback:"",wait:0,phase:0,phaseIndex:0,chosen:[]},type);
}
function initPhase(b,type){
  b={...b,type,chosen:[],feedback:"",wait:0,phase:0};
  delete b.second;
  switch(type){
    case "vent":return {...b,...newVent(random)};
    case "match":{
      const choices=isKeyMatch(b.id)?keyTags:isAudit(b.id)?tags:socket;
      return {...b,order:shuffle(choices),options:shuffle(choices)};
    }
    case "circuit":{
      const goal=rotate(b.phaseIndex?4:5,0).map(()=>random(4));
      return {...b,zone:b.phaseIndex?b.zone:null,goal,turns:goal.map(t=>(t+1+random(3))%4)};
    }
    case "register":return {...b,ledger:makeRegister(b.phaseIndex),row:0};
    case "splice":case "frames":return {...b,order:scrambled([0,1,2,3,4,5])};
    case "pairs":{const icons=b.phaseIndex?["△","◉","◇","✚"]:["★","☾","✿","♜"];return {...b,tiles:shuffle([...icons,...icons]),first:-1};}
    case "echo":return {...b,sequence:Array.from({length:Math.max(5,Math.min(7,4+(Number(b.id.at(-1))||1)+b.phaseIndex))},()=>random(3)),play:0};
    case "keypad":return {...b,code:""};
    case "combination":return {...b,position:0,targets:shuffle([1,2,3,4,5,6,7]).slice(0,3)};
    case "pins":{const n=b.rootType==="match"?4:5;return {...b,pins:Array.from({length:n},()=>random(3)),goal:Array.from({length:n},()=>3+random(3))};}
    case "tune":return {...b,dial:b.phaseIndex?30:0,signal:12+random(15)};
    case "balance":return {...b,pressure:b.phaseIndex?11:2,goal:b.phaseIndex?4+random(4):7+random(4)};
    case "timing":return {...b,targets:shuffle([20,38,54,70,84])};
  }
  throw new Error(type);
}
function optionsFor(game,b){
  const n=b.chosen.length;
  switch(b.type){
    case "vent":return ["หมุนท่อให้ควันผ่านครบ 9 ช่อง จากทางเข้าซ้ายไปพัดลมขวา","ทางเข้าแถว "+(1+b.inlet/3)+" · พัดลมแถว "+(1+Math.floor(b.outlet/3)),b.tiles.slice(),9];
    case "match":return isKeyMatch(b.id)
      ?["จับคู่กุญแจกับป้ายให้ครบเพื่อหาดอกรั้วหลัง","ป้าย "+b.order[n],b.options,4]
      :isAudit(b.id)?["เทียบเครื่องหมายบนอะไหล่และนำเข้าช่องให้ตรงกัน","ช่อง "+b.order[n],b.options,4]
      :["จับคู่หัวฟิวส์ตามรูปและแรงดัน","หัวเสียบ "+b.order[n],b.options,4];
    case "circuit":
      if(b.zone===null)return ["เลือกวงจรที่จะจ่ายไฟ","ฟิวส์ของทีม "+game.dorm.spares+" · แนะนำ "+(zoneNames[neededZone(game)]||"ตามต้องการ"),
        zoneNames.map((z,i)=>game.dorm.power&(1<<i)?null:z),6];
      return ["หมุนขั้วให้ตรงกับลูกศรด้านบน แล้วกดตรวจวงจร",zoneNames[b.zone]+"   ·   "+b.goal.map(t=>bearings[t]).join("     "),
        [...b.turns.map((t,i)=>roman[i]+"  "+bearings[t]),"ตรวจวงจร"],b.turns.length];
    case "register":{
      const entry=b.ledger[b.row];
      return ["ตรวจว่ารายชื่ออพยพตรงกับทะเบียนผู้เช่าหรือไม่",
        "ทะเบียน "+entry.source.room+" · "+entry.source.name+"  |  บัญชีอพยพ: "+entry.records.map(r=>r.room+" "+r.name).join(" · "),
        ["ตรงทั้งชื่อและห้อง","ไม่พบชื่อ","พบชื่อแต่ผิดห้อง"],b.ledger.length];
    }
    case "frames":return ["เรียงภาพจากเวลาเก่าสุดไปใหม่สุด",
      "CAM "+["03","09","12"][b.phaseIndex]+"   /   คืนเกิดเหตุ",
      b.order.map(i=>cctvStreams[b.phaseIndex][i]),b.order.length];
    case "splice":return ["ต่อเสียงตามเวลาบนเทป จากน้อยไปมาก",
      ["ม้วนต้นฉบับ","ม้วนสำรอง","เครื่องรับของพยาบาล"][b.phaseIndex]+" · ต่อจากเคาน์เตอร์ต่ำไปสูง",
      b.order.map(i=>tapeReels[b.phaseIndex][i]),b.order.length];
    case "pairs":return ["เปิดรูปทีละสองใบ จับคู่สัญลักษณ์ที่เหมือนกัน",
      (isAudit(b.id)?"หลักฐาน "+tasks[b.id].site:"ฟิล์ม "+(b.phaseIndex?"ม้วนสำรอง":"207"))+"   /   "+n/2+" จาก "+b.tiles.length/2+" คู่",
      b.tiles.map((t,i)=>b.first===i||b.second===i||b.chosen.includes(i)?t:"?"),b.tiles.length];
    case "echo":{
      const playing=b.play<b.sequence.length*.74;
      const now=Math.floor(b.play/.74);
      return [playing?"จำสัญญาณก่อนกดตาม":"กดซ้ำตามลำดับที่เห็น",
        playing?"ห้อง "+target(game,b.id).id+"   ·   "+(b.play% .74<.58?signals[b.sequence[now]]:"–"):
        b.chosen.map(i=>signals[i]).join("  ")+"  "+Array(b.sequence.length-n).fill("·").join("  "),
        [...signals,"ดูอีกครั้ง"],b.sequence.length];
    }
    case "combination":return ["หมุนหน้าปัดตามลำดับ แล้วยืนยันทีละเลข",b.targets.join(" › ")+" · อยู่ที่ "+b.position,
      ["หมุนซ้าย","หมุนขวา","ยืนยัน"],b.targets.length];
    case "keypad":return ["กดเลขหลักหน่วยของแต่ละห้องตามลำดับกริ่ง แล้วกดยืนยัน",game.order.join("  ›  ")+"    /    "+b.code.padEnd(3,"_"),digitPad,3];
    case "pins":return [b.phaseIndex?"เลื่อนตัวปรับหรือสลักให้ตรงขีดทองของชุดนี้":"เลื่อนแต่ละสลักขึ้นหรือลงให้ตรงขีดทอง","แนวปรับ   /   "+b.goal.join("     "),
      b.pins.map((v,i)=>roman[i]+"   "+v+" / "+b.goal[i]),b.pins.length];
    case "tune":return [isAudit(b.id)?"หมุนคลื่นจนรับสัญญาณได้เต็ม แล้วล็อกช่อง":"หมุนคลื่นหาจุดที่สัญญาณเต็ม แล้วส่งหลักฐาน",freq(b.dial)+" MHz   ·   สัญญาณ "+Math.max(0,100-4*Math.abs(b.dial-b.signal))+"%",
      ["− 0.5","− 0.1","+ 0.1","+ 0.5",isAudit(b.id)?"ล็อกช่อง":b.phaseIndex?"รับยืนยัน":"ส่งเทป"],1];
    case "timing":return ["กดต่อวงจรเมื่อเข็มอยู่ในแถบสีทอง","หน้าสัมผัส "+(n+1)+"   /   "+b.targets.length,["ต่อวงจร"],b.targets.length];
    case "balance":return ["ปรับแรงดันให้พอดีก่อนดึงคันปลด","เกจ "+b.pressure+" bar    /    ต้องการ "+b.goal+" bar",
      ["ระบาย −2","อัด +3","ดึงคันปลด"],1];
  }
}
// A slow sweep leaves a half-second input window at the nominal tick rate.
const needle=b=>Math.round(100-Math.abs(100-b.phase));
export function puzzleView(game,b,session){
  const [instruction,readout,buttons,total]=optionsFor(game,b);
  const busy=b.wait>0||b.type==="echo"&&b.play<b.sequence.length*.74;
  const flow=b.type==="vent"?ventFlow(b):null;
  const count=flow?flow.length:b.type==="circuit"?(b.zone===null?0:b.turns.filter((t,i)=>t===b.goal[i]).length):b.type==="keypad"?b.code.length:
    b.type==="pins"?b.pins.filter((v,i)=>v===b.goal[i]).length:b.type==="register"?b.row:b.chosen.length;
  const marks=["combination","echo","keypad","timing","register"].includes(b.type)?[]:b.chosen.slice();
  return {session,id:b.id,type:b.type,step:b.step,phaseIndex:b.phaseIndex,phaseTotal:b.plan.length,phaseLabel:b.phaseLabel??(isKeyMatch(b.id)&&b.phaseIndex===2?"ตรวจกลอนกุญแจ":stages[b.rootType][b.phaseIndex]),instruction,readout,buttons,total,count,marks,busy,
    ...(flow?{flow,inlet:b.inlet,outlet:b.outlet}:{}),
    ...(b.type==="combination"?{position:b.position,targets:b.targets.slice()}:{}),
    ...(b.type==="keypad"?{rooms:game.order.slice(),code:b.code}:{}),
    ...(b.type==="echo"?{echoed:b.chosen.slice()}:{}),
    gestures:buttons.map((_,i)=>gestureMode(b.type,i,b.zone!=null,b.turns?.length||3)),
    feedback:b.feedback,errors:b.errors,...(b.type==="register"?{ledger:{source:{...b.ledger[b.row].source},records:b.ledger[b.row].records.map(r=>({...r}))}}:{}),...(b.type==="pins"?{pins:b.pins.slice(),goal:b.goal.slice()}:{}),
    ...(b.type==="circuit"&&b.zone!=null?{zone:b.zone,turns:b.turns.slice(),goal:b.goal.slice()}:{}),
    ...(b.type==="tune"?{dial:b.dial,strength:Math.max(0,100-4*Math.abs(b.dial-b.signal))}:{}),
    ...(b.type==="balance"?{pressure:b.pressure,goal:b.goal}:{}),
    ...(b.type==="timing"?{needle:needle(b),goal:b.targets[b.chosen.length]}:{}),
    ...(b.type==="echo"&&busy?{beat:Math.floor(b.play/.74),pulse:b.play%.74<.58?b.sequence[Math.floor(b.play/.74)]:-1}:{})};
}
export function advanceBoard(b,dt){
  b.wait=Math.max(0,b.wait-dt);
  if(!b.wait&&b.second!=null){b.first=-1;delete b.second;}
  if(b.type==="echo")b.play+=dt;
  if(b.type==="timing"&&!b.wait)b.phase=(b.phase+dt*42)%200;
}
// A keyboard/tap submits the same host-validated action as a physical gesture.
// A malformed gesture cannot rotate more than one detent, choose another
// destination, submit a different operation, or mutate the host board.
export function gestureMode(type,i,connected=true,terminalCount=3){
  if(["match","frames","splice"].includes(type))return "dock";
  if(type==="vent"||type==="combination"&&i<2||type==="circuit"&&connected&&i<terminalCount||type==="tune"&&i<4)return "turn";
  if(type==="pins")return "lift";
  if(type==="balance"&&i<2)return "pump";
  return "tap";
}
function directionFor(type,gesture){
  if(gesture===undefined)return 1; // accessible tap/keyboard, also bot
  if(!gesture||typeof gesture!=="object"||Array.isArray(gesture))return 0;
  if(Object.keys(gesture).some(k=>!["kind","direction"].includes(k)))return 0;
  const kind=type;
  if(gesture.kind!==kind)return 0;
  if(kind==="turn"||kind==="lift"){
    return gesture.direction===1||gesture.direction===-1?gesture.direction:0;
  }
  return gesture.direction===undefined?1:0;
}
export function press(game,b,i,gesture){
  // A solved first stage transitions into a new active mechanism, preserving
  // the per-job revision, zone choice, mistakes and authoritative ownership.
  if(b.finished)return false;
  const solved=pressStage(game,b,i,gesture);
  if(!solved)return false;
  if(b.phaseIndex+1<b.plan.length){
    const nextIndex=b.phaseIndex+1;
    const next=initPhase({...b,phaseIndex:nextIndex},b.plan[nextIndex]);
    Object.assign(b,next);
    delete b.second;
    return false;
  }
  b.finished=true;
  return true;
}
function pressStage(game,b,i,gesture){
  const view=puzzleView(game,b,0);
  if(view.busy||!Number.isInteger(i)||i<0||!view.buttons[i]||view.marks.includes(i))return false;
  const direction=directionFor(view.gestures[i],gesture);
  if(!direction||b.type==="tune"&&gesture!==undefined&&i<4&&direction!==(i<2?-1:1))return false;
  b.step++;b.feedback="";
  const wrong=text=>{b.errors++;b.feedback=text;b.wait=.7;return false;};
  const n=b.chosen.length;
  switch(b.type){
    case "vent":
      b.tiles[i]=turnDuct(b.tiles[i],direction);
      return ventFlow(b).length===9;
    case "match":
      if(b.options[i]!==b.order[n])return wrong(isKeyMatch(b.id)?"ดูทรงกุญแจกับเลขบนป้ายอีกครั้ง":isAudit(b.id)?"เครื่องหมายไม่ตรง ตรวจรูปและตัวอักษร":"ขั้วไม่ตรง ดูทั้งรูปและจำนวนโวลต์");
      b.chosen.push(i);return n===3;
    case "circuit":
      if(b.zone===null){b.zone=i;return false;}
      if(i===b.turns.length)return b.turns.every((t,i)=>t===b.goal[i])||wrong("ทิศของขั้วยังไม่ตรงกับผัง");
      b.turns[i]=(b.turns[i]+direction+4)%4;return false;
    case "register":
      if(i!==answerForLedger(b.ledger[b.row]))return wrong("ลองตรวจชื่อและเลขห้องอีกครั้ง");
      b.row++;return b.row===b.ledger.length;
    case "frames":case "splice":
      if(b.order[i]!==n)return wrong(b.type==="frames"?"ข้ามเวลาไปหนึ่งช่วง ลองดูนาฬิกาอีกครั้ง":"ยังขาดเสียงก่อนหน้านี้");
      b.chosen.push(i);return n+1===b.order.length;
    case "pairs":
      if(b.first<0){b.first=i;return false;}
      if(b.first===i)return false;
      if(b.tiles[b.first]!==b.tiles[i]){b.second=i;return wrong("รูปต่างกัน จำตำแหน่งไว้แล้วลองอีกคู่");}
      b.chosen.push(b.first,i);b.first=-1;return n+2===b.tiles.length;
    case "echo":
      if(i===3||b.sequence[n]!==i){
        b.play=0;b.chosen=[];
        if(i!==3){b.errors++;b.feedback="เสียงไม่ตรง ลองฟังและดูใหม่";}
        return false;
      }
      b.chosen.push(i);return n+1===b.sequence.length;
    case "combination":
      if(i<2){
        b.position=turnDial(b.position,gesture?direction:i===0?-1:1,8);
        return false;
      }
      if(b.position!==b.targets[n])return wrong("เลขยังไม่ตรง ดูตำแหน่งขีดทอง");
      b.chosen.push(b.position);return n+1===b.targets.length;
    case "keypad":
      if(i===11){
        if(b.code===pinCode(game))return true;
        b.code="";return wrong("รหัสผิด ใช้หลักหน่วยของทั้งสามห้อง");
      }
      if(i===9)b.code=b.code.slice(0,-1);
      else if(b.code.length<3)b.code+=digitPad[i];
      return false;
    case "pins":
      b.pins[i]=(b.pins[i]+direction+6)%6;return b.pins.every((v,j)=>v===b.goal[j]);
    case "tune":
      if(i===4)return b.signal===b.dial||wrong("เสียงขาดหาย ปรับทีละ 0.1 ให้เต็ม 100%");
      b.dial=Math.max(0,Math.min(30,b.dial+[-5,-1,1,5][i]));return false;
    case "timing":
      if(Math.abs(needle(b)-b.targets[n])>12)return wrong("ยังไม่โดนแถบสีทอง รอเข็มวนกลับมา");
      b.chosen.push(0);return n+1===b.targets.length;
    case "balance":
      if(i===2)return b.pressure===b.goal||wrong("แรงดันยังไม่พอดี");
      b.pressure=Math.max(0,Math.min(14,b.pressure+[-2,3][i]));return false;
  }
}
