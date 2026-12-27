import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,removePlayer,stateFor,RULES} from "../src/game.js";
import {actionAt} from "../src/story.js";
import {questView,questBotRequest} from "../src/quest-work.js";
import {hospitalTaskId,hospitalDependencyTasks,chapters,hospitalCaseComplete,hospitalEscapePlans,MINIMUM_ESCAPE_SECONDS,escapeTasks} from "../src/hospital.js";
import {hospitalPlans,F1,F2,B,ROOF,hospitalClear} from "../src/hospital-plan.js";
import {applyTeamMessage} from "../src/team-play.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {GUARD_DASH} from "../src/abilities.js";
import {addItem,wardCount} from "../src/inventory.js";
import {exitOpeningState,exitIsOpen,EXIT_OPEN_SECONDS} from "../src/exit-opening.js";
const dt=.05;
const idle=(extra={})=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,...extra});
const put=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const tick=(g,controls={})=>step(g,Object.fromEntries([...Object.keys(g.players),...([g.ghost,g.partner].filter(q=>q?.slot!=null).map(q=>String(q.slot)))].map(slot=>[slot,idle(controls[slot]??{})])),dt);
const advance=(g,seconds)=>{for(let i=0;i<Math.ceil(seconds/dt)&&!g.result;i++)tick(g);};
const node=(g,c,i)=>hospitalDependencyTasks(g.hospital).find(n=>n.chapter===c&&n.index===i).task;
function solveAt(g,slot,q){
 const p=g.players[slot];put(p,q);tick(g,{[slot]:{use:true}});
 assert.equal(questView(g,p)?.id,hospitalTaskId(g,q),JSON.stringify({q,action:actionAt(g,p)}));
 for(let i=0;i<1800&&questView(g,p);i++)tick(g,{[slot]:{use:questBotRequest(g,p)}});
 assert.equal(questView(g,p),null);
}
const setup=(slots=[0,1],extra={})=>newGame(slots,{map:"hospital",questEnabled:true,ghostSlot:8,spawnRandom:()=>.5,...extra});
// A completed graph fixture isolates independent route arbitration. Real
// host minigame preparations and the opening clocks run normally afterward.
test("simultaneous prepared exits open independently and settle only after each survivor actually uses an exit",()=>{
 const g=setup(),h=g.hospital;completeCaseFixture(h);g.installed=2;
 assert(hospitalCaseComplete(h));
 const a=g.players[0],b=g.players[1],plans=hospitalEscapePlans(h);
 for(const [slot,route] of [[0,0],[1,3]])for(const q of plans[route].prep)solveAt(g,slot,q);
 put(a,plans[0].exit);put(b,plans[3].exit);
 tick(g,{0:{use:true},1:{use:true}});
 assert.equal(exitOpeningState(g,0).owner,0);assert.equal(exitOpeningState(g,3).owner,1);
 advance(g,EXIT_OPEN_SECONDS-.1);assert(!exitIsOpen(g,0)&&!exitIsOpen(g,3));assert.equal(g.result,"");
 advance(g,.2);assert(exitIsOpen(g,0)&&exitIsOpen(g,3));assert.equal(g.result,"");
 assert.equal(actionAt(g,a).kind,"leaveSite");assert.equal(actionAt(g,b).kind,"leaveSite");
 tick(g,{0:{use:true}});assert.equal(g.result,"");assert.deepEqual(h.escapedSlots,[0]);assert.equal(h.escapedRoute,0);
 tick(g,{0:{use:true},1:{use:true}});
 assert.equal(g.result,"won");assert.deepEqual(h.escapedSlots,[0,1]);assert.equal(g.players[1].escapeRoute,3);
 const before=JSON.stringify(h);
 for(let i=0;i<5;i++)tick(g,{1:{use:true}});
 assert.equal(JSON.stringify(h),before);assert.equal(stateFor(g,1).hospital.escapedRoute,0);
});
// Real fuse acquired from physical quest checkpoint, then co-rider controls,
// forged drops and disconnect are validated against the host car clock.
test("disconnect inside a shared moving lift releases the exact quest item at its legal origin, never in the shaft",()=>{
 const g=setup([0,1,2]),a=g.players[0],b=g.players[1],c=g.players[2],h=g.hospital;
 solveAt(g,0,node(g,0,1));solveAt(g,0,node(g,1,0));
 const item=a.items.find(q=>q.type==="fuse");assert(item);
 // Restore electricity via a fixture state only for testing lift travel
 // with an in-hand quest item, a combination possible after other carriers.
 g.installed=2;
 const q={...hospitalPlans[F1].ports.find(q=>q.kind==="lift"),floor:F1};put(a,q);put(b,q);put(c,q);
 tick(g,{0:{use:true}});advance(g,1);
 put(a,{...q,z:24.7});put(b,{...q,x:q.x+.8,z:25.6});
 tick(g,{0:{use:"lift:"+ROOF},1:{use:"lift:"+ROOF}});
 assert(a.transit&&b.transit);assert(!c.transit);
 const origin={...a.transit.origin};
 advance(g,2);assert(a.transit&&b.transit);
 const forged=sanitizeRemoteInput(idle({drop:item.id,use:"lift:"+B,ward:true,skill:true,attack:true}));
 tick(g,{0:forged});
 assert(a.items.includes(item));assert(!g.drops.some(d=>d.item.id===item.id));
 removePlayer(g,0);
 const drops=g.drops.filter(d=>d.item.id===item.id);assert.equal(drops.length,1);
 const d=drops[0];assert.equal(d.item,item);assert.equal(d.floor,origin.floor);assert(hospitalClear(d.x,d.z,d.floor,g));
  tick(g,{0:{use:true,drop:item.id}});assert(!g.players[0]);assert(g.drops.some(q=>q.item.id===item.id));
 put(c,d);tick(g,{2:{pitch:-1,use:item.id}});
 assert(c.items.includes(item));assert(!g.drops.some(q=>q.item.id===item.id));
 advance(g,12);assert.equal(b.floor,ROOF);assert(!b.transit);assert(hospitalClear(b.x,b.z,b.floor,g));
 assert.equal(h.liftTrips[q.id],undefined);
});
test("an actual hunter strike interrupts route work; prior checkpoint survives and stale nonce cannot drive teammate takeover",async()=>{
 const {attackYaw}=await import("../src/ghost-combat.js"),{sight}=await import("../src/floor.js");
 // This handoff needs the victim to survive a one-heart hit. A random
 // Hope Extinguished roll after completing the case takes both hearts.
 const g=setup([0,1],{secondGhost:{slot:9,type:"doll",perk:"silent"}}),h=g.hospital,a=g.players[0],b=g.players[1];
 completeCaseFixture(h);g.installed=2;
 const target=hospitalEscapePlans(h)[3].prep[0],id=hospitalTaskId(g,target);
 put(a,target);tick(g,{0:{use:true}});
 assert.equal(questView(g,a)?.id,id);
 for(let i=0;i<1000&&questView(g,a)?.stage===0;i++)tick(g,{0:{use:questBotRequest(g,a)}});
 const earned=questView(g,a);assert(earned?.stage>=1);
 const stale="quest:"+earned.nonce+":"+earned.options[0].value;
 const hunter=g.partner;let at;
 for(let i=0;i<32;i++){const angle=i*Math.PI/16,q={x:a.x+Math.cos(angle)*1.15,z:a.z+Math.sin(angle)*1.15,floor:a.floor};if(hospitalClear(q.x,q.z,q.floor,g)&&sight(q,a,g)){at=q;break;}}
 assert(at);put(hunter,at);hunter.active=true;hunter.delay=0;
 const yaw=attackYaw(hunter,a)-Math.PI;
 tick(g,{9:{yaw,attack:true}});
 for(let i=0;i<13&&a.lives===2;i++)tick(g,{9:{yaw}});
 assert.equal(a.lives,1);assert.equal(questView(g,a),null);assert.equal(h.routeProgress[3]||0,0);
 put(a,{x:0,z:0,floor:F1});put(b,target);
 tick(g,{1:{use:stale}});assert.equal(questView(g,b),null);
 tick(g,{1:{use:true}});const fresh=questView(g,b);assert.equal(fresh.stage,earned.stage);assert.notEqual(fresh.nonce,earned.nonce);
 tick(g,{1:{use:stale},0:{use:stale}});
 assert.equal(questView(g,b).stage,earned.stage);
 for(let i=0;i<1800&&questView(g,b);i++)tick(g,{1:{use:questBotRequest(g,b)}});
 assert.equal(h.routeProgress[3],1);assert.equal(questView(g,b),null);assert.equal(g.result,"");
});
test("confirmed disconnect from actual bed/car/closet concealment drops unique acquired fuse in a clear recoverable spot",()=>{
 for(const kind of ["bed","car","shelf"]){
  const g=setup([0,1]),a=g.players[0],b=g.players[1];solveAt(g,0,node(g,0,1));solveAt(g,0,node(g,1,0));
  const item=a.items.find(q=>q.type==="fuse");assert(item);
  const q=Object.values(hospitalPlans).flatMap(plan=>plan.spots).find(q=>q.kind==="hide"&&q.shelter?.kind===kind);
  put(a,q);tick(g,{0:{use:true}});assert.equal(a.hospitalHide?.phase,"enter",kind);
  advance(g,a.hospitalHide.duration+.05);assert.equal(a.hospitalHide.phase,"hidden");
  tick(g,{0:{drop:item.id,ward:true,skill:true,use:999}});assert(a.items.includes(item));
  assert.deepEqual(stateFor(g,8).players[0],{hidden:true});
  removePlayer(g,0);
  const d=g.drops.filter(q=>q.item.id===item.id);assert.equal(d.length,1);assert(hospitalClear(d[0].x,d[0].z,d[0].floor,g));
  put(b,d[0]);tick(g,{1:{pitch:-1,use:item.id}});assert(b.items.includes(item),kind);assert(!g.drops.some(q=>q.item.id===item.id));
 }
});
test("both hospital hunter slots receive only aimed real ward or guard hits, with passive/protection rules intact",()=>{
 for(const [type,perk,mult] of [["warden",null,1],["doll","lightborn",.36],["blackout",null,1]]){
  for(const kind of ["ward","guard"])for(const targetSlot of [8,9]){
   const g=setup([0,1],{careers:{0:"guard"},secondGhost:{slot:9,type,perk}}),p=g.players[0],k=targetSlot===8?g.ghost:g.partner,h=targetSlot===8?g.partner:g.ghost;
   g.installed=2;
   put(p,{x:0,z:0,floor:F1});Object.assign(p,{yaw:0});
   put(k,{x:0,z:-2,floor:F1});Object.assign(k,{active:true,delay:0,type,perk});
   put(h,{x:0,z:-2,floor:F2});Object.assign(h,{active:true,delay:0});
   const wards=wardCount(p);
   tick(g,{0:{[kind==="ward"?"ward":"skill"]:true}});
   for(let i=0;i<16&&!k.stun;i++)tick(g);
   assert(kind==="ward"?p.wardHit:p.guardHit,JSON.stringify({type,kind,p:{x:p.x,z:p.z,hit:p.guardHit},k:k.stun}));
   const duration=(kind==="ward"?RULES.wardTime:GUARD_DASH.stun)*mult;
   assert(k.stun>=duration-dt-1e-9&&k.stun<=duration+1e-9);assert.equal(h.stun,0);
   assert.equal(wardCount(p),wards-(kind==="ward"?1:0));
   if(kind==="guard")assert.equal(p.guardUses,1);
  }
 }
 for(const protection of ["golden","cloak","dash"]){
  const g=setup([0,1],{careers:{0:"guard"},secondGhost:{slot:9,type:protection==="cloak"?"blackout":"warden"}}),p=g.players[0],k=g.partner;
  put(p,{x:0,z:0,floor:F1});put(k,{x:0,z:-2,floor:F1});Object.assign(k,{active:true,delay:0});
  if(protection==="golden")k.goldTime=5;
  if(protection==="cloak")k.power=5;
  if(protection==="dash")k.dash={phase:"travel",remaining:7,yaw:0,travelled:0};
  tick(g,{0:{skill:true}});
  for(let i=0;i<15;i++)tick(g);
  assert.equal(k.stun,0);assert(!p.guardHit);
 }
});
test("fourth potential down kills the route worker immediately, releases the real inventory and lets a survivor finish",async()=>{
 const {attackYaw}=await import("../src/ghost-combat.js"),{sight}=await import("../src/floor.js");
 const g=setup([0,1],{rescuePilot:true}),h=g.hospital,a=g.players[0],b=g.players[1];
 completeCaseFixture(h);g.installed=2;
 const route=hospitalEscapePlans(h)[2],q=route.prep[0];
 // Prior three rescues are a fixture to isolate the fourth fatal blow;
 // the blow itself is normal host melee, not direct elimination.
 Object.assign(a,{lives:1,hits:1,downCount:3,rescuesReceived:3,shield:0});
 const carried=a.items.map(i=>({id:i.id,type:i.type}));
 put(a,q);tick(g,{0:{use:true}});assert(questView(g,a));
 for(let i=0;i<1000&&questView(g,a)?.stage===0;i++)tick(g,{0:{use:questBotRequest(g,a)}});
 const old=questView(g,a);assert(old?.stage>=1);
 const hunter=g.ghost;let at;
 for(let i=0;i<32;i++){const angle=i*Math.PI/16,v={x:a.x+Math.cos(angle)*1.1,z:a.z+Math.sin(angle)*1.1,floor:a.floor};if(hospitalClear(v.x,v.z,v.floor,g)&&sight(v,a,g)){at=v;break;}}
 assert(at);put(hunter,at);hunter.active=true;hunter.delay=0;
 const yaw=attackYaw(hunter,a)-Math.PI;
 tick(g,{8:{yaw,attack:true}});
 for(let i=0;i<20&&!a.eliminated;i++)tick(g,{8:{yaw}});
 assert(a.eliminated);assert(!a.downed);assert.equal(a.downCount,3);assert.equal(questView(g,a),null);assert.equal(g.result,"");
 for(const {id,type} of carried){const found=g.drops.filter(d=>d.item.id===id);if(type==="light"){assert.equal(found.length,0,"single-life torch is destroyed on elimination by the live global rule");continue;}assert.equal(found.length,1);assert(hospitalClear(found[0].x,found[0].z,found[0].floor,g));}
 put(b,q);tick(g,{1:{use:true},0:{use:"quest:"+old.nonce+":"+old.options[0].value}});
 assert.equal(questView(g,b)?.stage,old.stage);assert.notEqual(questView(g,b)?.nonce,old.nonce);
 for(let i=0;i<1800&&questView(g,b);i++)tick(g,{1:{use:questBotRequest(g,b)}});
 assert.equal(h.routeProgress[2],1);assert.equal(g.result,"");
});
