// Map-neutral staged puzzles. Only authored station data and host context
// are accepted; nothing here reads or writes a round, quests, items or doors.
import {newVent,turnDuct,ventFlow} from "./pipe-grid.js";
import {turnDial} from "../quest-dial.js";
const random=n=>Math.floor(Math.random()*n);
const rotate=(n,k)=>Array.from({length:n},(_,i)=>(i+k)%n);
function shuffle(list){const copy=list.slice();for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;}
const bearings=["↑","→","↓","←"];
const signals=["●","▲","◆"];
const digitPad=["1","2","3","4","5","6","7","8","9","ลบ","0","ยืนยัน"];
const freq=n=>(90+n/10).toFixed(1);
const roman=["I","II","III","IV","V","VI"];
// Each phase represents a distinct element of the physical work. No
// completion gate is driven by a fixed elapsed-time counter.
const plans={
  vent:["vent","pins"],
  match:["match","pins","timing"],
  circuit:["circuit","timing","circuit"],
  register:["register","register"],
  frames:["frames","frames","frames","pins"],
  pairs:["pairs","pairs","pins"],
  echo:["echo","echo"],
  keypad:["keypad","combination","pins"],
  combination:["combination"],
  pins:["pins","pins"],
  splice:["splice","splice","splice","pins"],
  tune:["tune","timing","tune"],
  timing:["timing","timing","pins"],
  balance:["balance","timing","balance","pins"]
};

