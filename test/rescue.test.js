import { beginAttack, attackYaw } from "../src/ghost-combat.js";
import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, removePlayer, RULES, stateFor, canWard, beamHits } from "../src/game.js";
import { canRescue, beginDown, finishDown, downCount, repeatedRescue, RESCUE_RULES, tickRescue, lightEpoch } from "../src/rescue.js";
import { actionAt } from "../src/story.js";
import { addItem } from "../src/inventory.js";
import { canTransfer } from "../src/team-play.js";
import { rescueTrace } from "../scripts/rescue-trace.js";
import { rescueFeedback } from "../src/rescue-feedback.js";
import { survivorInput } from "../src/human-bot.js";
import { useRoomDoor } from "../src/room-door.js";

const idle={forward:0,right:0,run:false,light:false,yaw:0,pitch:0};
function fixture(options={},slots=[0,1,2]){
 const ghostSlot=slots.at(-1);
 const g=newGame(slots,{ghostSlot,rescuePilot:true,...options});
 // Rescue paths are now entered only on a survivor’s remaining heart.
 for(const q of Object.values(g.players))Object.assign(q,{lives:1,hits:1});
 const p=g.players[0];Object.assign(p,{x:0,z:-8,floor:3});
 for(const [id,q] of Object.entries(g.players))if(id!=="0")Object.assign(q,{x:14.2,z:-15,floor:3});
 Object.assign(g.ghost,{x:0,z:-8.5,floor:3,active:true,delay:0,stun:0});
 return g;
}
function ticks(g,n,inputs={}){for(let i=0;i<n;i++)step(g,structuredClone(inputs),.025);}
function capture(g,slot=0){
 const p=g.players[slot],h=g.ghost;
 Object.assign(h,{x:p.x,z:p.z-.5,floor:p.floor,active:true,delay:0,stun:0,victim:null,windup:0,attack:null,frozen:false,yaw:0});
 h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=.01;
 step(g,{},.025);
 return p;
}
function near(p,q){Object.assign(p,{...{x:q.x+.85,z:q.z,floor:q.floor},yaw:Math.PI/2,pitch:0});}
function separateGhost(g){Object.assign(g.ghost,{active:false,x:14.2,z:-18,floor:2,delay:0,stun:0});}
const close=(a,b)=>assert(Math.abs(a-b)<1e-5, a+" vs "+b);

