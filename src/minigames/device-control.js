import {newVent,turnDuct,ventFlow,nextDuct} from "./pipe-grid.js";
import {turnDial,dialDirection} from "../quest-dial.js";

// Reusable checkpoint device protocol. All movement/selection state is host-owned;
// client intent uses the existing bounded quest:<nonce>:<action> wire format.
const visualModes={
 plumbing:"pipe",wire:"match","fuse-slot":"match",frequency:"dial",pressure:"dial",valve:"dial",direction:"dial",
 keypad:"keypad",file:"inspect",stamp:"inspect","camera-marker":"inspect",camera:"camera",
 drawer:"drawer",lever:"lever",lock:"lever",bell:"bell",switch:"switch",confirm:"switch",
};
export const DEVICE_MODES=Object.freeze({
 pipe:{select:"rotate",work:"flush",title:"ต่อท่อน้ำ",action:"กดค้าง ทดสอบการไหล"},
 match:{select:"socket",work:"secure",title:"ต่อเข้าขั้ว",action:"กดค้าง ยึดสายและทดสอบวงจร"},
 dial:{select:"dial-lock",work:"stabilize",title:"หมุนปรับ",action:"กดค้าง ทดสอบค่าที่ตั้ง"},
 keypad:{select:"enter",work:"verify",title:"กดหลักรหัส",action:"กดค้าง ตรวจสอบหลักรหัส"},
 inspect:{select:"inspect",work:"record",title:"เปิดตรวจ",action:"กดค้าง ตรวจและบันทึก"},
 camera:{select:"camera-lock",work:"save",title:"เลือกภาพ",action:"กดค้าง บันทึกเฟรมที่เลือก"},
 drawer:{select:"open",work:"search",title:"เปิดช่อง",action:"กดค้าง ตรวจภายในช่อง"},
 lever:{select:"pull",work:"seat",title:"ขยับกลไก",action:"กดค้าง ล็อกกลไกเข้าที่"},
 bell:{select:"ring",work:"listen",title:"กดกริ่ง",action:"กดค้าง ทดสอบสัญญาณกริ่ง"},
 switch:{select:"flip",work:"test",title:"สับสวิตช์",action:"กดค้าง ทดสอบสถานะ"},
});
export function modeFor(checkpoint){
 const mode=visualModes[checkpoint?.visual]||"switch";
 // Record-number documents use a labelled list, not a numeric keypad.
 return mode==="keypad"&&!checkpoint.options.every(o=>/^digit-\d$/.test(o.value))?"inspect":mode;
}
const directional=["north","east","south","west"],pressure=["low","medium","high"],focus=["focus-near","focus-mid","focus-far"];
export function orderedDeviceOptions(options){
 const rank=value=>directional.includes(value)?directional.indexOf(value):
  pressure.includes(value)?pressure.indexOf(value):
  focus.includes(value)?focus.indexOf(value):Number(value.match(/\d+$/)?.[0]??1000);
 return options.slice().sort((a,b)=>rank(a.value)-rank(b.value)||a.value.localeCompare(b.value));
}
export function newDeviceControl(checkpoint){
 const mode=modeFor(checkpoint),options=orderedDeviceOptions(checkpoint.options);
 if(mode==="pipe")return {mode,phase:"pipe",selected:null,lastAction:null,
   layout:newVent(n=>Math.floor(Math.random()*n),4),revision:0};
 return {mode,phase:mode==="match"?"source":mode==="dial"?"dial":mode==="camera"?"browse":"select",
   selected:null,lastAction:null,...(mode==="dial"?{position:Math.floor(options.length/2)}:{})};
}
export function deviceView(control,checkpoint){
 if(!control)return null;
 return {mode:control.mode,phase:control.phase,selected:control.selected,
   ...(control.phase==="pipe"?{inlet:control.layout.inlet,outlet:control.layout.outlet,
     buttons:control.layout.tiles.slice(),flow:ventFlow(control.layout),revision:control.revision}:{}),
   ...(control.mode==="dial"?{position:control.position}:{}),
   // The source is the labelled cable already stated in the visible clue.
   ...(control.mode==="match"?{source:checkpoint.options.find(o=>o.label===checkpoint.clueKey)?.value}:{}),
 };
}
const exists=(c,v)=>c.options.some(o=>o.value===v);
const suffix=(command,prefix)=>command.startsWith(prefix+"-")?command.slice(prefix.length+1):null;
// Result is one of ignore/changed/wrong/work. Wrong affects the current
// checkpoint only. Selection/movement cannot add work. A client never
// sends a position, timer, answer key or "completed" bit.
export function applyDeviceControl(control,c,command,t,min=.12){
 if(!control)return "ignore";
 if(control.lastAction!=null&&t-control.lastAction<min-1e-8)return "ignore";
 const mode=control.mode,rule=DEVICE_MODES[mode];
 if(control.phase==="work"){
  return command===rule.work+"-"+control.selected?"work":"ignore";
 }
 if(control.phase==="pipe"){
  const match=/^rotate-([0-8])-(cw|ccw)-(\d+)$/.exec(command);
  if(!match||match[3]!==String(control.revision))return "ignore";
  const i=Number(match[1]),board=control.layout;
  board.tiles[i]=turnDuct(board.tiles[i],match[2]==="cw"?1:-1);
  control.revision++;control.lastAction=t;
  if(ventFlow(board).length===9){control.selected=c.expected;control.phase="work";}
  return "changed";
 }
 if(control.phase==="source"){
  const v=suffix(command,"grab");
  if(!v||!exists(c,v))return "ignore";
  if(v!==c.expected)return "wrong";
  control.phase="select";control.lastAction=t;return "changed";
 }
 if(control.phase==="dial"){
  const options=orderedDeviceOptions(c.options);
  if(command==="dial-prev"||command==="dial-next"){
   const step=command==="dial-prev"?-1:1;
   control.position=turnDial(control.position,step,options.length);
   control.lastAction=t;return "changed";
  }
  if(command!=="dial-lock")return "ignore";
  const v=options[control.position]?.value;if(v!==c.expected)return "wrong";
  control.selected=v;control.phase="work";control.lastAction=t;return "changed";
 }
 if(control.phase==="browse"){
  const v=suffix(command,"browse");
  if(v&&exists(c,v)){control.selected=v;control.lastAction=t;return "changed";}
  if(command!=="camera-lock"||!control.selected)return "ignore";
  if(control.selected!==c.expected)return "wrong";
  control.phase="work";control.lastAction=t;return "changed";
 }
 if(control.phase==="select"){
  const v=suffix(command,rule.select);
  if(!v||!exists(c,v))return "ignore";
  if(v!==c.expected)return "wrong";
  control.selected=v;control.phase="work";control.lastAction=t;return "changed";
 }
 return "ignore";
}
// Bots use the same visible mode/phase and clues as humans. Their choices
// go through the same host device movement, selection and pulse checks.
export function deviceBotIntent(v,choice){
 const c=v.control,rule=DEVICE_MODES[c.mode];
 if(c.phase==="pipe")return "rotate-"+nextDuct(c)+"-cw-"+c.revision;
 if(c.phase==="source")return "grab-"+c.source;
 if(c.phase==="dial"){
  const options=orderedDeviceOptions(v.options),target=options.findIndex(o=>o.value===choice),n=options.length;
  if(target===c.position)return "dial-lock";
  return dialDirection(c.position,target,n)>0?"dial-next":"dial-prev";
 }
 if(c.phase==="browse")return c.selected===choice?"camera-lock":"browse-"+choice;
 if(c.phase==="work")return rule.work+"-"+c.selected;
 return rule.select+"-"+choice;
}