export const STAGED_PLANS=Object.freeze(Object.fromEntries(Object.entries(plans).map(([type,plan])=>[type,Object.freeze(plan)])));
export const STAGED_TYPES=Object.freeze(Object.keys(STAGED_PLANS));
export const STAGED_PHASES=Object.freeze([...new Set(Object.values(STAGED_PLANS).flat())]);
export function stagedPlan(station){
 if(!station||!STAGED_TYPES.includes(station.type))return [];
 const plan=station.plan??STAGED_PLANS[station.type];
 return Array.isArray(plan)&&plan.length>0&&plan.length<=12&&plan.every(t=>STAGED_PHASES.includes(t))?plan.slice():[];
}
const keyMatch=station=>station.variant==="key";
const audit=station=>station.variant==="audit";
const text=(station,key,fallback)=>typeof station.copy?.[key]==="string"?station.copy[key]:fallback;
const defaultMatch=["● 12 V","▲ 24 V","◆ 48 V","■ 9 V"];
// Narrative boards should supply authored source records. These neutral
// defaults are sufficient for a reusable stand-alone exercise.
const ledgerDefault=[[101,"A"],[102,"B"],[103,"C"],[104,"D"]];
const ledgerResult=[[101,"A"],[103,"B"],[104,"D"],[105,"E"]];
const defaultStream=Array.from({length:6},(_,i)=>String(i+1).padStart(2,"0")+":00  รายการ "+(i+1));
const streamFor=(station,type,index)=>(type==="frames"?station.frameStreams:station.audioStreams)?.[index]??defaultStream;
const ledgerFor=(station,key,index)=>station[key]?.[index]??(key==="ledgerSources"?ledgerDefault:ledgerResult);
const resident=([room,name])=>({room,name});
function makeRegister(station,phase){
  const list=ledgerFor(station,"evacuationRecords",phase).map(resident);
  return shuffle(ledgerFor(station,"ledgerSources",phase)).map(entry=>{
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
export function createStagedBoard(station){
 const plan=stagedPlan(station);
 if(!plan.length||typeof station.id!=="string"||!station.id.length||station.id.length>160)throw Error("Invalid staged minigame station");
 const uniqueList=(list,min,max)=>Array.isArray(list)&&list.length>=min&&list.length<=max&&list.every(x=>typeof x==="string"&&!!x)&&new Set(list).size===list.length;
 if(station.copy?.registerChoices&&!uniqueList(station.copy.registerChoices,3,3))throw Error("Invalid register choices");
 if(station.matchOptions&&!uniqueList(station.matchOptions,2,8))throw Error("Invalid matching pieces");
 if(station.pairIcons&&(!Array.isArray(station.pairIcons)||!station.pairIcons.every(icons=>uniqueList(icons,2,6))))throw Error("Invalid pair icons");
 for(const streams of [station.frameStreams,station.audioStreams])if(streams&&(!Array.isArray(streams)||!streams.every(stream=>uniqueList(stream,2,12))))throw Error("Invalid timeline");
 for(const ledgers of [station.ledgerSources,station.evacuationRecords])if(ledgers&&(!Array.isArray(ledgers)||!ledgers.every(rows=>Array.isArray(rows)&&rows.length>=1&&rows.length<=30&&rows.every(row=>Array.isArray(row)&&row.length===2&&["number","string"].includes(typeof row[0])&&typeof row[1]==="string"))))throw Error("Invalid source records");
 const type=station.type;
 return initializeStagedPhase(station,{id:station.id,type,rootType:type,plan,step:0,errors:0,feedback:"",wait:0,phase:0,phaseIndex:0,earned:0,chosen:[]},plan[0]);
}
export function initializeStagedPhase(station,b,type){
  b={...b,type,chosen:[],feedback:"",wait:0,phase:0};
  delete b.second;
  switch(type){
    case "vent":return {...b,...newVent(random)};
    case "match":{
      const choices=station.matchOptions??defaultMatch;
      return {...b,order:shuffle(choices),options:shuffle(choices)};
    }
    case "circuit":{
      const goal=rotate(b.phaseIndex?4:5,0).map(()=>random(4));
      return {...b,zone:b.phaseIndex&&b.zone!=null?b.zone:null,goal,turns:goal.map(t=>(t+1+random(3))%4)};
    }
    case "register":return {...b,ledger:makeRegister(station,b.phaseIndex),row:0};
    case "splice":case "frames":return {...b,order:scrambled(Array.from({length:streamFor(station,type,b.phaseIndex).length},(_,i)=>i))};
    case "pairs":{const icons=station.pairIcons?.[b.phaseIndex]??(b.phaseIndex?["△","◉","◇","✚"]:["★","☾","✿","♜"]);return {...b,tiles:shuffle([...icons,...icons]),first:-1};}
    case "echo":return {...b,sequence:Array.from({length:Math.max(5,Math.min(7,4+(station.echoLengthBase??1)+b.phaseIndex))},()=>random(3)),play:0};
    case "keypad":return {...b,code:""};
    case "combination":return {...b,position:0,targets:shuffle([1,2,3,4,5,6,7]).slice(0,3)};
    case "pins":{const n=b.rootType==="match"?4:5;return {...b,pins:Array.from({length:n},()=>random(3)),goal:Array.from({length:n},()=>3+random(3))};}
    case "tune":return {...b,dial:b.phaseIndex?30:0,signal:12+random(15)};
    case "balance":return {...b,pressure:b.phaseIndex?11:2,goal:b.phaseIndex?4+random(4):7+random(4)};
    case "timing":return {...b,targets:shuffle([20,38,54,70,84])};
  }
  throw new Error(type);
}
function optionsFor(station,context,b){
  const n=b.chosen.length;
  switch(b.type){
    case "vent":return [text(station,"ventInstruction","หมุนท่อให้ทางไหลผ่านครบ 9 ช่อง จากทางเข้าซ้ายไปทางออกขวา"),"ทางเข้าแถว "+(1+b.inlet/3)+" · "+text(station,"ventExit","ทางออกแถว ")+(1+Math.floor(b.outlet/3)),b.tiles.slice(),9];
    case "match":return keyMatch(station)
      ?[text(station,"keyMatchInstruction","จับคู่กุญแจกับป้ายให้ครบ"),"ป้าย "+b.order[n],b.options,b.order.length]
      :audit(station)?["เทียบเครื่องหมายบนอะไหล่และนำเข้าช่องให้ตรงกัน","ช่อง "+b.order[n],b.options,b.order.length]
      :["จับคู่หัวฟิวส์ตามรูปและแรงดัน","หัวเสียบ "+b.order[n],b.options,b.order.length];
    case "circuit":
      if(b.zone===null)return ["เลือกวงจรที่จะจ่ายไฟ","ฟิวส์ของทีม "+(context.spares??0)+" · แนะนำ "+(context.zoneNames?.[context.suggestedZone]||"ตามต้องการ"),
        (context.zoneNames??["วงจรหลัก"]).map((z,i)=>(context.powerMask??0)&(1<<i)?null:z),6];
      return ["หมุนขั้วให้ตรงกับลูกศรด้านบน แล้วกดตรวจวงจร",(context.zoneNames??["วงจรหลัก"])[b.zone]+"   ·   "+b.goal.map(t=>bearings[t]).join("     "),
        [...b.turns.map((t,i)=>roman[i]+"  "+bearings[t]),"ตรวจวงจร"],b.turns.length];
    case "register":{
      const entry=b.ledger[b.row];
      return [text(station,"registerInstruction","ตรวจว่ารายการในบัญชีตรงกับทะเบียนต้นฉบับหรือไม่"),
        text(station,"registerSource","ทะเบียน ")+entry.source.room+" · "+entry.source.name+text(station,"registerTarget","  |  บัญชีเปรียบเทียบ: ")+entry.records.map(r=>r.room+" "+r.name).join(" · "),
        station.copy?.registerChoices??["ตรงทั้งชื่อและหมายเลข","ไม่พบชื่อ","พบชื่อแต่ผิดหมายเลข"],b.ledger.length];
    }
    case "frames":return ["เรียงภาพจากเวลาเก่าสุดไปใหม่สุด",
      station.frameLabels?.[b.phaseIndex]??"กล้อง "+(1+b.phaseIndex),
      b.order.map(i=>streamFor(station,"frames",b.phaseIndex)[i]),b.order.length];
    case "splice":return ["ต่อเสียงตามเวลาบนเทป จากน้อยไปมาก",
      (station.audioLabels?.[b.phaseIndex]??"ชุดเสียง "+(1+b.phaseIndex))+" · ต่อจากเคาน์เตอร์ต่ำไปสูง",
      b.order.map(i=>streamFor(station,"splice",b.phaseIndex)[i]),b.order.length];
    case "pairs":return ["เปิดรูปทีละสองใบ จับคู่สัญลักษณ์ที่เหมือนกัน",
      (station.pairLabel??station.pairLabels?.[b.phaseIndex]??"ฟิล์ม "+(b.phaseIndex?"ม้วนสำรอง":"ต้นฉบับ"))+"   /   "+n/2+" จาก "+b.tiles.length/2+" คู่",
      b.tiles.map((t,i)=>b.first===i||b.second===i||b.chosen.includes(i)?t:"?"),b.tiles.length];
    case "echo":{
      const playing=b.play<b.sequence.length*.74;
      const now=Math.floor(b.play/.74);
      return [playing?"จำสัญญาณก่อนกดตาม":"กดซ้ำตามลำดับที่เห็น",
        playing?(context.echoSite??station.title??"จุดสัญญาณ")+"   ·   "+(b.play% .74<.58?signals[b.sequence[now]]:"–"):
        b.chosen.map(i=>signals[i]).join("  ")+"  "+Array(b.sequence.length-n).fill("·").join("  "),
        [...signals,"ดูอีกครั้ง"],b.sequence.length];
    }
    case "combination":return ["หมุนหน้าปัดตามลำดับ แล้วยืนยันทีละเลข",b.targets.join(" › ")+" · อยู่ที่ "+b.position,
      ["หมุนซ้าย","หมุนขวา","ยืนยัน"],b.targets.length];
    case "keypad":return [text(station,"keyCodeInstruction","กดรหัสจากเบาะแส แล้วกดยืนยัน"),(context.keypadHint??"รหัสที่ตรวจพบ")+"    /    "+b.code.padEnd(String(context.keypadCode??"").length||3,"_"),digitPad,String(context.keypadCode??"").length||3];
    case "pins":return [b.phaseIndex?"เลื่อนตัวปรับหรือสลักให้ตรงขีดทองของชุดนี้":"เลื่อนแต่ละสลักขึ้นหรือลงให้ตรงขีดทอง","แนวปรับ   /   "+b.goal.join("     "),
      b.pins.map((v,i)=>roman[i]+"   "+v+" / "+b.goal[i]),b.pins.length];
    case "tune":return [audit(station)?"หมุนคลื่นจนรับสัญญาณได้เต็ม แล้วล็อกช่อง":"หมุนคลื่นหาจุดที่สัญญาณเต็ม แล้วส่งหลักฐาน",freq(b.dial)+" MHz   ·   สัญญาณ "+Math.max(0,100-4*Math.abs(b.dial-b.signal))+"%",
      ["− 0.5","− 0.1","+ 0.1","+ 0.5",audit(station)?"ล็อกช่อง":b.phaseIndex?"รับยืนยัน":"ส่งเทป"],1];
    case "timing":return ["กดต่อวงจรเมื่อเข็มอยู่ในแถบสีทอง","หน้าสัมผัส "+(n+1)+"   /   "+b.targets.length,["ต่อวงจร"],b.targets.length];
    case "balance":return ["ปรับแรงดันให้พอดีก่อนดึงคันปลด","เกจ "+b.pressure+" bar    /    ต้องการ "+b.goal+" bar",
      ["ระบาย −2","อัด +3","ดึงคันปลด"],1];
  }
}
// A slow sweep leaves a half-second input window at the nominal tick rate.
const needle=b=>Math.round(100-Math.abs(100-b.phase));
export function stagedBoardView(station,context,b,session){
  const [instruction,readout,buttons,total]=optionsFor(station,context,b);
  const busy=b.wait>0||b.type==="echo"&&b.play<b.sequence.length*.74;
  const flow=b.type==="vent"?ventFlow(b):null;
  const count=flow?flow.length:b.type==="circuit"?(b.zone===null?0:b.turns.filter((t,i)=>t===b.goal[i]).length):b.type==="keypad"?b.code.length:
    b.type==="pins"?b.pins.filter((v,i)=>v===b.goal[i]).length:b.type==="register"?b.row:b.chosen.length;
  const marks=["combination","echo","keypad","timing","register"].includes(b.type)?[]:b.chosen.slice();
  // The legacy dorm projection stays byte-for-byte unchanged. New maps
  // opt into public presentation metadata (labels only, never answers).
  const presentation=station.projectTitle===false?{}:{title:station.title??b.id,...(context.siteLabel?{site:context.siteLabel}:{}),
    presentation:{variant:station.variant??"standard",matchStyle:station.matchStyle??"tags",
      ...(b.type==="circuit"?{zoneLabels:(context.zoneNames??["วงจรหลัก"]).slice()}:{}),
      ...(b.type==="register"?{registerTitles:station.registerTitles??["ทะเบียนต้นฉบับ","บัญชีเปรียบเทียบ"]}:{}),
      ...(b.type==="vent"?{ventLabels:station.ventLabels??["ทางเข้า","ทางออก"]}:{}),
      ...(b.type==="keypad"?{keypadHint:context.keypadHint??"รหัสที่ตรวจพบ"}:{})}};
  return {session,id:b.id,type:b.type,...presentation,step:b.step,phaseIndex:b.phaseIndex,phaseTotal:b.plan.length,phaseLabel:b.phaseLabel??(b.phaseIndex===b.plan.length-1&&station.finalPhaseLabel?station.finalPhaseLabel:station.phaseLabels?.[b.phaseIndex]??b.type),instruction,readout,buttons,total,count,marks,busy,
    ...(flow?{flow,inlet:b.inlet,outlet:b.outlet}:{}),
    ...(b.type==="combination"?{position:b.position,targets:b.targets.slice()}:{}),
    ...(b.type==="keypad"?{rooms:(context.keypadRooms??[]).slice(),code:b.code}:{}),
    ...(b.type==="echo"?{echoed:b.chosen.slice()}:{}),
    gestures:buttons.map((_,i)=>gestureMode(b.type,i,b.zone!=null,b.turns?.length||3)),
    feedback:b.feedback,errors:b.errors,...(b.type==="register"?{ledger:{source:{...b.ledger[b.row].source},records:b.ledger[b.row].records.map(r=>({...r}))}}:{}),...(b.type==="pins"?{pins:b.pins.slice(),goal:b.goal.slice()}:{}),
    ...(b.type==="circuit"&&b.zone!=null?{zone:b.zone,turns:b.turns.slice(),goal:b.goal.slice()}:{}),
    ...(b.type==="tune"?{dial:b.dial,strength:Math.max(0,100-4*Math.abs(b.dial-b.signal))}:{}),
    ...(b.type==="balance"?{pressure:b.pressure,goal:b.goal}:{}),
    ...(b.type==="timing"?{needle:needle(b),goal:b.targets[b.chosen.length]}:{}),
    ...(b.type==="echo"&&busy?{beat:Math.floor(b.play/.74),pulse:b.play%.74<.58?b.sequence[Math.floor(b.play/.74)]:-1}:{})};
}
export function advanceStagedBoard(b,dt){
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
export function pressStagedPhase(station,context,b,i,gesture){
  const view=stagedBoardView(station,context,b,0);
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
      if(b.options[i]!==b.order[n])return wrong(keyMatch(station)?"ดูทรงกุญแจกับเลขบนป้ายอีกครั้ง":audit(station)?"เครื่องหมายไม่ตรง ตรวจรูปและตัวอักษร":"ขั้วไม่ตรง ดูทั้งรูปและจำนวนโวลต์");
      b.chosen.push(i);return n+1===b.order.length;
    case "circuit":
      if(b.zone===null){b.zone=i;return false;}
      if(i===b.turns.length)return b.turns.every((t,i)=>t===b.goal[i])||wrong("ทิศของขั้วยังไม่ตรงกับผัง");
      b.turns[i]=(b.turns[i]+direction+4)%4;return false;
    case "register":
      if(i!==answerForLedger(b.ledger[b.row]))return wrong(text(station,"registerWrong","ลองตรวจชื่อและหมายเลขอีกครั้ง"));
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
        if(b.code===context.keypadCode&&typeof context.keypadCode==="string"&&/^\d{1,6}$/.test(context.keypadCode))return true;
        b.code="";return wrong(text(station,"keyCodeWrong","รหัสผิด กรุณาตรวจเบาะแส"));
      }
      if(i===9)b.code=b.code.slice(0,-1);
      else if(b.code.length<(String(context.keypadCode??"").length||3))b.code+=digitPad[i];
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



// Commit only after the host has accepted a real solved phase (or an
// explicitly authorized simulation/credit in the owning map adapter).
export function commitStagedPhase(station,b,slot){
 if(!b||b.finished||b.id!==station.id)return false;
 b.earned=(b.earned??b.phaseIndex)+1;
 if(slot!=null){const by=b.earnedBy??={};by[slot]=(by[slot]||0)+1;}
 let nextIndex=b.phaseIndex+1;while(b.linkGrants?.includes(nextIndex))nextIndex++;
 if(nextIndex<b.plan.length){
  Object.assign(b,initializeStagedPhase(station,{...b,phaseIndex:nextIndex},b.plan[nextIndex]));
  delete b.second;return false;
 }
 b.finished=true;return true;
}
export function applyStagedInput(station,context,b,i,gesture,slot){
 if(!b||b.finished||b.id!==station.id)return false;
 if(!pressStagedPhase(station,context,b,i,gesture))return false;
 return commitStagedPhase(station,b,slot);
}
