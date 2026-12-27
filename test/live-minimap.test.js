import test from "node:test";
import assert from "node:assert/strict";
import { newGame,stateFor } from "../src/game.js";
import { liveMapData, floorProjection } from "../src/live-minimap.js";
import { F1 } from "../src/hospital-plan.js";
import { mission } from "../src/story.js";
import { dormMission, objectives, target } from "../src/dorm-quests.js";
import { publishQuestCompletion } from "../src/quest-completion.js";
import { desk, roomsOn } from "../src/floor.js";
function world(v2=true,dual=false){
 return newGame([0,1,2],{dormV2:v2,ghostSlot:1,secondGhost:dual?{slot:2,type:"doll"}:null,careers:{0:"runner"}});
}
test("V2 minimap projects only current-floor available public quest markers and own position",()=>{
 const g=world(),p=g.players[0];
 for(const floor of [1,2,3,4]){
  Object.assign(p,{x:-8,z:0,floor});
  const task=dormMission(g,p),m=liveMapData(g,p,task);
  assert.equal(m.floor,floor);assert.deepEqual(m.own,{x:-8,z:0});
  assert.ok(m.quest.every(q=>q.floor===floor));
  assert.ok(m.quest.every(q=>q.kind==="stairs"||objectives(g).includes(q.id)||["frontKey","fireKey","rearKey"].includes(q.id)));
  assert.deepEqual(m.echoes,[]);assert.deepEqual(m.crossFloor,[]);
  const projection=floorProjection(g,floor);assert.ok(projection.X(p.x)>=0&&projection.X(p.x)<=340);
 }
});
test("short search marks candidate wing rooms, not actual hidden fuse drawer; cross-floor target only gives stairs",()=>{
 const g=world(false),p=g.players[0],f=g.fuses.find(f=>!f.taken);
 p.floor=Math.floor(f.room/100);
 let m=liveMapData(g,p,mission(g,p));
 const wing=desk(f.room).wing,candidates=roomsOn(p.floor).filter(r=>r.wing===wing&&r.number!==210);
 assert.ok(m.quest.length>=candidates.length);
 assert.ok(m.quest.every(q=>q.search&&!q.selected));
 assert.ok(m.quest.every(q=>q.floor===p.floor));
 m=liveMapData(g,p,{target:"stairs"});
 assert.ok(m.quest.length&&m.quest.every(q=>q.kind==="stairs"&&q.floor===p.floor));
});
test("hunter sees only current-floor completed public objectives, not active targets, survivors, off-floor ally or drops",()=>{
 const g=world(true,true),primary=g.ghost,secondary=g.partner;
 Object.assign(primary,{x:-8,z:0,floor:1,active:true});
 Object.assign(secondary,{x:8,z:0,floor:2,active:true});
 publishQuestCompletion(g,{x:-11,z:13,floor:1});publishQuestCompletion(g,{x:11,z:13,floor:2});
 g.drops.push({x:-8,z:1,floor:1,item:{id:3,type:"key"}});
 for(const h of [primary,secondary]){
  const m=liveMapData(g,h,{id:"tools"});
  assert.ok(m.ghost);assert.equal(m.quest.length,1);
  assert.ok(m.quest.every(q=>q.kind==="completion"&&q.floor===h.floor));assert.deepEqual(m.drops,[]);assert.deepEqual(m.echoes,[]);
  assert.deepEqual(m.own,{x:h.x,z:h.z});
 }
});
test("time-limited listen current floor markers and cross-floor cue text preserve authorized scans; expiry and hidden actor suppress them",()=>{
 const g=world(true,true),h=g.partner;
 Object.assign(h,{x:8,z:0,floor:2,active:true,perk:"listen",listenTime:2,listenOrigin:{x:8,z:0,floor:2},listenMarks:[{x:9,z:0,floor:2,ttl:.8},{x:9,z:0,floor:3,ttl:.7},{x:1,z:1,floor:4,ttl:0}]});
 const m=liveMapData(g,h,{});
 assert.equal(m.echoes.length,1);assert.equal(m.echoes[0].floor,2);assert.equal(m.crossFloor.length,1);assert.equal(m.crossFloor[0].floor,3);
 assert.equal(m.pulse.remaining,2);
 h.listenTime=0;assert.deepEqual(liveMapData(g,h,{}).echoes,[]);
 h.listenTime=2;h.hidden=true;assert.deepEqual(liveMapData(g,h,{}).echoes,[]);
 h.hearts=0;assert.equal(liveMapData(g,h,{}),null);
});
test("blind cane authorized cross-floor ghost is described, never painted on wrong floor; cloak and expired echo suppress it",()=>{
 const g=world(true),p=g.players[0],h=g.ghost;
 Object.assign(p,{job:"blind",x:-8,z:0,floor:2,power:8.4,echo:{x:-8,z:0,floor:2}});
 Object.assign(h,{x:-8,z:0,floor:3,active:true,delay:0,hearts:4,type:"warden"});
 let m=liveMapData(g,p,dormMission(g,p));
 assert.ok(m.pulse);assert.deepEqual(m.echoes,[]);assert.equal(m.crossFloor.length,1);assert.equal(m.crossFloor[0].floor,3);
 h.floor=2;m=liveMapData(g,p,dormMission(g,p));assert.equal(m.echoes.length,1);assert.equal(m.echoes[0].kind,"cane");
 h.type="blackout";h.power=2;assert.deepEqual(liveMapData(g,p,dormMission(g,p)).echoes,[]);
 h.power=0;p.power=0;assert.deepEqual(liveMapData(g,p,dormMission(g,p)).echoes,[]);
});
test("classic panel/radio/exit on another floor show only legal stair guide, never fake current-floor station",()=>{
 const g=world(false),p=g.players[0];
 for(const [stage,target,floor] of [["search","panel",3],["pump","panel",2],["radio","radio",3],["fax","radio",2],["evidence","radio",2],["exit","exit",2]]){
  g.stage=stage;p.floor=floor;
  assert.ok(liveMapData(g,p,{target}).quest.some(q=>q.kind==="quest"&&q.floor===floor));
  p.floor=5-floor;
  const m=liveMapData(g,p,{target});assert.ok(m.quest.length&&m.quest.every(q=>q.kind==="stairs"&&q.floor===p.floor));
 }
});
test("shared ally cane reveals only its existing authorized timed signal, while no own pulse is drawn",()=>{
 const g=world(true),p=g.players[0],ally=g.players[2],h=g.ghost;
 Object.assign(p,{job:"runner",x:-8,z:0,floor:2,power:0});
 Object.assign(ally,{job:"blind",x:-8,z:0,floor:2,power:8.5,echo:{x:-8,z:0,floor:2}});
 Object.assign(h,{x:-8,z:1,floor:3,active:true,delay:0,hearts:4,type:"warden"});
 const m=liveMapData(g,p,dormMission(g,p));assert.equal(m.pulse,null);assert.equal(m.crossFloor.length,1);
 ally.power=4.9;assert.deepEqual(liveMapData(g,p,dormMission(g,p)).crossFloor,[]);
});

