import test from "node:test";
import assert from "node:assert/strict";
import {minigameRegistry,minigameFamily} from "../src/minigames/registry.js";
import {questAttempt,questView,questBotRequest,tickQuestWork,questOverview} from "../src/quest-work.js";
import {newVent as oldVent} from "../src/dorm-vent.js";
import {newVent as neutralVent} from "../src/minigames/pipe-grid.js";
import {newDeviceControl as oldDevice} from "../src/hospital-quest-control.js";
import {newDeviceControl as neutralDevice} from "../src/minigames/device-control.js";

const checkpoints=minigameRegistry.checkpoint,boards=minigameRegistry.staged;

test("both minigame families expose every existing recipe/phase under map-neutral IDs",()=>{
 assert.equal(checkpoints.types.length,14);
 assert.equal(boards.types.length,14);assert.equal(boards.phases.length,14);
 assert.equal(minigameFamily("checkpoint","wires"),checkpoints);
 assert.equal(minigameFamily("staged","combination"),boards);
 assert.equal(minigameFamily("futureMap","wires"),null);
 assert.equal(minigameFamily("staged","missing"),null);
 assert.equal(oldVent,neutralVent);assert.equal(oldDevice,neutralDevice);
 for(const type of checkpoints.types){
  for(const profile of ["choice","device"]){
   const spec={id:"future:"+type,type,title:"สถานีทดสอบ "+type,seconds:20,verificationTier:2,minigameProfile:profile};
   const recipe=checkpoints.create(spec);
   assert.equal(recipe.length,checkpoints.plannedSteps(spec),type+" "+profile);
   assert(recipe.every(c=>c.options.some(o=>o.value===c.expected)&&c.prompt&&c.visual&&c.clueKey));
  }
 }
 for(const type of boards.types){
  const station={id:"future:"+type,type,title:"สถานีทดสอบ "+type,site:"โรงงาน"};
  const board=boards.create(station);
  assert.equal(board.plan.length,boards.plan(station).length);
  const view=boards.view(station,{spares:1,zoneNames:["ระบบหลัก"],keypadCode:"123",keypadHint:"ป้ายหมายเลข",siteLabel:"ห้องเครื่อง"},board,1);
  assert.equal(view.title,station.title);assert.equal(view.site,"ห้องเครื่อง");assert(view.buttons.length>0);
 }
});

test("future non-hospital host can use full device-control checkpoint with authored title/copy and no time bypass",()=>{
 const spec={id:"observatory:instrument",type:"documents",title:"ตรวจสมุดบันทึกดาว",seconds:3,
  minigameProfile:"device",minigameCopy:{"ตรวจหมายเลขรายการกับทะเบียน":"เทียบหมายเลขตัวอย่างดาว"},x:0,z:0,floor:99,checkSight:false};
 const p={job:"runner",floor:99,x:0,z:0,lives:2},q={...p};
 const game={map:"observatory",questEnabled:true,players:{0:p,1:q}};
 assert.equal(questAttempt(game,p,spec),false);
 let v=questView(game,p);assert.equal(v.title,spec.title);assert(v.control);assert.equal(v.owner,"0");
 assert.equal(questView(game,q),null);
 assert.equal(questAttempt(game,q,spec,true),false,"station occupied by real owner");
 const initial=v.stage;
 assert.equal(questAttempt(game,p,spec,"quest:wrongnonce:file-a"),false);
 assert.equal(questAttempt(game,q,spec,"quest:"+v.nonce+":file-a"),false);
 assert.equal(questView(game,p).stage,initial);
 // Use the real host bot intent (visible clue -> physical input) and bounded
 // pulse clock. No answer injection, direct phase completion, or client time.
 let done=false,ticks=0;
 while(!done&&ticks++<200){
  const cmd=questBotRequest(game,p);if(cmd)done=questAttempt(game,p,spec,cmd);
  tickQuestWork(game,.25);
 }
 assert(done,"real minigame must finish on new map");
 assert.equal(questView(game,p),null);
 assert.equal(questOverview(game,[{...spec,status:"done"}])[0].status,"done");
 assert.equal(questAttempt(game,q,spec,true),false,"cannot replay completed work");
});

test("location text replacement never alters mechanics, answer ID or evidence",()=>{
 const spec={type:"documents",seconds:20,minigameProfile:"device"};
 const withRandom=fn=>{const old=Math.random;Math.random=()=>.19;try{return fn();}finally{Math.random=old;}};
 const plain=withRandom(()=>checkpoints.create(spec));
 const custom=withRandom(()=>checkpoints.create({...spec,minigameCopy:{"ตรวจหมายเลขรายการกับทะเบียน":"เทียบเลขบันทึกดาว","เลขกำกับในทะเบียน: ":"เลขชุดตัวอย่าง: "}}));
 assert.equal(plain.length,custom.length);
 for(let n=0;n<plain.length;n++){
  const {prompt,clue,...a}=plain[n],{prompt:_p,clue:_c,...b}=custom[n];
  assert.deepEqual(a,b);
 }
 assert(custom.some(c=>c.prompt==="เทียบเลขบันทึกดาว"&&c.clue.startsWith("เลขชุดตัวอย่าง: ")&&c.clue.endsWith(c.clueKey)));
});