test("first hit wounds in place, only the final heart enters rescue when a helper is available",()=>{
 const classic=fixture({rescuePilot:false});Object.assign(classic.players[0],{hits:0,lives:2});const p=capture(classic);
 assert.equal(p.hits,1);assert.equal(p.lives,1);assert(!p.downed);assert.equal(p.z,-8);assert(p.injuryTime>0);
 const solo=newGame([0],{rescuePilot:true});assert(!solo.rescuePilot);
 const g=fixture();Object.assign(g.players[0],{hits:0,lives:2});const q=capture(g);
 assert(!q.downed);assert.equal(q.lives,1);assert.equal(q.hits,1);
 q.shield=0;capture(g);assert(q.downed);assert.equal(q.lives,1);assert.equal(q.hits,1);
 close(g.seconds,RULES.seconds-2*RULES.penalty-.05);assert.equal(g.ghost.catches,2);
});
test("capture downs without dropping items, allows crawl only and rejects stale torch/skill/ward/drop/use input",()=>{
 const g=fixture();const p=g.players[0];const fuse=addItem(g,"fuse",p);
 const life=lightEpoch(p),x=p.x,z=p.z;
 capture(g);assert(p.downed);assert.equal(lightEpoch(p),life+1);p.recharge=5;
 const itemIds=p.items.map(i=>i.id);separateGhost(g);
 ticks(g,25,{0:{...idle,forward:1,run:true,light:true,lightLife:life,use:true,ward:true,skill:true,drop:fuse.id}});
 assert.equal(p.x,x);close(p.z,z-RESCUE_RULES.crawl*.625);assert.equal(p.light,false);assert.equal(p.power,0);assert(p.recharge<5);
 assert.deepEqual(p.items.map(i=>i.id),itemIds);assert.equal(g.drops.length,0);
 assert(!actionAt(g,p));assert(!canWard(p,g.ghost,g));assert(!beamHits(g,p));
 near(g.players[1],p);assert(!canTransfer(g,0,1));assert(!canTransfer(g,1,0));
});
test("ordinary E rescue is continuous, preserves the remaining heart and items, applies two seconds shield and one time penalty",()=>{
 const g=fixture(),p=capture(g),q=g.players[1];separateGhost(g);near(q,p);
 assert.equal(actionAt(g,q).kind,"rescue");const initial=g.seconds,ids=p.items.map(i=>i.id);
 ticks(g,1,{1:{...idle,use:true}});assert.equal(p.downed.helper,"1");
 ticks(g,119);assert(!p.downed);assert.equal(p.hits,1);assert.equal(p.lives,1);
 close(p.shield,2);close(p.rescueShield,2);assert.equal(p.animation,null);assert.deepEqual(p.items.map(i=>i.id),ids);assert.equal(g.rescueStats.saved,1);close(g.seconds,initial-3);
 ticks(g,1,{0:{...idle,light:true,lightLife:0}});assert(!p.light);
 ticks(g,1,{0:{...idle,light:false,lightLife:lightEpoch(p)}});
 ticks(g,1,{0:{...idle,light:true,lightLife:lightEpoch(p)}});assert(p.light);
});
test("two rescuers cannot double the speed; an interruption resets progress and next rescuer can take over",()=>{
 const g=fixture({},[0,1,2,3]),p=capture(g),q=g.players[1],r=g.players[2];separateGhost(g);near(q,p);near(r,p);
 ticks(g,1,{1:{...idle,use:true},2:{...idle,use:true}});
 ticks(g,39);close(p.downed.progress,1);assert.equal(p.downed.helper,"1");
 q.x+=5;ticks(g,1);close(p.downed.progress,.025);assert.equal(p.downed.helper,"2");
 ticks(g,119);assert(!p.downed);assert.equal(g.rescueStats.saved,1);
 assert.equal(q.rescuing,undefined);assert.equal(r.rescuing,undefined);
});
test("closed door and other floor block rescue even within geometric range; expiry at exact deadline permits complete three seconds",()=>{
 const g=fixture(),p=capture(g),q=g.players[1];separateGhost(g);
 Object.assign(p,{x:-2.5,z:-9,floor:3,yaw:-Math.PI/2,pitch:0});
 Object.assign(q,{x:-1.3,z:-9,floor:3,yaw:Math.PI/2,pitch:0});
 assert(!useRoomDoor(g,p),"downed survivor may not close a door");
 assert(useRoomDoor(g,q));assert(!canRescue(g,q,p));assert.notEqual(actionAt(g,q)?.kind,"rescue");
 assert(useRoomDoor(g,q));assert(canRescue(g,q,p));q.floor=2;assert(!canRescue(g,q,p));q.floor=3;
 q.rescuing="0";Object.assign(p.downed,{helper:"1",remaining:.025,progress:2.975});
 tickRescue(g,.025,()=>assert.fail("exact successful deadline should rescue"));assert(!p.downed);assert.equal(g.rescueStats.saved,1);
});
test("first wound retains items, final-heart expiry eliminates exactly once and drops items only then",()=>{
 const g=fixture(),p=g.players[0];Object.assign(p,{lives:2,hits:0});
 const fuse=addItem(g,"fuse",p);
 capture(g);assert(!p.downed);assert.equal(p.hits,1);assert.equal(p.lives,1);assert(p.items.some(i=>i.id===fuse.id));assert.equal(g.drops.length,0);
 p.shield=0;capture(g);separateGhost(g);const next=g.seconds;
 ticks(g,480);assert(p.eliminated);assert.equal(p.lives,0);assert.equal(p.hits,2);close(g.seconds,next-12);
 assert(g.drops.some(d=>d.item.id===fuse.id));assert.equal(g.rescueStats.expired,1);
 ticks(g,20);assert.equal(g.rescueStats.expired,1);assert.equal(p.hits,2);
});
test("disconnecting a downed carrier preserves dropped quest item and cancels help; disconnecting the helper settles the remaining down",()=>{
 const g=fixture();const p=g.players[0],q=g.players[1];const fuse=addItem(g,"fuse",p);
 capture(g);separateGhost(g);near(q,p);ticks(g,10,{1:{...idle,use:true}});
 removePlayer(g,0);assert(g.drops.some(d=>d.item.id===fuse.id));assert.equal(q.rescuing,undefined);
 const other=fixture();const a=capture(other);separateGhost(other);near(other.players[1],a);
 ticks(other,10,{1:{...idle,use:true}});removePlayer(other,1);ticks(other,1);
 assert(!a.downed);assert.equal(a.hits,2);assert.equal(a.lives,0);assert(a.eliminated);
});
test("if all remaining survivors are caught, both pending lives settle without any duplicate time penalty",()=>{
 const g=fixture(),p=capture(g),q=g.players[1];assert(p.downed);
 capture(g,1);assert(!p.downed);assert.equal(p.hits,2);assert.equal(q.hits,2);
 assert.equal(g.ghost.catches,2);close(g.seconds,RULES.seconds-RULES.penalty*2-.05);
});
test("capture consuming the last available time ends immediately, not an extra rescue countdown",()=>{
 const g=fixture();g.seconds=18.01;
 capture(g);assert.equal(g.result,"lost");assert.equal(g.seconds,0);assert(!g.players[0].downed);
});
test("autonomous bot approaches a downed friend and uses actual rescue action without a command",()=>{
 const g=fixture({botSlots:[1]}),p=capture(g),bot=g.players[1];separateGhost(g);
 Object.assign(bot,{x:0,z:-12,floor:3});
 for(let i=0;i<350&&p.downed;i++)step(g,{},.025);
 assert(!p.downed);assert.equal(p.hits,1);assert.equal(g.rescueStats.saved,1);
});
test("a remote ghost only receives the visible downed state, never hidden helper details",()=>{
 const g=fixture({},[0,1,2,3]),p=capture(g);near(g.players[1],p);
 Object.assign(g.ghost,{x:0,z:-8.5,floor:3,active:true});
 g.players[1].rescuing="0";p.downed.helper="1";p.downed.progress=1;
 const view=stateFor(g,3);assert.deepEqual(view.players[0].downed,{remaining:p.downed.remaining});
 assert.equal(view.team,null);
});

