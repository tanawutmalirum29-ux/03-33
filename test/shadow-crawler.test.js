import {F1,hospitalPlans} from "../src/hospital-plan.js";
import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {shadowCells,shadowCell,inShadowZone,inspectShadowDash,shadowSources,auditShadow,shadowStep,findShadowEntry,shadowBoundaryNormal,SHADOW_CELL,SHADOW_WIDTH} from "../src/shadow-zone.js";
import {useShadow,beginShadowRush,tickShadowRush,shadowWalk,endShadow,shadowActive,SHADOW} from "../src/shadow-skill.js";
import {activate,stunGhost,ghosts} from "../src/abilities.js";
import {beginAttack,attackReady,attackIntentReady,attackRules} from "../src/ghost-combat.js";
import {eligiblePerks} from "../src/ghost-perks.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {clear} from "../src/floor.js";
import {cctvUnlocked} from "../src/power.js";
import {createPracticeGame} from "../src/practice.js";
const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
const maps=[{dormV2:true},{map:"hospital"}];
function fixture(opts={},perk=null){
 const g=newGame([0,1,8],{...opts,ghostSlot:8,ghostType:"shadow",ghostPerk:perk,spawnRandom:()=>.5});
 Object.assign(g.ghost,{active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,recharge:0});
 return g;
}
function lane(g,p=g.ghost){
 const cells=shadowCells(g,p,{radius:7});
 for(const c of cells.slice(0,4000))for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  if(inShadowZone(g,c)&&(()=>{const r=inspectShadowDash(g,c,yaw);return r.success&&!r.slid&&Math.abs(r.distance-2)<1e-7&&inspectShadowDash(g,r.end,yaw+Math.PI).success})())return {x:c.x,z:c.z,floor:c.floor,yaw,...(g.dorm?{v2:true}:{})};
 }
 throw Error("no legal dash lane "+JSON.stringify(p));
}
const rushTicks=Math.ceil(SHADOW.travel/.025);
const tick=(g,extra={},dt=.025)=>step(g,{0:{...idle},1:{...idle},8:{...idle,yaw:g.ghost.yaw-Math.PI,...extra}},dt);
test("both map floors audit every authored collision object; displayed valid cell agrees with authoritative collision",()=>{
 for(const m of maps){
  const g=fixture(m);
  for(const floor of g.hospital?[10,11,12,13]:[1,2,3,4]){
   const report=auditShadow(g,floor);assert(report.counts.objects>0);
   assert.equal(report.counts.objects,shadowSources(g,floor).length);
   assert.equal(report.counts.missing,0,JSON.stringify(report.objects.filter(o=>o.missing).slice(0,4)));
   for(const p of report.marks.filter(q=>q.status==="valid").filter((_,i)=>i%13===0)){
     assert(inShadowZone(g,p),JSON.stringify(p));
     const q=shadowCell(g,p);if(q.status==="valid"){assert(inShadowZone(g,q));assert(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g));}
   }
  }
 }
});
test("exact 2m dash at scaled travel time, no cooldown on success, gap .10, no auto damage",()=>{
 for(const opts of maps){
  const g=fixture(opts),p=g.ghost;Object.assign(p,lane(g));
  const start={x:p.x,z:p.z};assert(useShadow(g,p));assert(beginShadowRush(g,p));
  for(let i=0;i<rushTicks-1;i++)tickShadowRush(g,p,.025);assert(p.shadowRush);
  tickShadowRush(g,p,p.shadowRush.remaining);assert(!p.shadowRush);assert(p.shadowLastDash.success);assert(shadowActive(p));assert.equal(p.recharge,0);
  assert(Math.abs(Math.hypot(p.x-start.x,p.z-start.z)-2)<1e-7);
  assert.equal(p.shadowGap,.10);assert(!beginShadowRush(g,p));assert.equal(g.players[0].lives,2);
 }
});
test("no timeout or energy; repeated legal movement and dash for minutes without cooldown",()=>{
 const g=fixture({dormV2:true}),p=g.ghost;const at=lane(g);Object.assign(p,at);assert(useShadow(g,p));
 for(let i=0;i<800;i++){
  assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);assert(shadowActive(p));assert.equal(p.recharge,0);
  // Reverse on same proven lane, using the real host cooldown tick.
  p.yaw+=Math.PI;for(let j=0;j<4;j++)tick(g,{},.025);
  assert(p.shadowGap<1e-8);
 }
});
test("open-space walk fails, miss or collision ends exactly at last safe position with 20s cooldown",()=>{
 for(const opts of maps){
  const g=fixture(opts),p=g.ghost;Object.assign(p,lane(g));assert(useShadow(g,p));
  let failYaw=null,preview;
  for(let i=0;i<32;i++){const y=i*Math.PI/16,r=inspectShadowDash(g,p,y);if(!r.success){failYaw=y;preview=r;break;}}
  assert.notEqual(failYaw,null);p.yaw=failYaw;assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);
  assert(!shadowActive(p));assert.equal(p.recharge,20);assert(p.shadowLastDash&&!p.shadowLastDash.success);
  assert(clear(p.x,p.z,p.floor,g.stage!=="search",cctvUnlocked(g),g));assert(Math.hypot(preview.end.x-p.x,preview.end.z-p.z)<1e-6);
  // A proven gap-crossing route has intermediate walkable but non-shadow
  // positions: walking along the same direction must fail inside the gap.
  const walkAt=g.hospital?{x:45.95,z:-29.35,floor:12,yaw:-Math.PI/4}:{x:-3.95,z:-15.55,floor:2,yaw:0};
  Object.assign(p,walkAt,{recharge:0,shadowReform:0});assert(useShadow(g,p));
  shadowWalk(g,p,{...idle,yaw:walkAt.yaw-Math.PI,forward:1},1,4);
  assert(!shadowActive(p),"ordinary walk out of strip fails");assert.equal(p.shadowReason,"walked-out");

 }
});
test("attack only after .25s reform and ordinary windup; stun ends shadow, golden cannot save miss, restless only main cooldown",()=>{
 const g=fixture({dormV2:true},"restless"),p=g.ghost;Object.assign(p,lane(g));assert(useShadow(g,p));assert(!attackReady(p));assert(!beginAttack(p));
 tick(g,{attack:true});assert.equal(p.shadowReform,.25);assert.equal(p.recharge,17);assert(!p.attack);
 for(let j=0;j<9;j++)tick(g);assert(!p.attack);tick(g);assert.equal(p.attack.phase,"windup");assert.equal(p.attack.remaining,attackRules(p).windup);
 const h=fixture({dormV2:true}),k=h.ghost;Object.assign(k,lane(h));assert(useShadow(h,k));assert(beginShadowRush(h,k));assert(stunGhost(h,2));assert(!shadowActive(k));assert.equal(k.recharge,20);
 Object.assign(k,lane(h),{recharge:0,shadowReform:0,stun:0,stunRest:0,goldTime:5});assert(useShadow(h,k));assert(!stunGhost(h,2));
 endShadow(k,"collision");assert.equal(k.recharge,20);
 assert(eligiblePerks("shadow").includes("restless"));assert.equal(SHADOW.travel,.30/(4.5/3.08425));
});
test("shadow skill and debug result remain host-authoritative; guest shadow dash intent only",()=>{
 const g=fixture({dormV2:true}),p=g.ghost;Object.assign(p,lane(g));assert(useShadow(g,p));assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);
 const remote=sanitizeRemoteInput({...idle,use:"shadow:dash",shadowLastDash:{success:true},x:999,recharge:0});
 assert.equal(remote.use,"shadow:dash");assert.equal(sanitizeRemoteInput({...idle,shadowHold:true}).shadowHold,true);assert.equal(sanitizeRemoteInput({...idle,shadowHold:"true"}).shadowHold,undefined);assert.equal(remote.shadowLastDash,undefined);assert.equal(remote.x,undefined);
 for(const id of [0,8])assert.equal(stateFor(g,id).ghost.shadowLastDash,undefined);
 assert.equal(ghosts.shadow.cooldown,20);
});
test("real map gaps crossed by a legal full rush, never require intermediate shadow",()=>{
 for(const [opts,at] of [[maps[0],{x:-3.85,z:-15.55,floor:2,yaw:Math.PI*13/8}],[maps[1],{x:45.45,z:-29.75,floor:12,yaw:Math.PI*7/4}]]){
  const g=fixture(opts),p=g.ghost;Object.assign(p,at);
  const r=inspectShadowDash(g,p,p.yaw);assert(r.success);assert(r.path.some(q=>!inShadowZone(g,q)));
  assert(useShadow(g,p));assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);
  assert(p.shadowLastDash.success);assert(shadowActive(p));assert.equal(p.recharge,0);
  const clamped=inspectShadowDash(g,at,at.yaw,2.00001);assert.deepEqual(clamped.end,r.end);
 }
});
test("door and movable objects refresh collision index rather than stale artwork",async()=>{
 const {shadowRevision,shadowIndex}=await import("../src/shadow-zone.js");
 const h=fixture({map:"hospital"}),f=11,d=hospitalPlans[f].doors[0];assert(d);
 h.hospital.closed[d.id]=true;let rev=shadowRevision(h,f);assert(shadowSources(h,f).some(s=>s.authoredId===d.id));
 h.hospital.closed[d.id]=false;assert.notEqual(shadowRevision(h,f),rev);assert(!shadowSources(h,f).some(s=>s.authoredId===d.id));
 const g=fixture({dormV2:true});const before=shadowIndex(g,1);const cart=before.dynamic.shapes.find(s=>s.authoredId==="moving-cart");assert(cart);
 g.dorm.cartZ+=1;const after=shadowIndex(g,1);assert.notEqual(before,after);assert.notEqual(after.dynamic.shapes.find(s=>s.authoredId==="moving-cart").z,cart.z);assert.equal(before.static,after.static);
});
test("independent audit detects deliberately removed indexed barriers instead of treating them as complete",async()=>{
 const {shadowIndex}=await import("../src/shadow-zone.js");
 const g=fixture({dormV2:true});const idx=shadowIndex(g,2),old=idx.static;
 // Fault injection only on this round's index; never mutate shared static shapes.
 idx.static={...old,buckets:new Map()};idx.cells.clear();
 const r=auditShadow(g,2);assert(r.counts.missing>0);
 idx.static=old;idx.cells.clear();assert.equal(auditShadow(g,2).counts.missing,0);
});
test("bot selects host-valid dashed route instead of impossible direct shot",async()=>{
 const {shadowBotIntent}=await import("../src/shadow-skill.js");
 for(const opts of maps){const g=fixture(opts),p=g.ghost;Object.assign(p,lane(g),{difficulty:"hard"});const end=inspectShadowDash(g,p,p.yaw).end;
  const decision=shadowBotIntent(g,p,{...end,x:end.x+Math.sin(p.yaw)*2,z:end.z+Math.cos(p.yaw)*2});
  assert(decision.dash);assert(inspectShadowDash(g,p,decision.yaw).success);
 }
});
test("real stair transitions retain native floor and collision on both maps",()=>{
 const cases=[[maps[0],{x:-20.85,z:-10.85,floor:2,yaw:0},1],[maps[1],{x:-42.45,z:27.05,floor:11,yaw:Math.PI/2},12]];
 for(const [opts,at,destination] of cases){
  const g=fixture(opts),p=g.ghost;Object.assign(p,at);
  const preview=inspectShadowDash(g,p,p.yaw);assert(preview.success);assert.equal(preview.end.floor,destination);
  assert(useShadow(g,p));assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);
  assert.equal(p.floor,destination);assert(shadowActive(p));assert(p.shadowLastDash.success);
  for(const q of p.shadowLastDash.path)assert(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g));
 }
});
test("same real hospital doorway allows open rush but blocks closed rush",()=>{
 const g=fixture({map:"hospital"}),p=g.ghost,id="F1-001-door-0";
 const door=hospitalPlans[F1].doors.find(d=>d.id===id);
 const at={x:door.x-1.45,z:door.z-.55,floor:F1,yaw:Math.PI*7/16};
 g.hospital.closed[id]=false;Object.assign(p,at);assert(useShadow(g,p));assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);assert(p.shadowLastDash.success);const openZ=p.z;
 g.hospital.closed[id]=true;Object.assign(p,at,{shadowGap:0});assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);
 assert(p.shadowLastDash.success);assert(p.shadowLastDash.blocked||p.shadowLastDash.slid);assert.equal(p.recharge,0);assert(inShadowZone(g,p));assert(p.shadowLastDash.distance<2);
 // Door face -11.585 plus .23 body clearance on this side. The
 // open route enters that volume, but the closed path cannot.
 assert(openZ>-11.815);assert(p.z<=-11.815+1e-7);
 for(const q of p.shadowLastDash.path)assert(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g));
});
test("every available ghost perk preserves the same rush rules and no implicit timer",()=>{
 for(const perk of eligiblePerks("shadow")){
  const g=fixture({dormV2:true},perk),p=g.ghost;Object.assign(p,lane(g));
  assert(useShadow(g,p),perk);assert(beginShadowRush(g,p),perk);tickShadowRush(g,p,SHADOW.travel);
  assert(p.shadowLastDash.success,perk);assert(Math.abs(p.shadowLastDash.distance-2)<1e-7,perk);assert.equal(p.recharge,0,perk);assert(shadowActive(p),perk);
  endShadow(p,"cancel");assert.equal(p.recharge,perk==="restless"?17:20);
 }
});

