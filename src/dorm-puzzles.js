import { pinCode, shuffle, tasks, target, neededZone } from "./dorm-quests.js";
import { zoneNames } from "./dorm-plan.js";

// Only the host holds a board. An input is a button on the currently
// displayed revision, never an answer, new puzzle state, or completion flag.
const random=n=>Math.floor(Math.random()*n);
const rotate=(n,k)=>Array.from({length:n},(_,i)=>(i+k)%n);
const socket=["● 12 V","▲ 24 V","◆ 48 V","■ 9 V"];
const keyTags=["ดอกกลม • 02","ดอกแบน • 05","ดอกแฉก • 07","ดอกเหลี่ยม • 09"];
const frameText=["03:29  ควันเริ่มขึ้น","03:30  แม่วิ่งขึ้นบันได","03:31  กริ่งดัง","03:33  แม่กลับมาที่ดาว"];
const tape=["เจ้าของหอ • ล่ามโซ่ไว้","แม่ • ไฟไหม้! ปลุกเด็กก่อน","พยาบาล • เมย์รอที่ดาว","แม่ • กลับมาแล้วลูก ประตูเปิดไม่ได้"];
const bearings=["↑","→","↓","←"];
const signals=["●","▲","◆"];
const digitPad=["1","2","3","4","5","6","7","8","9","ลบ","0","ยืนยัน"];
const freq=n=>(90+n/10).toFixed(1);
const roman=["I","II","III","IV","V","VI"];
// Physical stages are distinct manipulations, not a timed progress bar. A single
// host revision covers the entire job, allowing a teammate to take over safely.
const nextPhase={match:"pins",circuit:"timing",keypad:"pins",tune:"timing",balance:"pins"};
const phaseLabel={match:"ใส่ชิ้นส่วน",circuit:"ต่อวงจร",register:"ตรวจทะเบียน",frames:"ตัดต่อภาพกล้อง",pairs:"ประกอบรูป",echo:"กู้สัญญาณกริ่ง",keypad:"เปิดรหัส",tune:"ปรับวิทยุ",splice:"ต่อเทป",balance:"ตั้งแรงดัน",pins:"จัดสลัก",timing:"ทดสอบกระแส"};
const multiPhase=new Set(["match","circuit","keypad","tune","balance","register","frames","pairs","splice"]);
const isKeyMatch=(id)=>id==="rearKey"||tasks[id]?.keyTags;
const isAudit=id=>id.startsWith("audit")||id==="roofRelay";
const tags=["● A","▲ B","◆ C","■ D"];
const registerPages=[["201 · ก้อง","207 · พลอย","312 · เมย์","312 · แม่บ้าน","212 · ผู้ดูแล","208 · นิด"],["301 · วิชัย","303 · สายใจ","312 · เมย์","312 · แม่บ้าน","304 · ตาล","306 · อร"]];
const survivorLists=["ก้อง   พลอย   นิด   ผู้ดูแล","วิชัย   สายใจ   ตาล   อร"];
const secondaryFrames=["03:29  ทางเดินเริ่มมีควัน","03:30  แม่ผ่านกล้องบันได","03:31  ประตูสั่นจากแรงกริ่ง","03:33  เงาเมย์ที่ประตูดาว"];
const secondaryTape=["เจ้าของหอ • ล่ามโซ่ทางหนีไฟ","แม่ • ปลุกเด็กชั้นบน","พยาบาล • เมย์รอที่ดาวชั้นสอง","แม่ • กลับมาแล้ว เปิดประตูไม่ได้"];
function scrambled(list){
  const result=shuffle(list);
  return result.every((x,i)=>x===list[i])?[...result.slice(1),result[0]]:result;
}
export function boardFor(game,id){
  const type=tasks[id].type;
  return initPhase({id,type,rootType:type,step:0,errors:0,feedback:"",wait:0,phase:0,phaseIndex:0,chosen:[]},type);
}
function initPhase(b,type){
  b={...b,type,chosen:[],feedback:"",wait:0,phase:0};
  delete b.second;
  switch(type){
    case "match":{
      const choices=isKeyMatch(b.id)?keyTags:isAudit(b.id)?tags:socket;
      return {...b,order:shuffle(choices),options:shuffle(choices)};
    }
    case "circuit":{
      const goal=rotate(3,0).map(()=>random(4));
      return {...b,zone:null,goal,turns:goal.map(t=>(t+1+random(3))%4)};
    }
    case "register":return {...b,options:shuffle(registerPages[b.phaseIndex])};
    case "splice":case "frames":return {...b,order:scrambled([0,1,2,3])};
    case "pairs":{const icons=b.phaseIndex?["△","◉","◇"]:["★","☾","✿"];return {...b,tiles:shuffle([...icons,...icons]),first:-1};}
    case "echo":return {...b,sequence:Array.from({length:Math.max(5,Math.min(7,tasks[b.id]?.echoLength||4+(Number(b.id.at(-1))||1)))},()=>random(3)),play:0};
    case "keypad":return {...b,code:""};
    case "pins":return {...b,pins:Array.from({length:b.phaseIndex?3:5},()=>random(3)),goal:Array.from({length:b.phaseIndex?3:5},()=>3+random(3))};
    case "tune":return {...b,dial:0,signal:12+random(15)};
    case "balance":return {...b,pressure:2,goal:7+random(4)};
    case "timing":return {...b,targets:shuffle(b.rootType==="timing"?[20,38,54,70,84]:[24,50,76])};
  }
  throw new Error(type);
}
function optionsFor(game,b){
  const n=b.chosen.length;
  switch(b.type){
    case "match":return isKeyMatch(b.id)
      ?["จับคู่กุญแจกับป้ายให้ครบเพื่อหาดอกรั้วหลัง","ป้าย "+b.order[n],b.options,4]
      :isAudit(b.id)?["เทียบเครื่องหมายบนอะไหล่และนำเข้าช่องให้ตรงกัน","ช่อง "+b.order[n],b.options,4]
      :["จับคู่หัวฟิวส์ตามรูปและแรงดัน","หัวเสียบ "+b.order[n],b.options,4];
    case "circuit":
      if(b.zone===null)return ["เลือกวงจรที่จะจ่ายไฟ","ฟิวส์ของทีม "+game.dorm.spares+" · แนะนำ "+(zoneNames[neededZone(game)]||"ตามต้องการ"),
        zoneNames.map((z,i)=>game.dorm.power&(1<<i)?null:z),6];
      return ["หมุนขั้ว I–III ตามลูกศรจากซ้ายไปขวา แล้วจ่ายไฟ",zoneNames[b.zone]+"   ·   "+b.goal.map(t=>bearings[t]).join("     "),
        [...b.turns.map((t,i)=>roman[i]+"  "+bearings[t]),"จ่ายไฟ"],3];
    case "register":return ["เทียบใบเช่าสองชื่อกับบัญชีผู้รอดชีวิต "+(b.phaseIndex?"ชุดสำรอง":"ชุดหลัก"),"รอดชีวิต  •  "+survivorLists[b.phaseIndex],b.options,2];
    case "frames":return ["ลากภาพเข้ารางตัดต่อจากเก่าไปใหม่เพื่อตามรอยแม่","CAM "+(b.phaseIndex?"09":"03")+"   /   คืนเกิดเหตุ",b.order.map(i=>(b.phaseIndex?secondaryFrames:frameText)[i]),4];
    case "splice":return ["ลากม้วนเทปเข้าหัวอ่านตามลำดับเหตุการณ์"+(b.phaseIndex?" · ม้วนสำรอง":" · ม้วนต้นฉบับ"),"ล่ามโซ่  ›  แจ้งเหตุ  ›  นัดพบ  ›  กลับมา",b.order.map(i=>(b.phaseIndex?secondaryTape:tape)[i]),4];
    case "pairs":return ["เปิดรูปทีละคู่ จับคู่สัญลักษณ์เหมือนกัน",(isAudit(b.id)?"หลักฐาน "+tasks[b.id].site:"ฟิล์ม "+(b.phaseIndex?"ม้วนสำรอง":"207"))+"   /   "+n/2+" จาก 3 คู่",
      b.tiles.map((t,i)=>b.first===i||b.second===i||b.chosen.includes(i)?t:"?"),6];
    case "echo":{
      const playing=b.play<b.sequence.length*.74;
      const now=Math.floor(b.play/.74);
      return [playing?"จำสัญญาณก่อนกดตาม":"กดซ้ำตามลำดับที่เห็น",
        playing?"ห้อง "+target(game,b.id).id+"   ·   "+(b.play% .74<.58?signals[b.sequence[now]]:"–"):
        b.chosen.map(i=>signals[i]).join("  ")+"  "+Array(b.sequence.length-n).fill("·").join("  "),
        [...signals,"ดูอีกครั้ง"],b.sequence.length];
    }
    case "keypad":return ["กดเลขท้ายห้องตามลำดับกริ่ง แล้วกดยืนยัน",game.order.join("  ›  ")+"    /    "+b.code.padEnd(3,"_"),digitPad,3];
    case "pins":return [b.phaseIndex?"ยกสลักยึดชิ้นส่วนให้ตรงขีดทอง":"เลื่อนแต่ละสลักขึ้นหรือลงให้ตรงขีดทอง","แนวปลดล็อก   /   "+b.goal.join("     "),
      b.pins.map((v,i)=>roman[i]+"   "+v+" / "+b.goal[i]),b.pins.length];
    case "tune":return [isAudit(b.id)?"หมุนคลื่นจนรับสัญญาณได้เต็ม แล้วล็อกช่อง":"หมุนคลื่นหาจุดที่สัญญาณเต็ม แล้วส่งหลักฐาน",freq(b.dial)+" MHz   ·   สัญญาณ "+Math.max(0,100-4*Math.abs(b.dial-b.signal))+"%",
      ["− 0.5","− 0.1","+ 0.1","+ 0.5",isAudit(b.id)?"ล็อกช่อง":"ส่งเทป"],1];
    case "timing":return ["ทดสอบกระแสทีละหน้าสัมผัส เมื่อเข็มอยู่ในแถบสีทองจึงกด","หน้าสัมผัส "+(n+1)+"   /   "+b.targets.length,["ต่อวงจร"],b.targets.length];
    case "balance":return ["ปรับแรงดันให้พอดีก่อนดึงคันปลด","เกจ "+b.pressure+" bar    /    ต้องการ "+b.goal+" bar",
      ["ระบาย −2","อัด +3","ดึงคันปลด"],1];
  }
}
// A slow sweep leaves a half-second input window at the nominal tick rate.
const needle=b=>Math.round(100-Math.abs(100-b.phase));
export function puzzleView(game,b,session){
  const [instruction,readout,buttons,total]=optionsFor(game,b);
  const busy=b.wait>0||b.type==="echo"&&b.play<b.sequence.length*.74;
  const count=b.type==="circuit"?(b.zone===null?0:b.turns.filter((t,i)=>t===b.goal[i]).length):b.type==="keypad"?b.code.length:
    b.type==="pins"?b.pins.filter((v,i)=>v===b.goal[i]).length:b.chosen.length;
  const marks=["echo","keypad","timing"].includes(b.type)?[]:b.chosen.slice();
  return {session,id:b.id,type:b.type,step:b.step,phaseIndex:b.phaseIndex,phaseTotal:multiPhase.has(b.rootType)?2:1,phaseLabel:phaseLabel[b.type]||"ตรวจหลักฐาน",instruction,readout,buttons,total,count,marks,busy,
    gestures:buttons.map((_,i)=>gestureMode(b.type,i,b.zone!=null)),
    feedback:b.feedback,errors:b.errors,...(b.type==="pins"?{pins:b.pins.slice(),goal:b.goal.slice()}:{}),
    ...(b.type==="circuit"&&b.zone!=null?{turns:b.turns.slice(),goal:b.goal.slice()}:{}),
    ...(b.type==="tune"?{dial:b.dial,strength:Math.max(0,100-4*Math.abs(b.dial-b.signal))}:{}),
    ...(b.type==="balance"?{pressure:b.pressure,goal:b.goal}:{}),
    ...(b.type==="timing"?{needle:needle(b),goal:b.targets[b.chosen.length]}:{}),
    ...(b.type==="echo"&&busy?{pulse:b.play%.74<.58?b.sequence[Math.floor(b.play/.74)]:-1}:{})};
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
export function gestureMode(type,i,connected=true){
  if(["match","frames","splice"].includes(type))return "dock";
  if(type==="circuit"&&connected&&i<3||type==="tune"&&i<4)return "turn";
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
  if(b.phaseIndex===0&&multiPhase.has(b.rootType)){
    const next=initPhase({...b,phaseIndex:1},nextPhase[b.rootType]||b.rootType);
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
    case "match":
      if(b.options[i]!==b.order[n])return wrong(isKeyMatch(b.id)?"ดูทรงกุญแจกับเลขบนป้ายอีกครั้ง":isAudit(b.id)?"เครื่องหมายไม่ตรง ตรวจรูปและตัวอักษร":"ขั้วไม่ตรง ดูทั้งรูปและจำนวนโวลต์");
      b.chosen.push(i);return n===3;
    case "circuit":
      if(b.zone===null){b.zone=i;return false;}
      if(i===3)return b.turns.every((t,i)=>t===b.goal[i])||wrong("ทิศของขั้วยังไม่ตรงกับผัง");
      b.turns[i]=(b.turns[i]+direction+4)%4;return false;
    case "register":
      if(!b.options[i].startsWith("312"))return wrong("ชื่อนี้มีในรายงานแล้ว");
      b.chosen.push(i);return n===1;
    case "frames":case "splice":
      if(b.order[i]!==n)return wrong(b.type==="frames"?"ข้ามเวลาไปหนึ่งช่วง ลองดูนาฬิกาอีกครั้ง":"ยังขาดเสียงก่อนหน้านี้");
      b.chosen.push(i);return n===3;
    case "pairs":
      if(b.first<0){b.first=i;return false;}
      if(b.first===i)return false;
      if(b.tiles[b.first]!==b.tiles[i]){b.second=i;return wrong("รูปต่างกัน จำตำแหน่งไว้แล้วลองอีกคู่");}
      b.chosen.push(b.first,i);b.first=-1;return n===4;
    case "echo":
      if(i===3||b.sequence[n]!==i){
        b.play=0;b.chosen=[];
        if(i!==3){b.errors++;b.feedback="เสียงไม่ตรง ลองฟังและดูใหม่";}
        return false;
      }
      b.chosen.push(i);return n+1===b.sequence.length;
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