test("a ghost can win the opt-in trial: final hearts and all survivors caught resolve together",()=>{
 const g=fixture(),p=g.players[0],q=g.players[1];
 Object.assign(p,{hits:1,lives:1});Object.assign(q,{hits:1,lives:1});
 capture(g);assert(p.downed);assert.equal(p.lives,1);
 capture(g,1);assert(g.result==="lost");assert.equal(g.lossReason,"lives");
 assert(p.eliminated&&q.eliminated);assert.equal(p.lives,0);assert.equal(q.lives,0);
 assert.equal(g.ghost.catches,2);close(g.seconds,RULES.seconds-RULES.penalty*2-.05);
});
test("autonomous rescuer opens the closed room 303 leaf before helping; progress never passes through it",()=>{
 const g=fixture({botSlots:[1]}),p=g.players[0],bot=g.players[1];
 Object.assign(p,{x:-2.5,z:-9,floor:3,yaw:-Math.PI/2,pitch:0});
 capture(g);separateGhost(g);Object.assign(bot,{x:-1.3,z:-9,floor:3,yaw:Math.PI/2,pitch:0});
 assert(useRoomDoor(g,bot));assert(g.roomDoor.closed);assert(!canRescue(g,bot,p));
 let progressThrough=false,opened=false;
 for(let i=0;i<360&&p.downed;i++){
   step(g,{},.025);
   if(g.roomDoor.closed&&p.downed?.progress>0)progressThrough=true;
   if(!g.roomDoor.closed)opened=true;
 }
 assert(!progressThrough);assert(opened);assert.equal(g.rescueStats.saved,1);assert.equal(p.lives,1);
});