const entryCases=[
 {opts:maps[0],near:{x:4.421,z:-13.8,floor:2},limit:{x:4.42,z:-13.8,floor:2},far:{x:4.419,z:-13.8,floor:2},wall:"fixed:2:wall:28:28"},
 {opts:maps[1],near:{x:0,z:-38.351,floor:12},limit:{x:0,z:-38.35,floor:12},far:{x:0,z:-38.349,floor:12},wall:"fixed:12:wall:0:0"}
];
test("normal skill tap enters nearest reachable wall automatically at < and exactly 1.5m on both maps, independent of aim",()=>{
 for(const {opts,near,limit,wall} of entryCases)for(const at of [near,limit]){
  const g=fixture(opts),p=g.ghost;Object.assign(p,at,{yaw:0});
  assert(!inShadowZone(g,p));const choice=findShadowEntry(g,p);assert(choice);assert.equal(choice.wallId,wall);
  assert(choice.wallDistance<=1.5+1e-7);assert(choice.distance<=1.5);
  const start={x:p.x,z:p.z,floor:p.floor};tick(g,{skill:true,yaw:Math.PI/2});
  assert(shadowActive(p));assert(p.shadowRush?.entry);assert.equal(p.recharge,0);
  assert(Math.hypot(p.x-start.x,p.z-start.z)<1e-7,"no teleport on activation");
  for(let i=0;i<rushTicks;i++)tick(g,{yaw:-Math.PI/2});
  assert(shadowActive(p));assert(!p.shadowRush);assert(p.shadowLastDash.entry&&p.shadowLastDash.success);
  assert(inShadowZone(g,p));assert.equal(p.floor,start.floor);assert.equal(p.recharge,0);
  assert(Math.hypot(p.x-choice.end.x,p.z-choice.end.z)<1e-6);
  for(const q of p.shadowLastDash.path)assert(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g));
 }
});
test("1.501m away wastes the skill, keeps position and starts cooldown; no client target or automatic damage",()=>{
 for(const {opts,far} of entryCases){
  const g=fixture(opts),p=g.ghost;Object.assign(p,far);
  assert(!inShadowZone(g,p));assert.equal(findShadowEntry(g,p),null);
  tick(g,{skill:true,x:999,z:999,shadowRush:{entry:true},shadowTarget:{x:0,z:0}});
  assert(!shadowActive(p));assert(!p.shadowRush);assert.equal(p.recharge,20);assert.equal(p.shadowReason,"no-near-wall");assert.equal(p.x,far.x);assert.equal(p.z,far.z);
  assert(g.players[0].lives===2);
 }
});
test("stun during automatic entry cancels and begins cooldown, no teleport",()=>{
 const g=fixture(maps[0]),p=g.ghost;Object.assign(p,entryCases[0].near);
 assert(useShadow(g,p));tickShadowRush(g,p,.025);assert(p.shadowRush?.entry);
 const at={x:p.x,z:p.z};assert(stunGhost(g,2));assert(!shadowActive(p));assert.equal(p.recharge,20);assert(!p.shadowRush);assert.equal(p.x,at.x);assert.equal(p.z,at.z);
});