test("hospital minimap pins authored available work and anonymous completion on the current floor only",async()=>{
 const {hospitalQuestOverview}=await import("../src/hospital.js");
 const {B,F1,F2,ROOF}=await import("../src/hospital-plan.js");
 const {publishQuestCompletion}=await import("../src/quest-completion.js");
 const g=newGame([0,1,2],{map:"hospital",ghostSlot:2,questEnabled:true});
 const p=g.players[0],h=g.ghost;
 const available=hospitalQuestOverview(g).find(q=>q.status==="open"&&Number.isFinite(q.x));
 assert(available);p.floor=available.floor;p.x=available.x;p.z=available.z;
 const map=liveMapData(g,p,{id:available.id,target:available});
 assert(map.quest.some(q=>q.id===available.id&&q.selected));
 assert(map.quest.every(q=>q.floor===p.floor));
 for(const floor of [B,F1,F2,ROOF]){p.floor=floor;assert(liveMapData(g,p,{id:available.id,target:available}).quest.every(q=>q.floor===floor));}
 publishQuestCompletion(g,{floor:F1,x:0,z:0});h.floor=F1;
 const view=liveMapData(g,h,null);assert(view.quest.some(q=>q.kind==="completion"));assert(view.quest.every(q=>q.kind==="completion"&&q.floor===F1));
 h.floor=F2;assert.equal(liveMapData(g,h,null).quest.length,0);
});