test("all genuine hits wipe at the contact point, final elimination resets only after recovery",()=>{
 const g=fixture(),p=capture(g),h=g.ghost,at={x:h.x,z:h.z,floor:h.floor};
 assert(p.downed);assert.equal(h.rescueRecovery,true);close(h.delay,2.8);
 assert.equal(h.x,0);assert.equal(h.z,-8.5);
 // Stand a second person near the ghost, try move/skill for the entire lock.
 const q=g.players[1];near(q,p);
 ticks(g,Math.round((2.8-.1)/.025),{2:{...idle,forward:1,run:true,skill:true}});
 assert.deepEqual({x:h.x,z:h.z,floor:h.floor},at);assert.equal(g.ghost.catches,1);
 assert(h.rescueRecovery);assert(!h.power);
 ticks(g,5);assert(!h.rescueRecovery);assert.equal(h.delay,0);
 // Standard capture still resets to the original spawn and delay.
 const old=fixture({rescuePilot:false});capture(old);
 assert.equal(old.ghost.z,-8.5);assert.equal(old.ghost.delay,2.8);assert(old.ghost.rescueRecovery);
 ticks(old,112);assert.equal(old.ghost.z,-18.5);assert.equal(old.ghost.delay,0);assert(!old.ghost.rescueRecovery);
});
test("after recovery, a ghost can pressure the helper instead of capturing the downed person again",()=>{
 const g=fixture(),p=capture(g),q=g.players[1];near(q,p);
 g.ghost.x=q.x;g.ghost.z=q.z-.5;
 ticks(g,Math.ceil(RESCUE_RULES.recovery/.025)+Math.ceil(RULES.windup/.025)+3,{2:{...idle,yaw:Math.PI,attack:true}});
 assert.equal(g.ghost.catches,2);assert.equal(p.lives,0);assert.equal(q.lives,0);
 assert(!p.downed&&!q.downed);assert(g.ghost.rescueRecovery);assert.equal(g.ghost.attack.duration,2.8);assert(g.result);
});
test("bot helping a downed friend uses its torch or ward when a visible active ghost approaches",()=>{
 const g=fixture({botSlots:[1]}),p=capture(g),q=g.players[1];near(q,p);
 q.rescuing="0";q.job="runner";q.recharge=50;q.shield=0;
 Object.assign(g.ghost,{x:q.x,z:q.z-1.2,floor:3,active:true,delay:0,stun:0,motion:1,beamRest:0});
 q.yaw=0;
 const defending=survivorInput(g,"1",q,.025,RULES);assert(defending.light);assert(!defending.skill);
 assert(q.rescuing==="0");
 // No free defense through a wall/floor. The same hidden threat is ignored.
 g.ghost.floor=2;
 const quiet=survivorInput(g,"1",q,.025,RULES);assert(!quiet.light&&!quiet.ward&&!quiet.skill);
 assert(!quiet.forward&&!quiet.right);
 // Remove the torch and ward; a nearby visible threat makes it flee using normal movement.
 q.items=[];g.ghost.floor=3;
 const escape=survivorInput(g,"1",q,.025,RULES);
 assert(escape.run&&Math.hypot(escape.forward,escape.right)>0);
});