test("narrow actual band and assisted walk: diagonal input keeps sliding; a short straight nudge never exits",()=>{
 assert.equal(SHADOW_WIDTH,.30);
 for(const [opts,at] of [[maps[0],{x:-3.95,z:-15.55,floor:2}],[maps[1],{x:45.95,z:-29.35,floor:12}]]){
  for(const side of [-1,1]){
   const g=fixture(opts),p=g.ghost;Object.assign(p,at);assert(useShadow(g,p));
   const n=shadowBoundaryNormal(g,p),yaw=Math.atan2(n.x,n.z)+side*Math.PI/3;
   for(let i=0;i<20;i++){shadowWalk(g,p,{...idle,yaw:yaw-Math.PI,forward:1},.025,4);assert(shadowActive(p));assert(inShadowZone(g,p));}
   assert(Math.hypot(p.x-at.x,p.z-at.z)>.75,"must actually slide rather than merely freeze");
   assert.equal(p.recharge,0);
  }
  const g=fixture(opts),p=g.ghost;Object.assign(p,at);assert(useShadow(g,p));
  const n=shadowBoundaryNormal(g,p),yaw=Math.atan2(n.x,n.z),input={...idle,yaw:yaw-Math.PI,forward:1};
  for(let i=0;i<5;i++){shadowWalk(g,p,input,.025,4);assert(shadowActive(p));assert(inShadowZone(g,p));}
  shadowWalk(g,p,idle,.025,4);assert.equal(p.shadowWalkOut,0);
  for(let i=0;i<60&&shadowActive(p);i++)shadowWalk(g,p,input,.025,4);
  assert(!shadowActive(p));assert.equal(p.shadowReason,"walked-out");assert.equal(p.recharge,20);
 }
});

