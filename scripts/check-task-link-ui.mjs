// Chromium component verification: original game DOM and CSS, production
// Task Link UI/gesture module, authoritative-view fixtures. This does not
// simulate host progression or claim a complete rendered multiplayer match.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {build} from "esbuild";
import path from "node:path";
const pw=await import(process.env.PLAYWRIGHT_MODULE||"playwright"),chromium=pw.chromium??pw.default.chromium;
const binary=process.env.CHROMIUM_BINARY_MODULE?(await import(process.env.CHROMIUM_BINARY_MODULE)).default:null;
const browser=await chromium.launch({executablePath:binary?await binary.executablePath():process.env.CHROMIUM_EXECUTABLE||undefined,args:binary?binary.args:["--no-sandbox"],headless:true});
const styles=await Promise.all(["style.css","work.css","ward.css"].map(x=>readFile("public/"+x,"utf8")));
const html=(await readFile("public/index.html","utf8")).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"").replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi,"")
 .replace("</head>",styles.map(style=>"<style>"+style+"</style>").join("")+"</head>");
const script=(await build({stdin:{contents:'import {createTaskLinkUI,createTaskLinkInputGuard} from "./task-link-ui.js";window.createTaskLinkUI=createTaskLinkUI;window.createTaskLinkInputGuard=createTaskLinkInputGuard;',resolveDir:path.resolve("src")},bundle:true,write:false,format:"iife"})).outputFiles[0].text;
const errors=[];
try{
 for(const [width,height] of [[568,320],[844,390],[1024,768],[390,844]]){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  p.on("pageerror",err=>errors.push(err.message));
  await p.setContent(html,{waitUntil:"domcontentloaded"});await p.addScriptTag({content:script});
  const result=await p.evaluate(()=>{
   const $=id=>document.getElementById(id);
   const check=(value,msg)=>{if(!value)throw Error(msg);};
   for(const id of ["home","entry","loading","panels","cinema","subtitle","box"]){if($(id))$(id).hidden=true;}
   $("hud").hidden=false;$("hud").classList.add("humanHud");
   for(const id of ["skill","use","torch","crouch","team"])$(id).hidden=false;
   const sent=[],notices=[],guard=window.createTaskLinkInputGuard(document);
   const ui=window.createTaskLinkUI(document,{send:p=>sent.push(p),labelOwner:id=>"เพื่อน"+id,location:s=>"ชั้น "+s.floor+" · "+s.room,floorLabel:f=>"ชั้น "+f,onNotice:n=>notices.push(n)});
   const source={id:"source",name:"ต่อไฟหลัก",room:"ห้องช่าง",floor:1,x:1,z:2,sourceReady:true,unlocked:true,supported:true,stage:0,maxUnits:4,progress:0,earned:0};
   const target={id:"target",name:"ซ่อมวงจร",room:"ห้อง 203",floor:2,x:8,z:-3,unlocked:true,supported:true,owner:1,stage:1,maxUnits:4,progress:.25,earned:1,ownEarned:1};
   const locked={...target,id:"locked",name:"ล็อกเนื้อเรื่อง",unlocked:false,reason:"ต้องคืนระบบไฟ"};
   const blocked={...target,id:"blocked",name:"โดนตัดสาย",lockedFor:19.4};
   const unsupported={...target,id:"unsupported",name:"นำส่งสิ่งของ",supported:false,reason:"ต้องนำส่งหลักฐานจริง"};
   const low={...target,id:"low",name:"งานน้อย",progress:.05},done={...target,id:"done",progress:1,done:true};
   const stations=[source,target,locked,blocked,unsupported,low,done];
   const engineer={enabled:true,actor:{job:"engineer",x:1,z:2},slot:0,hunter:false,dorm:false};
   ui.update({stations,links:[],cooldown:0},engineer);check(ui.toggle(),"source ready picker");
   const picker=$("taskLinkPicker"),row=picker.querySelector('[data-task-id="target"]');
   check(!picker.hidden&&!row.disabled&&!picker.querySelector(".taskLinkConfirm"),"one-tap destination");
   check(!picker.querySelector('[data-task-id="done"]')&&!picker.querySelector('[data-task-id="source"]'),"completed and source excluded");
   check(picker.querySelector(".taskLinkRow").dataset.taskId==="low","lowest progress first");
   check(picker.querySelector('[data-task-id="blocked"]').disabled&&picker.textContent.includes("20 วิ"),"blocked remaining");
   check(picker.querySelector('[data-task-id="unsupported"]').disabled&&picker.textContent.includes("หลักฐานจริง"),"unsupported reason");
   check(picker.querySelector('[data-task-id="locked"]').disabled,"locked reason");
   ui.update({stations:[source,{...target,stage:2,progress:.01},locked,blocked,unsupported,low,done],links:[]},engineer);
   check(row===picker.querySelector('[data-task-id="target"]')&&picker.querySelector(".taskLinkRow")===row,"existing row reordered by live progress");
   const r=picker.getBoundingClientRect(),a=$("actionGrid").getBoundingClientRect(),safe=r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
   check(safe,"picker stays inside viewport "+JSON.stringify({r:r.toJSON(),w:innerWidth,h:innerHeight}));
   check(!(r.x<a.right&&r.right>a.x&&r.y<a.bottom&&r.bottom>a.y),"picker does not cover right action grid");
   row.click();check(picker.hidden&&sent.length===1&&sent[0].action==="select"&&sent[0].targetId===target.id,"one tap submits only destination");
   ui.update({stations:stations.map(s=>({...s,sourceReady:false})),links:[],cooldown:0},engineer);
   check(ui.toggle()&&picker.textContent.includes("เครื่องที่คุณลงมือทำถัดไป"),"picker opens away from source");
   picker.querySelector('[data-task-id="target"]').click();
   check(sent.length===2&&sent[1].action==="select","remote selection");
   ui.update({stations,links:[],pendingTarget:target.id,cooldown:0},engineer);
   check(!$("taskLinkStatus").hidden&&$("taskLinkStatus").textContent.includes("รอเริ่มเครื่องต้นทาง"),"armed plan shows target");
   ui.toggle();check(sent.at(-1).action==="cancel","cancel pending selection");
   const link={id:"link-1",owner:0,source:{...source,progress:.5,earned:2},target:{...target,transferred:1,progress:.5,stage:2},progress:.5,applied:1,pending:0};
   ui.update({stations,links:[link],active:link,cooldown:0},engineer);
   check(!$("taskLinkStatus").hidden&&$("taskLinkStatus").textContent.includes("1/2"),"own link counts");
   ui.toggle();check(sent.at(-1).action==="cancel","cancel existing link");
   const helper={...engineer,slot:1,actor:{job:"runner"},workId:target.id};
   $("questPanel").hidden=false;$("questPanel").dataset.device="match";$("questPanel").dataset.devicePhase="select";$("hud").classList.add("questOpen");
   const pointerButton=document.createElement("button");pointerButton.textContent="ขั้วสาย";$("questChoices").append(pointerButton);
   pointerButton.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerId:7}));check(guard.busy,"gesture tracked");
   ui.update({links:[link]},{...helper,gestureBusy:true});
   const badge=$("questPanel").querySelector(".taskLinkAssist");
   check(badge.hidden,"initial badge does not move active drag");
   pointerButton.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,pointerId:7}));
   ui.update({links:[link]},helper);check(!badge.hidden&&badge.textContent.includes("ช่วย 1 ส่วน")&&badge.textContent.includes("50%"),"see assistance in active ward panel");
   const before=pointerButton.getBoundingClientRect();
   ui.update({links:[{...link,progress:1,applied:2,target:{...target,transferred:2,stage:3,progress:.75}}]},helper);
   const after=pointerButton.getBoundingClientRect();
   check(pointerButton.isConnected&&before.x===after.x&&before.y===after.y&&badge.textContent.includes("100%"),"assistance updates live without replacing or moving active choice");
   check(notices.some(t=>t.includes("ได้รับความช่วยเหลือ")),"receipt cue");
   ui.update({links:[],endedLinks:[{...link,applied:2,reason:"detached",remaining:3}]},helper);
   check(!badge.hidden&&badge.textContent.includes("ปลดสาย"),"detach status retained in ward");
   $("questPanel").hidden=true;$("hud").classList.remove("questOpen");$("dormWork").hidden=false;
   ui.update({links:[link]},{...helper,dorm:true});
   const dormBadge=$("workDesk").querySelector(".taskLinkAssist");
   check(!dormBadge.hidden&&dormBadge.textContent.includes("ช่วย 1 ส่วน"),"dorm minigame assistance");
   $("dormWork").hidden=true;ui.update({stations:[],links:[],cooldown:20,shock:5},engineer);
   check(!$("taskLinkShockWarning").hidden&&$("taskLinkShockWarning").textContent.includes("5 วิ"),"own shock countdown");
   check(!ui.toggle(),"shock cannot open selection");
   $("hud").classList.remove("humanHud");for(const id of ["team","torch","use"])$(id).hidden=true;
   for(const id of ["attack","ghostInteract","skill","perkAction","crouch"])$(id).hidden=false;
   const hunter={enabled:true,hunter:true,actor:{type:"warden",x:0,z:0},slot:8};
   ui.update({endpoints:[{id:"local",x:1,z:0,floor:1,canDetach:true}],shockNotices:[{x:99,z:99,floor:3,remaining:5}]},hunter);
   check(!$("taskLinkDetach").hidden&&!$("taskLinkDetach").disabled&&$("taskLinkHunterNotice").textContent.includes("ชั้น 3"),"hunter local cut control and static shock floor");
   const d=$("taskLinkDetach").getBoundingClientRect(),ag=$("actionGrid").getBoundingClientRect();
   check(d.bottom<=ag.top+1,"detach action independent of attack, crouch and skill grid "+JSON.stringify({d:d.toJSON(),ag:ag.toJSON()}));
   check(!picker.textContent.includes("ซ่อมวงจร"),"hunter no stale survivor destination in DOM");
   $("taskLinkDetach").click();
   check(sent.at(-1).action==="detach"&&sent.at(-1).endpointId==="local","only local endpoint ID sent");
   ui.update({detach:{endpointId:"local",progress:.5,remaining:.4},endpoints:[]},hunter);
   check($("taskLinkDetach").textContent.includes("50%"),"detach real progress");
   $("taskLinkDetach").click();check(sent.at(-1).action==="cancelDetach","cancel detachment");
   ui.update({endpoints:[{id:"remote",canDetach:false}],shockNotices:[]},hunter);
   check($("taskLinkDetach").hidden&&$("taskLinkHunterNotice").hidden,"remote endpoint and expired marker hidden");
   ui.reset();return {viewport:[innerWidth,innerHeight],sent:sent.length,notifications:notices.length,passed:true};
  });
  console.log("TASK_LINK_COMPONENT_PASS",JSON.stringify(result));assert.equal(result.passed,true);
  await p.close();
 }
 assert.deepEqual(errors,[]);
 console.log("TASK_LINK_UI_PASS 4 viewport sizes (DOM/CSS component, not a full game)");
}finally{await browser.close();}
