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
const roman=["I","II","III"];
function scrambled(list){
  const result=shuffle(list);
  return result.every((x,i)=>x===list[i])?[...result.slice(1),result[0]]:result;
}
export function boardFor(game,id){
  const type=tasks[id].type;
  const b={id,type,step:0,errors:0,feedback:"",wait:0,phase:0,chosen:[]};
  switch(type){
    case "match":{
      const choices=id==="rearKey"?keyTags:socket;
      return {...b,order:shuffle(choices),options:shuffle(choices)};
    }
    case "circuit":{
      const goal=rotate(3,0).map(()=>random(4));
      return {...b,zone:null,goal,turns:goal.map(t=>(t+1+random(3))%4)};
    }
    case "register":return {...b,options:shuffle(["201 · ก้อง","207 · พลอย","312 · เมย์","312 · แม่บ้าน","212 · ผู้ดูแล","208 · นิด"])};
    case "splice":case "frames":return {...b,order:scrambled([0,1,2,3])};
    case "pairs":return {...b,tiles:shuffle(["★","☾","✿","★","☾","✿"]),first:-1};
    case "echo":return {...b,sequence:Array.from({length:2+Number(id.at(-1))},()=>random(3)),play:0};
    case "keypad":return {...b,code:""};
    case "pins":return {...b,pins:[random(3),random(3),random(3)],goal:[3,4,5].map(n=>n-random(2))};
    case "tune":return {...b,dial:0,signal:12+random(15)};
    case "balance":return {...b,pressure:2,goal:7+random(4)};
    case "timing":return {...b,targets:shuffle([24,50,76])};
  }
  throw new Error(type);
}
function optionsFor(game,b){
  const n=b.chosen.length;
  switch(b.type){
    case "match":return b.id==="rearKey"
      ?["จับคู่กุญแจกับป้ายให้ครบเพื่อหาดอกรั้วหลัง","ป้าย "+b.order[n],b.options,4]
      :["จับคู่หัวฟิวส์ตามรูปและแรงดัน","หัวเสียบ "+b.order[n],b.options,4];
    case "circuit":
      if(b.zone===null)return ["เลือกวงจรที่จะจ่ายไฟ","ฟิวส์ของทีม "+game.dorm.spares+" · แนะนำ "+(zoneNames[neededZone(game)]||"ตามต้องการ"),
        zoneNames.map((z,i)=>game.dorm.power&(1<<i)?null:z),6];
      return ["หมุนขั้ว I–III ตามลูกศรจากซ้ายไปขวา แล้วจ่ายไฟ",zoneNames[b.zone]+"   ·   "+b.goal.map(t=>bearings[t]).join("     "),
        [...b.turns.map((t,i)=>roman[i]+"  "+bearings[t]),"จ่ายไฟ"],3];
    case "register":return ["แตะสองชื่อในใบเช่าที่หายจากบัญชีผู้รอดชีวิต","รอดชีวิต  •  ก้อง   พลอย   นิด   ผู้ดูแล",b.options,2];
    case "frames":return ["เลือกภาพจากเก่าไปใหม่เพื่อตามรอยแม่","CAM 03   /   คืนเกิดเหตุ",b.order.map(i=>frameText[i]),4];
    case "splice":return ["ต่อเสียงตามเหตุการณ์ตั้งแต่ก่อนเกิดไฟไหม้","ล่ามโซ่  ›  แจ้งเหตุ  ›  นัดพบ  ›  กลับมา",b.order.map(i=>tape[i]),4];
    case "pairs":return ["เปิดรูปทีละคู่ จับคู่สัญลักษณ์เหมือนกัน","ฟิล์ม 207   /   "+n/2+" จาก 3 คู่",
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
    case "pins":return ["แตะแต่ละสลักให้ตรงขีดทอง · เกินแล้ววนกลับ","แนวปลดล็อก   /   "+b.goal.join("     "),
      b.pins.map((v,i)=>roman[i]+"   "+v+" / "+b.goal[i]),3];
    case "tune":return ["หมุนคลื่นหาจุดที่สัญญาณเต็ม แล้วส่งหลักฐาน",freq(b.dial)+" MHz   ·   สัญญาณ "+Math.max(0,100-4*Math.abs(b.dial-b.signal))+"%",
      ["− 0.5","− 0.1","+ 0.1","+ 0.5","ส่งเทป"],1];
    case "timing":return ["แตะตอนเข็มอยู่ในแถบสีทองให้ครบสามครั้ง","กลอน "+(n+1)+"   /   3",["จ่ายกระแส"],3];
    case "balance":return ["ปรับแรงดันให้พอดีก่อนดึงคันปลด","เกจ "+b.pressure+" bar    /    ต้องการ "+b.goal+" bar",
      ["ระบาย −2","อัด +3","ดึงคันปลด"],1];
  }
}
// A slow sweep leaves a half-second input window at the nominal tick rate.
const needle=b=>Math.round(100-Math.abs(100-b.phase));
export function puzzleView(game,b,session){
  const [instruction,readout,buttons,total]=optionsFor(game,b);
  const busy=b.wait>0||b.type==="echo"&&b.play<b.sequence.length*.74;
  const count=b.type==="circuit"?b.turns.filter((t,i)=>t===b.goal[i]).length:b.type==="keypad"?b.code.length:
    b.type==="pins"?b.pins.filter((v,i)=>v===b.goal[i]).length:b.chosen.length;
  const marks=["echo","keypad","timing"].includes(b.type)?[]:b.chosen.slice();
  return {session,id:b.id,type:b.type,step:b.step,instruction,readout,buttons,total,count,marks,busy,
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
export function press(game,b,i){
  const view=puzzleView(game,b,0);
  if(view.busy||!Number.isInteger(i)||i<0||!view.buttons[i]||view.marks.includes(i))return false;
  b.step++;b.feedback="";
  const wrong=text=>{b.errors++;b.feedback=text;b.wait=.7;return false;};
  const n=b.chosen.length;
  switch(b.type){
    case "match":
      if(b.options[i]!==b.order[n])return wrong(b.id==="rearKey"?"ดูทรงกุญแจกับเลขบนป้ายอีกครั้ง":"ขั้วไม่ตรง ดูทั้งรูปและจำนวนโวลต์");
      b.chosen.push(i);return n===3;
    case "circuit":
      if(b.zone===null){b.zone=i;return false;}
      if(i===3)return b.turns.every((t,i)=>t===b.goal[i])||wrong("ทิศของขั้วยังไม่ตรงกับผัง");
      b.turns[i]=(b.turns[i]+1)%4;return false;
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
      b.pins[i]=(b.pins[i]+1)%6;return b.pins.every((v,j)=>v===b.goal[j]);
    case "tune":
      if(i===4)return b.signal===b.dial||wrong("เสียงขาดหาย ปรับทีละ 0.1 ให้เต็ม 100%");
      b.dial=Math.max(0,Math.min(30,b.dial+[-5,-1,1,5][i]));return false;
    case "timing":
      if(Math.abs(needle(b)-b.targets[n])>12)return wrong("ยังไม่โดนแถบสีทอง รอเข็มวนกลับมา");
      b.chosen.push(0);return n===2;
    case "balance":
      if(i===2)return b.pressure===b.goal||wrong("แรงดันยังไม่พอดี");
      b.pressure=Math.max(0,Math.min(14,b.pressure+[-2,3][i]));return false;
  }
}