test("melee intent accepts a walking shadow, then host reforms before normal strike; direct shadow swing stays blocked",()=>{
 for(const opts of maps){
  const g=fixture(opts),p=g.ghost;Object.assign(p,lane(g));assert(useShadow(g,p));
  assert(attackIntentReady(p));assert(!attackReady(p));assert(!beginAttack(p));
  tick(g,{forward:1});assert(attackIntentReady(p));
  tick(g,{attack:true,forward:1});assert(!shadowActive(p));assert(p.shadowReform>0);assert(!p.attack);assert(!attackIntentReady(p));
  for(let i=0;i<10;i++)tick(g);assert.equal(p.attack?.phase,"windup");
 }
});

test("open dorm door 204: grazing leaf slides on real collision and close exact landing remains visible shadow",()=>{
 const g=fixture(maps[0]),p=g.ghost;g.roomDoors[204]={closed:false};
 for(const [at,kind] of [[{x:-9.95,z:2.95,floor:2,yaw:-2*Math.PI/3},"slid"],[{x:-9.95,z:2.55,floor:2,yaw:-5*Math.PI/12},"slid"]]){
  Object.assign(p,at,{recharge:0,shadowReform:0,shadowActive:false,shadowGap:0});
  const preview=inspectShadowDash(g,p,p.yaw);assert(preview.success,JSON.stringify(preview));assert(preview[kind]>0,kind);
  assert(useShadow(g,p));assert(beginShadowRush(g,p));
  for(let i=0;i<rushTicks;i++)tickShadowRush(g,p,.025);
  assert(shadowActive(p));assert(p.shadowLastDash.success);assert(p.shadowLastDash[kind]>0);
  assert(Math.hypot(p.x-preview.end.x,p.z-preview.end.z)<1e-6);
  assert(p.shadowLastDash.distance<=2+1e-7);assert.equal(p.recharge,0);assert(inShadowZone(g,p));
  for(const q of p.shadowLastDash.path)assert(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g));
 }
 // A direct dash into the now-closed leaf must never phase through it.
 g.roomDoors[204]={closed:true};
 Object.assign(p,{x:-9.65,z:2.95,floor:2,yaw:-Math.PI/2,recharge:0,shadowReform:0,shadowActive:false,shadowGap:0});
 assert(useShadow(g,p));assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);
 assert(shadowActive(p));assert(p.shadowLastDash.blocked);assert(p.shadowLastDash.success);assert.equal(p.recharge,0);
 assert(p.shadowLastDash.distance<2);assert(inShadowZone(g,p));
 for(const q of p.shadowLastDash.path)assert(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g));
});
test("left and right input remain camera-relative beside walls, no hidden forward/back drift",async()=>{
 const {stickMotion}=await import("../src/touch-stick.js");
 for(const [opts,at] of [[maps[0],{x:-3.95,z:-15.55,floor:2,yaw:Math.PI/2}],[maps[1],{x:45.95,z:-29.35,floor:12,yaw:Math.PI/4}]]){
  const g=fixture(opts),p=g.ghost;Object.assign(p,at);assert(useShadow(g,p));
  const cam=at.yaw-Math.PI/2,ux=Math.cos(cam),uz=-Math.sin(cam),start={x:p.x,z:p.z};
  const right=stickMotion(37,0),left=stickMotion(-37,0);
  assert(right.forward===0);assert.equal(right.right,1);assert.equal(left.right,-1);
  for(let i=0;i<8;i++)tick(g,{yaw:cam,forward:0,right:right.right});
  const dx=p.x-start.x,dz=p.z-start.z;assert(dx*ux+dz*uz>.3);assert(Math.abs(dx*uz-dz*ux)<1e-7);assert(shadowActive(p));
  for(let i=0;i<8;i++)tick(g,{yaw:cam,forward:0,right:left.right});
  assert(Math.hypot(p.x-start.x,p.z-start.z)<1e-7);assert(shadowActive(p));
 }
});