test("both hunter map views show a same-floor teammate, including a cloaked ally, without sharing the pin with survivors",async()=>{
 const {hunterAllyPoint}=await import("../src/hunters.js");
 for(const map of ["dorm","hospital"]){
  const floor=map==="hospital"?F1:1;
  const g=newGame([0,1,2],{map,dormV2:map==="dorm",ghostSlot:1,ghostType:"blackout",secondGhost:{slot:2,type:"warden"}});
  Object.assign(g.ghost,{active:true,power:5,x:8,z:0,floor});
  Object.assign(g.partner,{active:true,x:-8,z:-2,floor});
  for(const [h,other] of [[g.ghost,g.partner],[g.partner,g.ghost]]){
   const snap=stateFor(g,h.slot),expected={x:other.x,z:other.z,floor};
   assert.deepEqual(liveMapData(g,h,{}).ally,expected);
   assert.deepEqual(liveMapData(snap,snap.ghost,{}).ally,expected);
   assert.equal(hunterAllyPoint(snap,snap.ghost,floor+1),null);
  }
  const human=stateFor(g,0);assert(!("allyMapPoint" in human.ghost));assert(!("x" in human.ghost));
  assert.equal(hunterAllyPoint(g,g.players[0]),null);
  for(const state of [{floor:floor+1},{floor,transit:{y:1}},{transit:null,hearts:0}]){
   Object.assign(g.ghost,state);
   assert.equal(liveMapData(g,g.partner,{}).ally,null);
   assert(!stateFor(g,2).partner.allyMapPoint);
  }
 }
});

test("all active dorm minimap pins including secondary audit stations have actual world marker sites",async()=>{
 const {dormQuestMarkerStations,available,names}=await import("../src/dorm-quests.js");
 const g=newGame([0,1,2,3,4,5,6,7,8],{map:"dorm",dormV2:true,ghostSlot:8});
 const p=g.players[0];g.dorm.done.push("roll","photo","footage");g.dorm.power=63;
 const markers=new Set(dormQuestMarkerStations());
 for(const floor of [1,2,3,4]){p.floor=floor;for(const q of liveMapData(g,p,dormMission(g,p)).quest.filter(q=>q.kind!=="stairs"))assert(markers.has(target(g,q.id)),q.id);}
 assert(names.filter(id=>available(g,id)).every(id=>markers.has(target(g,id))));
 assert([...markers].some(q=>q.id==="ป้อมยามหน้าหอ"));
});
test("hospital world orange stations exactly match survivor minimap and hide from both hunters",async()=>{
 const {hospitalWorldQuestPoints}=await import("../src/hospital-quest-markers.js");
 const {B,F1,F2,ROOF}=await import("../src/hospital-plan.js");
 const g=newGame([0,1,8,9],{map:"hospital",ghostSlot:8,secondGhost:{slot:9,type:"doll"},questEnabled:true});
 for(const floor of [B,F1,F2,ROOF]){
  const p=g.players[0];p.floor=floor;
  assert.deepEqual(hospitalWorldQuestPoints(g,p),liveMapData(g,p,null).quest.filter(q=>q.kind==="quest"||q.kind==="exit"));
 }
 assert.deepEqual(hospitalWorldQuestPoints(g,g.ghost),[]);
 assert.deepEqual(hospitalWorldQuestPoints(g,g.partner),[]);
});