test("repeat rescue planning is fixed at capture, only for a player who has not left their rescue site",()=>{
 const g=fixture(),p=capture(g),q=g.players[1];separateGhost(g);near(q,p);
 ticks(g,1,{1:{...idle,use:true}});ticks(g,119);
 assert(!p.downed);
 p.shield=0;capture(g);assert(repeatedRescue(p));
 g.team.time+=20;assert(repeatedRescue(p),"only classify the new down once, not a moving time threshold");
 // A real helper remains allowed to rescue, even in a repeated down.
 separateGhost(g);near(q,p);assert(canRescue(g,q,p));
 ticks(g,1,{1:{...idle,use:true}});ticks(g,119);assert(!p.downed);
 // Actual movement after rising makes the next rescue a new opportunity.
 const at=p.z;ticks(g,38,{0:{...idle,forward:1}});assert(Math.abs(p.z-at)>2);p.shield=0;capture(g);assert(!repeatedRescue(p));
});
test("bots do not abandon distant missions for impossible or repeat stationary rescues",()=>{
 const g=fixture({botSlots:[1]}),p=capture(g),q=g.players[1];separateGhost(g);
 Object.assign(p.downed,{remaining:3.2});Object.assign(q,{x:0,z:-16,floor:3});
 survivorInput(g,"1",q,.025,RULES);
 assert.notEqual(q.botTask?.kind,"rescue");
 // Repeat at the same location after a successful previous rescue.
 const other=fixture({botSlots:[1]}),v=capture(other),bot=other.players[1];
 finishDown(other,v);v.shield=0;capture(other);separateGhost(other);
 assert(repeatedRescue(v));Object.assign(bot,{x:0,z:-14,floor:3});
 survivorInput(other,"1",bot,.025,RULES);
 assert.notEqual(bot.botTask?.kind,"rescue");
 // A nearby bot with no higher task can help the repeat. Humans can too.
 near(bot,v);other.stage="radio"; // no tape carried, so no active mission task
 for(let i=0;i<60&&!bot.rescuing;i++)step(other,{},.025);
 assert(bot.rescuing==="0"||other.rescueStats.saved>1);
});
test("a live human helper already making progress is not duplicated by a bot's rescue task",()=>{
 const g=fixture({botSlots:[2]},[0,1,2,3]),p=capture(g),q=g.players[1],bot=g.players[2];
 separateGhost(g);near(q,p);near(bot,p);q.rescuing="0";
 tickRescue(g,.025,()=>assert.fail("unexpected expiry"));
 assert.equal(p.downed.helper,"1");
 survivorInput(g,"2",bot,.025,RULES);
 assert.notEqual(bot.botTask?.kind,"rescue");
});
test("near helper beats recovery; late helper is threatened; new two-second flashlight charge needs preparation or a ward",()=>{
 const run=(delay,cover,ward=false)=>{
  const g=fixture(),p=capture(g),q=g.players[1];
  Object.assign(q,{x:0,z:-9,floor:3,yaw:Math.PI,pitch:0});
  const lamp={...idle,yaw:Math.PI,light:cover};
  ticks(g,Math.round(delay/.025),{1:lamp});
  ticks(g,1,{1:{...lamp,use:true}});
  if(ward){
   const item=addItem(g,"ward",q);ticks(g,Math.round(1.55/.025),{1:lamp,2:{...idle,yaw:0,attack:true}});
   ticks(g,1,{1:{...lamp,ward:item.id},2:{...idle,yaw:0,attack:true}});
   ticks(g,Math.round(1.725/.025),{1:lamp,2:{...idle,yaw:0,attack:true}});assert(q.wardHit);
  }else ticks(g,Math.round(3.3/.025),{1:lamp,2:{...idle,yaw:0,attack:true}});
  return {g,p,q};
 };
 const early=run(0,false);assert.equal(early.g.rescueStats.saved,1);assert.equal(early.p.lives,1);
 const late=run(1.35,false);assert.equal(late.g.rescueStats.saved,0);assert.equal(late.p.lives,0);assert.equal(late.q.lives,0);
 const tooLate=run(1.35,true);assert.equal(tooLate.g.rescueStats.saved,0);
 const covered=run(1.35,true,true);assert.equal(covered.g.rescueStats.saved,1);assert.equal(covered.p.lives,1);assert.equal(covered.g.ghost.catches,1);
});
test("rescue feedback charges time once, distinguishes failure and tells a recovered player to leave",()=>{
 const standing={ghost:false,downed:false,hits:0},down={...standing,downed:true};
 assert.equal(rescueFeedback(standing,down,2,2,18).text,"ล้มแล้ว · หักเวลา 18 วิ");
 assert.equal(rescueFeedback(down,down,2,2,18),null);
 assert.equal(rescueFeedback(down,standing,2,2,18).kind,"saved");
 const expired=rescueFeedback(down,{...standing,hits:1},1,2,18);
 assert.equal(expired.kind,"expired");assert(!expired.text.includes("18"));assert(expired.text.includes("1/2"));
 assert.equal(rescueFeedback(standing,{...standing,hits:1},1,2,18),null);
 assert.equal(rescueFeedback({...standing,ghost:true},{...down,ghost:true},2,2,18),null);
});