test("held walk cannot drift during rush or its landing gap; two consecutive legal rushes succeed",()=>{
 for(const [opts,at,right] of [[maps[0],{x:-7.95,z:-14.15,floor:2,yaw:Math.PI*3/2},-1],[maps[1],{x:44.45,z:-32.55,floor:12,yaw:Math.PI},-1]]){
  const g=fixture(opts),p=g.ghost;Object.assign(p,at);assert(useShadow(g,p));
  const a=inspectShadowDash(g,p,p.yaw),b=inspectShadowDash(g,a.end,p.yaw);assert(a.success&&b.success);
  const input={yaw:at.yaw-Math.PI,forward:0,right,shadowHold:true};
  tick(g,{...input,use:"shadow:dash"});for(let i=0;i<rushTicks-1;i++)tick(g,input);
  assert(p.shadowLastDash.success);assert(Math.hypot(p.x-a.end.x,p.z-a.end.z)<1e-6);
  const landed={x:p.x,z:p.z};
  for(let i=0;i<4;i++){tick(g,input);assert(Math.hypot(p.x-landed.x,p.z-landed.z)<1e-9);}
  for(let i=0;i<rushTicks;i++)tick(g,input);assert(shadowActive(p));assert(p.shadowLastDash.success);
  assert(Math.hypot(p.x-b.end.x,p.z-b.end.z)<1e-6);
  // Releasing the hold must not bank an unrequested third dash.
  for(let i=0;i<5;i++)tick(g,{yaw:at.yaw-Math.PI});assert(!p.shadowRush);
 }
});
test("a single tap during landing gap is queued once, and attack/cancel clears queue",()=>{
 const g=fixture(maps[0]),p=g.ghost;Object.assign(p,{x:-7.95,z:-14.15,floor:2,yaw:Math.PI*3/2});assert(useShadow(g,p));
 const yaw=p.yaw-Math.PI;tick(g,{yaw,use:"shadow:dash"});for(let i=0;i<rushTicks-1;i++)tick(g,{yaw});
 assert(p.shadowGap>0);
 tick(g,{yaw,use:"shadow:dash"});assert(p.shadowDashQueued);for(let i=0;i<3;i++)tick(g,{yaw});
 assert(!p.shadowRush);tick(g,{yaw});assert(p.shadowRush);assert(!p.shadowDashQueued);
 tick(g,{yaw,use:"shadow:dash"});assert(p.shadowDashQueued);tick(g,{yaw,attack:true});assert(!shadowActive(p));assert(!p.shadowDashQueued);
});
test("central stair shadow allows repeated 2m rushes up AND down dorm flight B and around the hospital U-landing",()=>{
 const g=fixture(maps[0]),p=g.ghost;Object.assign(p,{x:20,z:-5.4,floor:1,v2:true,yaw:Math.PI});assert(useShadow(g,p));
 function rushes(g,p,yaw,n){
  p.yaw=yaw;
  for(let i=0;i<n;i++){
   p.shadowGap=0;const preview=inspectShadowDash(g,p,yaw);assert(preview.success,JSON.stringify({p:{x:p.x,z:p.z,floor:p.floor},end:preview.end,reason:preview.reason}));
   assert(beginShadowRush(g,p));for(let j=0;j<rushTicks;j++)tickShadowRush(g,p,.025);assert(shadowActive(p));assert(p.shadowLastDash.success);
  }
 }
 rushes(g,p,Math.PI,4);assert.equal(p.floor,2);rushes(g,p,0,4);assert.equal(p.floor,1);
 const h=fixture(maps[1]),q=h.ghost;Object.assign(q,{x:-42.35,z:21.2,floor:11,yaw:0});assert(useShadow(h,q));
 rushes(h,q,0,3);rushes(h,q,Math.PI/2,1);assert.equal(q.floor,12);
 rushes(h,q,Math.PI,3);assert.equal(q.floor,12);
 // Reverse: descend back to the original floor via the same physical U-turn.
 rushes(h,q,0,3);rushes(h,q,-Math.PI/2,1);assert.equal(q.floor,11);rushes(h,q,Math.PI,3);assert.equal(q.floor,11);
});

