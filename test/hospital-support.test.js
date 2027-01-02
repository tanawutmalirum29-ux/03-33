import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {hospitalPlans,F1} from "../src/hospital-plan.js";
import {hospitalSupportAssignments,hospitalSupportUse} from "../src/hospital-support.js";
import {hospitalObjectiveInput} from "../src/hospital-bot.js";
import {caseChapter,currentTasks} from "../src/hospital.js";
import {addItem} from "../src/inventory.js";
const dt=.05;
function fixture(n=2){
 const g=newGame(Array.from({length:n},(_,i)=>i),{map:"hospital",questEnabled:true,ghostSlot:8,botSlots:[],spawnRandom:()=>.5});
 g.hospital.chapter=3;g.installed=2;
 return g;
}
const put=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor,bot:true});
function drive(g,p,slot,goals,until,max=500){
 for(let i=0;i<max&&!until();i++){
   p.bot=true;
   const goal=hospitalSupportAssignments(g,goals).get(String(slot));
   const input=hospitalObjectiveInput(g,slot,p,goal,dt);
   p.bot=false;step(g,{[slot]:input},dt);
 }
 assert(until(),"host never completed support");
}
test("idle medic collects finite medkit without automatic heal, preserves primary assignment and cannot consume it twice",()=>{
 const g=fixture(),p=g.players[0],worker=g.players[1],heal=hospitalPlans[F1].spots.find(q=>q.kind==="heal");
 p.job="medic";g.firstAid.points=["hospital:"+heal.id];
 const room=hospitalPlans[F1].rooms.find(r=>r.name==="ห้องยา")??hospitalPlans[F1].rooms.find(r=>r.style==="pharmacy");
 put(p,room.entry);p.lives=1;
 const main=currentTasks(g,worker)[0],primary=new Map([["1",main]]);put(worker,main);worker.bot=false;
 drive(g,p,0,primary,()=>g.hospital.used.includes(heal.id)||p.lives===2);
 assert.equal(p.lives,1);assert(p.items.some(i=>i.type==="medkit"));assert.equal(g.hospital.used.filter(id=>hospitalPlans[F1].spots.find(q=>q.id===id)?.kind==="heal").length,1);
 assert.equal(primary.get("1"),main);
 p.bot=true;const second=hospitalSupportAssignments(g,primary).get("0");
 assert.notEqual(second?.device,heal.id);
});
test("surplus ward is transferred by ordinary drop/pickup; unique item ID and donor's last ward preserved",()=>{
 const g=fixture(),p=g.players[0],r=g.players[1],at={x:0,z:0,floor:F1};
 put(p,at);put(r,{...at,x:2});
 p.items=[];r.items=[];const first=addItem(g,"ward",p),spare=addItem(g,"ward",p);
 const primary=new Map();
 for(let i=0;i<250&&!r.items.some(q=>q.type==="ward");i++){
   p.bot=r.bot=true;
   const goals=hospitalSupportAssignments(g,primary);
   const a=hospitalObjectiveInput(g,0,p,goals.get("0"),dt),b=hospitalObjectiveInput(g,1,r,goals.get("1"),dt);
   p.bot=r.bot=false;step(g,{0:a,1:b},dt);
 }
 assert.equal(p.items.filter(q=>q.type==="ward").length,1);
 assert.equal(r.items.filter(q=>q.type==="ward").length,1);
 const all=[...p.items,...r.items,...g.drops.map(q=>q.item)];
 for(const id of [first.id,spare.id])assert.equal(all.filter(i=>i.id===id).length,1);
});
test("only the actual room with a worker is illuminated, never toggled off or counted as quest progress",()=>{
 const g=fixture(),p=g.players[0],worker=g.players[1],t=caseChapter(g.hospital,3).find(q=>q.floor===F1&&hospitalPlans[F1].rooms.some(r=>r.name===q.name&&hospitalPlans[F1].doors.some(d=>d.roomCode===r.code)));
 const room=hospitalPlans[F1].rooms.find(r=>r.name===t.name);
 assert(room);put(p,room.entry);put(worker,t);worker.bot=false;
 const primary=new Map([["1",t]]);
 const log=g.hospital.log.length;
 drive(g,p,0,primary,()=>g.hospital.lights[room.code]===true);
 assert.equal(g.hospital.log.length,log);
 assert.equal(Object.values(g.hospital.lights).filter(Boolean).length,1);
 p.bot=true;const next=hospitalSupportAssignments(g,primary).get("0");
 assert.notEqual(next?.kind==="switch"?next.roomCode:null,room.code);
});
test("support opens a genuinely closed door while an assigned worker retains the station",()=>{
 const g=fixture(),p=g.players[0],worker=g.players[1],t=caseChapter(g.hospital,3).find(q=>q.floor===F1&&hospitalPlans[F1].rooms.some(r=>r.name===q.name&&hospitalPlans[F1].doors.some(d=>d.roomCode===r.code)));
 const room=hospitalPlans[F1].rooms.find(r=>r.name===t.name),door=hospitalPlans[F1].doors.find(d=>d.roomCode===room.code);
 assert(door);put(p,room.entry);put(worker,t);worker.bot=false;
 g.hospital.closed[door.id]=true;g.hospital.lights[room.code]=true;
 const primary=new Map([["1",t]]);
 drive(g,p,0,primary,()=>!g.hospital.closed[door.id]);
 assert.equal(primary.get("1"),t);assert.equal(g.hospital.log.length,0);
 p.bot=true;
 assert.notEqual(hospitalSupportAssignments(g,primary).get("0")?.device,door.id);
});
test("cross-chapter completion invalidates bot and support cache immediately without clock/cursor change",async()=>{
 const {hospitalBotAssignments}=await import("../src/hospital-bot.js");
 const {hospitalDependencyTasks,hospitalTaskId}=await import("../src/hospital.js");
 const slots=Array.from({length:8},(_,i)=>i),g=newGame(slots,{map:"hospital",questEnabled:true,ghostSlot:8,botSlots:slots,spawnRandom:()=>.5});
 const node=hospitalDependencyTasks(g.hospital).find(n=>n.chapter>0&&n.requires.length===0);
 assert(node);
 put(g.players[0],node.task);
 const first=hospitalBotAssignments(g);
 assert([...first.values()].some(q=>hospitalTaskId(g,q)===node.id));
 const oldChapter=g.hospital.chapter,oldDone=g.hospital.done.join(","),oldTime=g.elapsedPlay;
 // Direct graph log fixture: simulate the atomic completion event to isolate
 // cache invalidation from session removal and the periodic half-second tick.
 g.hospital.log.push([node.chapter,node.index]);
 const next=hospitalBotAssignments(g);
 assert.equal(g.hospital.chapter,oldChapter);assert.equal(g.hospital.done.join(","),oldDone);assert.equal(g.elapsedPlay,oldTime);
 assert(![...next.values()].some(q=>hospitalTaskId(g,q)===node.id));
 assert.notEqual(first,next);
});