test("local trace counts attempts, repeat downs, and the next real quest change without affecting the game",()=>{
 const g=fixture(),trace=rescueTrace(g);
 const p=capture(g),q=g.players[1];trace.tick(.025);
 separateGhost(g);near(q,p);ticks(g,1,{1:{...idle,use:true}});trace.tick(.05);
 ticks(g,119);trace.tick(3.025);
 p.shield=0;capture(g);trace.tick(3.05);
 g.fuses[0].taken=true;trace.tick(3.075);
 const result=trace.finish();
 assert.equal(result.people.find(p=>p.id==="0").captures,2);
 assert.equal(result.repeat10,1);assert.equal(result.attempts,1);
 assert.equal(result.events[0].result,"saved");assert.equal(result.events[1].result,"unresolved");
 assert.equal(result.nextStep,3.05);assert.equal(g.rescueStats.saved,1);
});

test("post-help shield expires after exactly two seconds, not the eight-second spawn shield",()=>{
 const g=fixture(),p=capture(g);separateGhost(g);finishDown(g,p);
 ticks(g,79);assert(p.shield>0);assert(p.rescueShield>0);
 ticks(g,1);close(p.shield,0);assert(!(p.rescueShield>1e-9));
 const solo=fixture({rescuePilot:false});Object.assign(solo.players[0],{lives:2,hits:0});const q=capture(solo);close(q.shield,RULES.injuryTime);
 ticks(solo,40,{0:{...idle,skill:true}});assert(q.shield>.9);assert(!q.rescueShield);
});
test("post-help shield cancels on successful jobs, a spent ward even if it misses, and an aimed live flashlight; not failed skills or ordinary light",()=>{
 const fresh=job=>{const g=fixture({careers:{0:job}}),p=capture(g);separateGhost(g);finishDown(g,p);return [g,p];};
 for(const job of ["runner","blind"]){
   const [g,p]=fresh(job);ticks(g,1,{0:{...idle,skill:true}});
   assert(p.power>0);assert.equal(p.shield,0);assert.equal(p.rescueShield,undefined);
 }
 const [g,p]=fresh("guard");
 ticks(g,1,{0:{...idle,skill:true}});assert(p.shield>1.9);assert.equal(p.power,0);
 p.recharge=3;ticks(g,1,{0:{...idle,skill:true}});assert(p.shield>1.9);
 ticks(g,1,{0:{...idle,light:true,lightLife:lightEpoch(p)}});assert(p.light);assert(p.shield>1.8);
 p.recharge=0;Object.assign(g.ghost,{active:true,floor:3,x:p.x,z:p.z-3,delay:0,stun:0,stunRest:0});
 ticks(g,1,{0:{...idle,light:true,lightLife:lightEpoch(p)}});assert.equal(p.shield,0);
 const [w,q]=fresh("runner");const ward=addItem(w,"ward",q);
 ticks(w,1,{0:{...idle,ward:ward.id}});assert.equal(q.shield,0);assert(!q.items.some(i=>i.id===ward.id));assert.equal(q.wardHit,false);
});
test("medic may cast real independent protection after rescue; other medic protection survives rescue cancellation",()=>{
 const g=fixture({careers:{0:"medic",1:"medic"}}),p=capture(g),q=g.players[1];separateGhost(g);finishDown(g,p);near(q,p);
 ticks(g,1,{0:{...idle,skill:true}});assert.equal(p.rescueShield,undefined);close(p.shield,4);assert(q.shield>3.9);
 const h=fixture({careers:{0:"runner",1:"medic"}}),r=capture(h),s=h.players[1];separateGhost(h);finishDown(h,r);near(s,r);
 ticks(h,1,{1:{...idle,skill:true}});assert(r.shield>3.9);assert(r.rescueShield>0);
 ticks(h,1,{0:{...idle,skill:true}});assert.equal(r.rescueShield,undefined);assert(r.shield>3.9);
});