test("open room 206 exact screenshot collision 1.05/1.08m: keep form; held dash stops legally even against leaf",()=>{
 for(const [yaw,expected] of [[Math.PI*29/32,1.08],[Math.PI*30/32,1.05]]){
  const g=fixture(maps[0]),p=g.ghost;g.roomDoors[206]={closed:false};
  Object.assign(p,{x:-10.75,z:11.45,floor:2,yaw});assert(useShadow(g,p));assert(inShadowZone(g,p));
  const preview=inspectShadowDash(g,p,yaw);assert(preview.success&&preview.blocked);assert(Math.abs(preview.distance-expected)<1e-7);
  assert(beginShadowRush(g,p));for(let t=0;t<rushTicks&&p.shadowRush;t++)tickShadowRush(g,p,.025);
  assert(p.shadowLastDash.success);assert(p.shadowLastDash.blocked);assert(inShadowZone(g,p));assert(shadowActive(p));assert.equal(p.recharge,0);
  assert(Math.hypot(p.x-preview.end.x,p.z-preview.end.z)<1e-6);
  assert(Math.abs(p.shadowLastDash.distance-expected)<1e-7);
  for(const q of p.shadowLastDash.path)assert(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g));
  assert.equal(shadowStep(g,p,preview.blocked.x,preview.blocked.z),null,"blocked leaf remains solid");
  // Another held tap towards that same leaf should not kick the player out.
  for(let t=0;t<24;t++){tick(g,{yaw:yaw-Math.PI,shadowHold:true});assert(shadowActive(p));assert(inShadowZone(g,p));}
  assert.equal(p.recharge,0);assert(p.shadowLastDash.distance<.04);
 }
});
test("hospital collision short landing keeps shadow but does not cross any blocked geometry",()=>{
 const g=fixture(maps[1]),p=g.ghost;g.hospital.closed["F1-001-door-0"]=true;
 Object.assign(p,{x:-15.85,z:-12.05,floor:11,yaw:Math.PI/4});
 assert(useShadow(g,p));assert(inShadowZone(g,p));
 const preview=inspectShadowDash(g,p,p.yaw);assert(preview.success&&preview.blocked);assert(preview.distance>.15&&preview.distance<.5);
 assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);
 assert(p.shadowLastDash.success&&p.shadowLastDash.blocked);assert(shadowActive(p));assert(inShadowZone(g,p));assert.equal(p.recharge,0);
 assert(Math.hypot(p.x-preview.end.x,p.z-preview.end.z)<1e-6);
 for(const q of p.shadowLastDash.path)assert(clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g));
});

