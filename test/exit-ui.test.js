import test from "node:test";
import assert from "node:assert/strict";
import {EXIT_SECONDS,exitRouteInfo,exitProgress,exitWorkView,exitStateText,createExitHUD} from "../src/exit-ui.js";
import {newGame} from "../src/game.js";
import {liveMapData} from "../src/live-minimap.js";
import {target} from "../src/dorm-quests.js";
import {hospitalEscapePlans} from "../src/hospital.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";

test("seven unique Thai opening actions and four quarter phases remain tied to raw host route IDs",()=>{
 const labels=new Set();
 for(const [map,ids] of [["dorm",["front","rear","fire"]],["hospital",[0,1,2,3]]]){
  for(const id of ids){
   const world={[map]:{},exitOpenings:{[id]:{elapsed:0,open:false,owner:0}},players:{0:{name:"คนที่หนึ่ง"}}};
   const player={exitPose:{id,elapsed:0,total:50}};
   const info=exitRouteInfo(world,id);assert(info);labels.add(info.action);
   assert.equal(info.steps.length,4);assert.equal(new Set(info.steps).size,4);
   for(const [elapsed,phase,percent] of [[0,0,0],[12.5,1,25],[24,1,48],[25,2,50],[37.5,3,75],[49.999,3,99]]){
    world.exitOpenings[id].elapsed=elapsed;
    const v=exitWorkView(world,player);assert.equal(v.phase,phase);assert.equal(v.percent,percent);assert.notEqual(v.seconds,50);assert.equal(v.step,info.steps[phase]);
   }
   assert.match(exitStateText(world,id),/คนที่หนึ่ง.*49 \/ 50/);
   world.exitOpenings[id]={elapsed:24,open:false,owner:null};assert.equal(exitWorkView(world,player),null);assert.match(exitStateText(world,id),/พักงาน.*24 \/ 50.*ทำต่อได้/);
   world.exitOpenings[id]={elapsed:50,open:true,owner:null};assert.equal(exitProgress(world,id).percent,100);assert.match(exitStateText(world,id),/เปิดแล้ว/);
   assert.equal(exitWorkView(world,player),null);
  }
 }
 assert.equal(labels.size,7);assert.equal(EXIT_SECONDS,50);
});
test("host progress is never accumulated in HUD, and eliminated/downed/spectator cannot retain overlay",()=>{
 const g={dorm:{},exitOpenings:{front:{elapsed:9,open:false,owner:0}}};
 const p={exitPose:{id:"front",elapsed:2}};assert.equal(exitWorkView(g,p).elapsed,9);
 for(let i=0;i<100;i++)assert.equal(exitWorkView(g,p).elapsed,9);
 for(const blocked of [{downed:{}},{eliminated:true},{hidden:1},{transit:{}},{escaped:true}])assert.equal(exitWorkView(g,{...p,...blocked}),null);
 g.result="won";assert.equal(exitWorkView(g,p),null);
 assert.equal(exitWorkView({dorm:{},exitOpenings:{}},p),null);
});
test("nonmodal cancellation control sends one request per pointer, keyboard fallback supported",()=>{
 const ids={};
 const doc={getElementById(id){return ids[id]??=( {id,hidden:true,textContent:"",value:0,attrs:{},getAttribute(key){return this.attrs[key]},setAttribute(key,v){this.attrs[key]=v},classList:{toggle(){}}});}};
 let cancels=0;
 const hud=createExitHUD(doc,()=>cancels++);
 const g={dorm:{},exitOpenings:{front:{elapsed:24,open:false,owner:0}}},p={exitPose:{id:"front"}};
 assert(hud.update(g,p));assert.equal(ids.exitElapsed.textContent,"24 / 50 วิ");assert.equal(ids.exitMeter.value,24);
 assert.match(ids.exitPercent.textContent,/48%/);assert.match(ids.exitPhase.textContent,/งัดกลอน/);
 const evt={pointerType:"touch",preventDefault(){}};ids.exitCancel.onpointerdown(evt);ids.exitCancel.onclick({detail:1});assert.equal(cancels,1);
 ids.exitCancel.onclick({detail:0});assert.equal(cancels,2);
 hud.hide();ids.exitCancel.onclick({detail:0});assert.equal(cancels,2);assert(ids.exitOpening.hidden);
});
test("minimaps retain opened exit marker for survivors, on the correct floor only, never exposing active exit to hunter",()=>{
 for(const map of ["dorm","hospital"]){
  const g=newGame([0,1,2],{map,dormV2:map==="dorm",questEnabled:true,ghostSlot:2});
  const p=g.players[0],h=g.ghost,id=map==="dorm"?"front":0;
  if(map==="dorm"){g.dorm.done.push("report","frontKey","front");g.dorm.power|=1;}
  else{completeCaseFixture(g.hospital);g.hospital.routeProgress[0]=hospitalEscapePlans(g.hospital)[0].prep.length;}
  const at=map==="dorm"?target(g,id):hospitalEscapePlans(g.hospital)[0].exit;
  g.exitOpenings[id]={elapsed:50,open:true,owner:null,point:{x:at.x,z:at.z,floor:at.floor}};
  Object.assign(p,{x:at.x,z:at.z,floor:at.floor});
  const visible=liveMapData(g,p,null);
  assert(visible.quest.some(q=>q.kind==="exit"&&q.exitOpen&&q.floor===p.floor));
  Object.assign(h,{x:at.x,z:at.z,floor:at.floor,active:true});
  assert(liveMapData(g,h,null).quest.every(q=>q.kind==="completion"));
  p.floor=map==="dorm"?2:11;
  if(p.floor!==at.floor)assert(!liveMapData(g,p,null).quest.some(q=>q.kind==="exit"&&q.exitOpen));
 }
});