test("future station can reuse staged matching + pins and show arbitrary authored title, location and parts",()=>{
 const station={id:"factory:coolant",type:"match",title:"ต่อชุดระบายความร้อน",plan:["match","pins"],
  phaseLabels:["จับคู่ชิ้นส่วน","ยึดแกน"],matchOptions:["A · ชุดเย็น","B · ชุดร้อน","C · ท่อหลัก","D · ท่อสำรอง"]};
 const ctx={siteLabel:"โรงงาน · ห้องเครื่อง 3"},b=boards.create(station);
 let view=boards.view(station,ctx,b,17);assert.equal(view.title,station.title);assert.equal(view.site,ctx.siteLabel);
 assert.equal(view.phaseLabel,"จับคู่ชิ้นส่วน");
 const wrongStation={...station,id:"factory:other"};
 const before=JSON.stringify(b);
 assert.equal(boards.apply(wrongStation,ctx,b,0,{kind:"dock"},"0"),false);
 assert.equal(boards.apply(station,ctx,b,0,{kind:"turn",direction:55},"0"),false);
 assert.equal(JSON.stringify(b),before);
 while(b.phaseIndex===0){
  view=boards.view(station,ctx,b,17);
  const expected=view.readout.replace("หัวเสียบ ","");
  const index=view.buttons.indexOf(expected);
  assert(index>=0);assert.equal(boards.apply(station,ctx,b,index,{kind:"dock"},"0"),false);
 }
 assert.equal(b.earned,1);assert.equal(b.earnedBy["0"],1);
 view=boards.view(station,ctx,b,17);assert.equal(view.phaseLabel,"ยึดแกน");
 for(let i=0;i<view.pins.length;i++){
  while(!b.finished&&b.pins[i]!==b.goal[i])boards.apply(station,ctx,b,i,{kind:"lift",direction:1},"1");
 }
 assert.equal(b.finished,true);assert.equal(b.earned,2);assert.deepEqual(b.earnedBy,{"0":1,"1":1});
 assert.equal(boards.apply(station,ctx,b,0,undefined,"0"),false);
});

test("future keypad takes only the host's authored code and shows a new clue, never the private answer",()=>{
 const station={id:"school:locker",type:"keypad",title:"ตู้สมุดทะเบียน",plan:["keypad"]};
 const ctx={keypadCode:"4271",keypadHint:"เทียบเบาะแสจากป้ายห้องเรียน",keypadRooms:[]};
 const b=boards.create(station),view=boards.view(station,ctx,b,1);
 assert.equal(view.title,station.title);assert.equal(view.total,4);
 assert(!JSON.stringify(view).includes(ctx.keypadCode));
 for(const i of [0,1,2,3])assert.equal(boards.apply(station,ctx,b,i,undefined,0),false);
 assert.equal(boards.apply(station,ctx,b,11,undefined,0),false);
 assert.equal(b.errors,1);assert.equal(b.code,"");
 boards.advance(b,.7);
 for(const digit of ctx.keypadCode){const v=boards.view(station,ctx,b,1);boards.apply(station,ctx,b,v.buttons.indexOf(digit),undefined,0);}
 assert.equal(boards.apply(station,ctx,b,11,undefined,0),true);
 assert(b.finished);
});

test("future narrative board uses its own evidence, not the dorm story",()=>{
 const station={id:"library:security",type:"frames",title:"เรียงภาพหอสมุด",plan:["frames"],
  frameStreams:[["10:00 เปิดห้อง","10:02 คืนหนังสือ","10:04 เปิดระบบสัญญาณ"]],frameLabels:["กล้องหอสมุด"]};
 const b=boards.create(station),ctx={siteLabel:"หอสมุด"},seen=[];
 for(let i=0;i<3;i++){const v=boards.view(station,ctx,b,3);assert.equal(v.readout,"กล้องหอสมุด");
  const option=v.buttons.findIndex(text=>text.startsWith(["10:00","10:02","10:04"][i]));assert(option>=0);
  seen.push(v.buttons[option]);assert.equal(boards.apply(station,ctx,b,option,{kind:"dock"},0),i===2);
 }
 assert.equal(b.finished,true);assert(seen.every(s=>!s.includes("เมย์")));
});