test("F2 wing B north screenshot regression: both formerly blocked cell endpoints are legal within exact shadow and full 2m rush remains",()=>{
 const g=fixture(maps[0]),p=g.ghost;
 for(const [at,formerEndpoint] of [
  [{x:15.45,z:-13.15,floor:2,yaw:53*Math.PI/32},{x:13.888999362103426,z:-12.315627775817944,floor:2}],
  [{x:12.95,z:-14.15,floor:2,yaw:30*Math.PI/32},{x:13.166550257437914,z:-15.238671661247572,floor:2}],
 ]){
  assert(clear(formerEndpoint.x,formerEndpoint.z,formerEndpoint.floor,true,true,g));
  assert(inShadowZone(g,formerEndpoint),"original screenshot-style wall-contact endpoint is shadow");
  Object.assign(p,at,{shadowActive:false,shadowGap:0,shadowReform:0,recharge:0});
  assert(useShadow(g,p));
  const preview=inspectShadowDash(g,p,p.yaw);assert(preview.success);assert(preview.distance<=2+1e-7);
  assert(beginShadowRush(g,p));tickShadowRush(g,p,SHADOW.travel);
  assert(shadowActive(p));assert.equal(p.recharge,0);assert(p.shadowLastDash.success);
  assert(Math.hypot(p.x-preview.end.x,p.z-preview.end.z)<1e-6);
  for(const q of p.shadowLastDash.path)assert(clear(q.x,q.z,q.floor,true,true,g));
 }
});
test("continuous exact band begins at native collision boundary and rejects .3001m outside it, both maps",()=>{
 for(const [opts,x,z,floor] of [[maps[0],-3.95,-15.69,2],[maps[1],0,-39.62,12]]){
  const g=fixture(opts);
  for(const delta of [.000001,.001,.05,.299999]){const p={x,z:z+delta,floor};assert(clear(p.x,p.z,p.floor,true,true,g));assert(inShadowZone(g,p),JSON.stringify({opts,p}));}
  for(const delta of [-.001,.3001,.36])assert(!inShadowZone(g,{x,z:z+delta,floor}));
 }
});