test("three ordinary E-assisted downs are allowed, fourth actual final-heart strike eliminates permanently",()=>{
 const g=fixture(),p=g.players[0],helper=g.players[1];Object.assign(p,{hits:0,lives:2});
 const fuse=addItem(g,"fuse",p);
 capture(g);assert.equal(p.lives,1);assert.equal(downCount(p),0);assert.equal(g.rescueStats.downs,0);
 for(let n=1;n<=RESCUE_RULES.maxDowns;n++){
   p.shield=0;capture(g);
   assert.ok(p.downed);assert.equal(downCount(p),n);assert.equal(g.rescueStats.downs,n);
   assert.equal(beginDown(g,p,{x:0,z:0,floor:3}),false);assert.equal(downCount(p),n);
   const own=stateFor(g,0),friend=stateFor(g,1),ghost=stateFor(g,2);
   assert.equal(own.players[0].downCount,n);assert.equal(friend.players[0].downCount,n);
   assert.equal(ghost.players[0].downCount,undefined);
   separateGhost(g);near(helper,p);
   ticks(g,1,{1:{...idle,use:true}});assert.equal(p.downed.helper,"1");
   ticks(g,119);
   assert.ok(!p.downed&&!p.eliminated);assert.equal(p.lives,1);assert.equal(downCount(p),n);
   assert.equal(g.rescueStats.saved,n);assert.equal(finishDown(g,p),false);assert.equal(g.rescueStats.saved,n);
   assert.ok(p.items.some(q=>q.id===fuse.id));assert.equal(g.drops.length,0);
 }
 p.shield=0;const time=g.seconds;capture(g);
 assert.ok(p.eliminated);assert.equal(p.lives,0);assert.equal(p.hits,2);assert.ok(!p.downed);
 assert.equal(g.rescueStats.downs,3);assert.equal(g.rescueStats.saved,3);assert.equal(g.rescueStats.expired,0);
 assert.equal(g.ghost.catches,5);close(g.seconds,time-RULES.penalty-.025);
 assert.equal(g.drops.filter(q=>q.item.id===fuse.id).length,1);
 assert.equal(helper.eliminated,false);assert.equal(g.result,"");
 assert.equal(canRescue(g,helper,p),false);assert.notEqual(actionAt(g,helper)?.kind,"rescue");
 separateGhost(g);ticks(g,120,{1:{...idle,use:true}});
 assert.ok(p.eliminated);assert.equal(g.rescueStats.saved,3);
 assert.equal(g.drops.filter(q=>q.item.id===fuse.id).length+helper.items.filter(q=>q.id===fuse.id).length,1);
});