test("idle Expert Full team previews an assigned route's next public prep without interacting or displacing support",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {arenaOptions}=await import("../src/arena-config.js");
 const {completePrereqFixture}=await import("./hospital-case-fixture.js");
 const {hospitalEscapePlans,hospitalCaseComplete}=await import("../src/hospital.js");
 const {hospitalClear}=await import("../src/hospital-plan.js");
 const {fullExitStaging}=await import("../src/hospital-support.js");
 const config={map:"hospital",mapScope:"full",survivorCount:8,hunterCount:2,survivorsLevel:"expert"};
 const g=createBotArena(arenaOptions(config),()=>.5),p=g.players[0],other=g.players[1],worker=g.players[2],h=g.hospital;
 completePrereqFixture(h,["hospital:chapter:9:0"]);assert(hospitalCaseComplete(h));
 const plan=hospitalEscapePlans(h)[2];assert(plan.prep[0].floor!==plan.prep[1].floor);
 put(p,plan.prep[1]);put(other,plan.prep[1]);put(worker,plan.prep[0]);
 const primary=new Map([["2",plan.prep[0]]]),entries=[["0",p],["1",other]],goals=new Map();
 fullExitStaging(g,primary,entries,goals);
 assert.equal(goals.size,1);
 const stage=goals.get("0");assert(stage&&stage.kind==="stageExit"&&stage.supportKey==="stageExit:2");
 assert(hospitalClear(stage.x,stage.z,stage.floor,g));assert.equal(hospitalSupportUse(g,p,stage,{}),null);
 const before={x:p.x,z:p.z,floor:p.floor};put(p,stage);g.ghost.active=false;g.partner.active=false;
 assert(!hospitalObjectiveInput(g,0,p,stage,.025).use,"waiting never starts a locked prep");put(p,before);
 assert.equal(h.routeProgress?.[2]??0,0);
 const existing={kind:"watch"};const preserved=new Map([["0",existing]]);
 fullExitStaging(g,primary,entries,preserved);
 assert.equal(preserved.get("0"),existing);assert.equal(preserved.get("1")?.kind,"stageExit");
 p.worldId=1;other.worldId=1;const echo=new Map();fullExitStaging(g,primary,entries,echo);assert.equal(echo.size,0);
 p.worldId=0;other.worldId=0;p.lives=1;other.lives=1;const fragile=new Map();fullExitStaging(g,primary,entries,fragile);assert.equal(fragile.size,0);
 p.lives=2;other.lives=2;h.routeProgress[2]=1;const stale=new Map();fullExitStaging(g,primary,entries,stale);assert.equal(stale.size,0);
 const lower=createBotArena(arenaOptions({...config,survivorsLevel:"hard"}),()=>.5);
 completePrereqFixture(lower.hospital,["hospital:chapter:9:0"]);
 const ignored=new Map();fullExitStaging(lower,primary,entries,ignored);assert.equal(ignored.size,0);
});
