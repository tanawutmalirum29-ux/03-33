import test from "node:test";import assert from "node:assert/strict";
import {newGame,stateFor} from "../src/game.js";
import {cameraControl,beginOsmanCapture,advanceOsmanWorld,osmanState,resetOsmanCooldown} from "../src/osman-world.js";
import {osmanCameraBearing,syncOsmanBearing} from "../src/osman-hud.js";
import {skillPresentation} from "../src/skill-ui.js";
import {createTeamUI} from "../src/team-ui.js";
import {beginDown,finishDown,tickRescue} from "../src/rescue.js";
const c={id:"c",x:0,z:-5,floor:3,yaw:0},self={type:"osman",x:0,z:0,floor:3};
test("camera compass points to closest same-floor camera and stops at usable pad, not a text panel",()=>{
 const status={cameras:[{...c,id:"far",x:50},{...c,id:"different",floor:2,x:0,z:0},c]};
 assert.equal(osmanCameraBearing(status,self,0),0);
 assert.equal(osmanCameraBearing(status,self,Math.PI/2),-Math.PI/2);
 assert.equal(osmanCameraBearing({...status,readyCamera:"c"},self,0),null);
 assert.equal(osmanCameraBearing(status,{...self,...cameraControl(c)},0),null);
 assert.equal(osmanCameraBearing({...status,inside:true},self,0),null);
 assert.equal(osmanCameraBearing({...status,capture:1},self,0),null);
 assert.equal(osmanCameraBearing(status,{...self,type:"warden"},0),null);
 assert.equal(skillPresentation({...self,recharge:9,skillLock:30}).seconds,9);
 assert.equal(skillPresentation({...self,osmanWorldRemaining:42,recharge:0}).seconds,42);
 assert(skillPresentation({...self,osmanWorldRemaining:42,recharge:0,worldId:1}).returnWorld);
});
test("SVG compass toggles real hidden attribute and keeps heading",()=>{
 const btn={dataset:{}},attrs=new Set(["hidden"]),arrow={style:{},toggleAttribute(k,on){on?attrs.add(k):attrs.delete(k);}};
 syncOsmanBearing(btn,arrow,Math.PI/2);assert(!attrs.has("hidden"));assert.equal(arrow.style.transform,`rotate(${Math.PI/2}rad)`);assert.equal(btn.dataset.cameraGuide,"true");
 syncOsmanBearing(btn,arrow,null);assert(attrs.has("hidden"));assert.equal(btn.dataset.cameraGuide,"false");
});
test("public roster exposes only vitals from both realms; positions and snapshot actors remain private",()=>{
 const g=newGame([0,1,2,3],{map:"hospital",ghostSlot:0,ghostType:"osman",secondGhost:{slot:3,type:"warden"},spawnRandom:()=>.5});
 const h=g.ghost,c=g.photoCameras[0];Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,skillLock:0});resetOsmanCooldown(g,h);
 assert(beginOsmanCapture(g,h,c.id));advanceOsmanWorld(g,1.5);const w=osmanState(g).world;
 const real=g.players[1];real.lives=1;real.hitSeq=2;real.worldId=w.id;
 real.downed={remaining:15.125,at:{x:99,z:50},helper:2,progress:1};
 w.echoes.get("1").hearts=0;w.echoes.get("1").downed=true;
 for(const slot of [0,1,2,3]){
  const v=stateFor(g,slot),r=v.osman.roster;
  assert.equal(r[1].lives,1);assert.deepEqual(r[1].photo,{hearts:0,downed:true});
  assert.equal(r[1].hitSeq,2);assert(!("hitSeq" in r[2]));
  assert.equal(r[1].downed,true);assert.equal(r[1].downRemaining,15.125);assert(!("downRemaining" in r[2]));
  assert.equal(r[2].photo.hearts,2);
  for(const row of Object.values(r)){
   assert(Object.keys(row).every(k=>["name","bot","lives","eliminated","escaped","downed","downRemaining","hitSeq","photo"].includes(k)));
   assert(Object.keys(row.photo).every(k=>["hearts","downed"].includes(k)));
  }
  if(slot!==1){assert(v.players[1].obscured);assert(!("x" in v.players[1]));assert(!("echoes" in v.osman));}
 }
 advanceOsmanWorld(g,w.expires-osmanState(g).clock);
 assert(!("roster" in stateFor(g,0).osman));
});
class El{
 constructor(tag="div"){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.className="";this.textContent="";this.style={setProperty(k,v){this[k]=v;}};this.classList={toggle:(n,v)=>{const set=new Set(this.className.split(" ").filter(Boolean));v?set.add(n):set.delete(n);this.className=[...set].join(" ");},remove(){},add(){}};}
 append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}}
 replaceChildren(...n){this.children=[];this.append(...n);}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k];}
 querySelectorAll(s){const match=n=>s.startsWith(".")?n.className.split(" ").includes(s.slice(1)):s==="button"?n.tag==="button":false;return this.children.flatMap(c=>[...(match(c)?[c]:[]),...c.querySelectorAll(s)]);}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
 closest(s){return this.className.split(" ").includes(s.slice(1))?this:this.parentElement?.closest(s)||null;}
}
test("roster keeps two compact adjacent rows, updates echo hearts/down state, restores one row after world closes",()=>{
 const original=globalThis.document,ids={};globalThis.document={createElement:t=>new El(t),getElementById:id=>ids[id]??=new El()};
 try{
  const team=createTeamUI(()=>{},()=>null,()=>{}),players={1:{name:"สาย",lives:2},2:{name:"มะลิ",lives:1,bot:true}};
  const game={players,ghost:{slot:0},team:{offers:{},callouts:{}}},status={portal:{worldId:1},roster:{1:{...players[1],photo:{hearts:2,downed:false}},2:{...players[2],photo:{hearts:1,downed:false}}}};
  team.refresh(game,1,true,0,status);const r=ids.playerRoster;
  assert.equal(r.dataset.photo,"true");assert.equal(r.children.length,2);
  assert.equal(r.children[0].children.length,2);
  assert.match(r.children[0].children[0].getAttribute("aria-label"),/โลกจริง.*2 หัวใจ/);
  assert.match(r.children[0].children[1].getAttribute("aria-label"),/โลกภาพถ่าย.*2 หัวใจ/);
  assert.equal(r.children[0].children[1].tag,"div");
  assert.equal(r.querySelectorAll(".rosterCopy").length,2);
  assert.equal(r.querySelectorAll(".rosterName").length,2);
  status.roster[2].photo.hearts=.5;team.refresh(game,1,true,.5,status);
  const [real,copy]=r.children[1].querySelectorAll(".rosterDisc");
  assert.equal(real.style["--blood-level"],"50%");assert.equal(copy.style["--blood-level"],"25%");
  assert.equal(copy.dataset.pose,"injured");
  status.roster[1].photo={hearts:0,downed:true};team.refresh(game,1,true,1,status);
  const fallen=r.children[0].children[1].querySelector(".rosterDisc");
  assert.equal(fallen.dataset.pose,"downed");assert.doesNotMatch(fallen.innerHTML,/#i-vital-wave/);
  assert.match(r.children[0].children[1].getAttribute("aria-label"),/0 หัวใจ.*ล้ม/);
  assert(r.children[0].children[1].className.includes("downedPlayer"));
  assert.match(r.children[0].children[0].getAttribute("aria-label"),/2 หัวใจ/);
  team.refresh(game,0,false,2,status);assert.equal(r.querySelectorAll(".rosterSanity").length,0);
  team.refresh(game,1,true,3,null);assert.equal(r.dataset.photo,"false");assert.equal(r.children.length,2);assert.equal(r.querySelectorAll(".photoRow").length,0);
 }finally{globalThis.document=original;}
});
test("the same survivor meter follows half-heart changes, collapse, rescue and escape",()=>{
 const original=globalThis.document,ids={};globalThis.document={createElement:t=>new El(t),getElementById:id=>ids[id]??=new El()};
 try{
  const ui=createTeamUI(()=>{},()=>null,()=>{}),p={name:"น้ำฝน",lives:2};
  const game={players:{1:p,2:{name:"เพลิน",lives:2,bot:true}},ghost:{slot:0},team:{offers:{}},teamSanity:{1:50}};
  for(const [lives,downed,level,pose] of [
   [2,false,"100%","standing"],[1.5,false,"75%","injured"],[1,false,"50%","injured"],
   [.5,false,"25%","injured"],[1,{remaining:50},"100%","downed"],[1,false,"50%","injured"],[2,false,"100%","standing"]
  ]){
   Object.assign(p,{lives,downed});ui.refresh(game,1,true);
   const row=ids.playerRoster.children[0],disc=row.querySelector(".rosterDisc");
   assert.equal(row.querySelector(".rosterName").textContent,p.name);
   assert.equal(row.querySelector(".rosterSanity").getAttribute("aria-valuenow"),"50");
   assert.equal(disc.style["--blood-level"],level);assert.equal(disc.dataset.pose,pose);
   assert(disc.innerHTML.includes("#i-vital-"+pose));assert.match(disc.innerHTML,/#i-vital-wave/);
   assert(row.getAttribute("aria-label").includes(lives+" หัวใจ"));
  }
  p.eliminated=true;ui.refresh(game,1,true);
  const dead=ids.playerRoster.children[0].querySelector(".rosterDisc");
  assert.equal(dead.dataset.pose,"dead");assert.equal(dead.style["--blood-level"],"0%");assert.doesNotMatch(dead.innerHTML,/#i-vital-wave/);
  p.escaped=true;ui.refresh(game,1,true);
  assert.equal(ids.playerRoster.children[0].querySelector(".rosterDisc").dataset.pose,"escaped");
 }finally{globalThis.document=original;}
});
test("downed meters use one 50-second scale for every down, update in place and restore hearts on rescue",()=>{
 const original=globalThis.document,ids={};globalThis.document={createElement:t=>new El(t),getElementById:id=>ids[id]??=new El()};
 try{
  const ui=createTeamUI(()=>{},()=>null,()=>{});
  const g=newGame([0,1,2],{ghostSlot:2,rescuePilot:true}),p=g.players[0];
  p.lives=1;
  const show=(viewer,expected)=>{
   ui.refresh(stateFor(g,viewer),viewer,true);
   const disc=ids.playerRoster.children[0].querySelector(".rosterDisc");
   assert.equal(disc.style["--blood-level"],expected);
   return disc;
  };
  for(const [duration,start,after] of [[50,"100%","89.5%"],[30,"60%","49.5%"],[20,"40%","29.5%"]]){
   assert(beginDown(g,p,{}));
   const disc=show(1,start);
   assert.equal(disc.dataset.pose,"downed");
   assert.equal(ids.playerRoster.children[0].getAttribute("aria-description"),"เหลือเวลาช่วย "+duration+" วินาที");
   tickRescue(g,5.25,()=>assert.fail("unexpected expiration"));
   assert.equal(show(1,after),disc);
   show(0,after);show(2,after);
   assert(finishDown(g,p));assert.equal(show(1,"50%").dataset.pose,"injured");
   assert.equal(ids.playerRoster.children[0].getAttribute("aria-description"),undefined);
  }
 }finally{globalThis.document=original;}
});
test("photo-world real timers drain without applying a rescue clock to the copy",()=>{
 const original=globalThis.document,ids={};globalThis.document={createElement:t=>new El(t),getElementById:id=>ids[id]??=new El()};
 try{
  const ui=createTeamUI(()=>{},()=>null,()=>{}),p={name:"มะลิ",lives:1,downed:true,downRemaining:20,photo:{hearts:1,downed:false}};
  const game={players:{1:{obscured:true}},ghost:{slot:0},osman:{portal:{worldId:1},roster:{1:p}}};
  ui.refresh(game,0,false);
  const [real,copy]=ids.playerRoster.querySelectorAll(".rosterDisc");
  assert.equal(real.style["--blood-level"],"40%");assert.equal(copy.style["--blood-level"],"50%");
  for(const [remaining,expected] of [[9.5,"19%"],[0,"0%"]]){
   p.downRemaining=remaining;ui.refresh(game,0,false);
   assert.equal(real.style["--blood-level"],expected);assert.equal(copy.style["--blood-level"],"50%");
  }
 }finally{globalThis.document=original;}
});
test("only the struck meter lights up, survives unrelated redraws, and resets for the next round",()=>{
 const original=globalThis.document,ids={};globalThis.document={createElement:t=>new El(t),getElementById:id=>ids[id]??=new El()};
 try{
  const ui=createTeamUI(()=>{},()=>null,()=>{}),a={name:"ก",lives:2},b={name:"ข",lives:1,hitSeq:1};
  const game={players:{0:a,1:b},ghost:{slot:2},team:{offers:{}}};
  const show=t=>{
   ui.refresh(game,0,true,t);
   return ids.playerRoster.querySelectorAll(".rosterVitals").map(v=>v.dataset.glow);
  };
  assert.deepEqual(show(0),[undefined,undefined]);
  a.lives=1.5;assert.deepEqual(show(100),["hit",undefined]);
  b.lives=2;assert.deepEqual(show(650),["hit",undefined]);
  assert.deepEqual(show(900),[undefined,undefined]);
  b.hitSeq++;assert.deepEqual(show(1100),[undefined,"hit"]);
  assert.deepEqual(show(1900),[undefined,undefined]);
  b.downed={remaining:30};assert.deepEqual(show(5100),[undefined,undefined]);
  ui.resetRoster();a.lives=1;b.hitSeq++;
  assert.deepEqual(show(5200),[undefined,undefined]);
 }finally{globalThis.document=original;}
});
test("a rescue rim pulses once per 10% crossing, including short downs, jitter and skipped frames",()=>{
 const original=globalThis.document,ids={};globalThis.document={createElement:t=>new El(t),getElementById:id=>ids[id]??=new El()};
 try{
  const ui=createTeamUI(()=>{},()=>null,()=>{}),p={name:"นัท",lives:1,downed:true,downRemaining:30};
  const game={players:{0:p},ghost:{slot:1},osman:{portal:{worldId:1},roster:{0:p}}};
  p.photo={hearts:2,downed:false};
  const show=(t,seconds)=>{
   p.downRemaining=seconds;ui.refresh(game,1,false,t);
   return ids.playerRoster.querySelectorAll(".rosterVitals").map(v=>v.dataset.glow);
  };
  const off=[undefined,undefined];
  assert.deepEqual(show(0,30),off);assert.deepEqual(show(100,29.9),off);
  assert.deepEqual(show(4999,25.001),off);assert.deepEqual(show(5000,25),["time",undefined]);
  p.photo.hearts=1;
  assert.deepEqual(show(5400,24.6),["time","hit"]);
  assert.deepEqual(show(5800,24.2),[undefined,"hit"]);
  assert.deepEqual(show(6500,25.001),off);assert.deepEqual(show(6700,24.9),off);
  assert.deepEqual(show(16000,14),["time",undefined]);assert.deepEqual(show(16800,13.2),off);
  assert.deepEqual(show(29000,1),["time",undefined]);
  p.downed=false;p.eliminated=true;p.lives=0;
  assert.deepEqual(show(30000,0),["time",undefined]);
  assert.deepEqual(show(30800,0),off);
 }finally{globalThis.document=original;}
});

test("a downed photograph keeps exactly the shutter bleed level when the real player bleeds or stands",()=>{
 const original=globalThis.document,ids={};globalThis.document={createElement:t=>new El(t),getElementById:id=>ids[id]??=new El()};
 try{
  const ui=createTeamUI(()=>{},()=>null,()=>{}),p={name:"มะลิ",lives:1,downed:true,downRemaining:17,photo:{hearts:1,downed:true,downRemaining:17}};
  const game={players:{1:{obscured:true}},ghost:{slot:0},osman:{portal:{worldId:1},roster:{1:p}}};
  ui.refresh(game,0,false);
  const [real,copy]=ids.playerRoster.querySelectorAll(".rosterDisc");
  assert.equal(real.style["--blood-level"],"34%");assert.equal(copy.style["--blood-level"],"34%");
  assert.equal(copy.dataset.pose,"downed");
  p.downRemaining=8;ui.refresh(game,0,false);
  assert.equal(real.style["--blood-level"],"16%");assert.equal(copy.style["--blood-level"],"34%");
  p.downed=false;delete p.downRemaining;ui.refresh(game,0,false);
  const [realAfter,copyAfter]=ids.playerRoster.querySelectorAll(".rosterDisc");
  assert.equal(realAfter.style["--blood-level"],"50%");assert.equal(copyAfter.style["--blood-level"],"34%");assert.equal(copyAfter.dataset.pose,"downed");
 }finally{globalThis.document=original;}
});
