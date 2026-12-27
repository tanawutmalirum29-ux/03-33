import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {target,done} from "../src/dorm-quests.js";
import {hospitalEscapePlans} from "../src/hospital.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {exitIsOpen,exitOpeningState,EXIT_OPEN_SECONDS} from "../src/exit-opening.js";
import {beginAttack,attackYaw} from "../src/ghost-combat.js";
import {sanitizeRemoteInput} from "../src/online.js";
const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use:false};
const input=(changes={})=>({...idle,...changes});
const tick=(g,slots,seconds)=>{
 const quantum=.05;
 for(let t=0;t<seconds-1e-9;t+=quantum){
  const frame=Object.fromEntries(slots.map(i=>[i,input()]));
  step(g,frame,Math.min(quantum,seconds-t));
 }
};
const tap=(g,slot,changes={})=>step(g,{[slot]:input({use:true,...changes})},.05);
function setupDorm(){
 const g=newGame([0,1,2,3],{dormV2:true,ghostSlot:3,ghostType:"warden",rescuePilot:true});
 Object.assign(g.ghost,{active:true,delay:999,wakeRemaining:0});
 g.dorm.done.push("report","frontKey","rearKey","fireKey");g.dorm.power=1;
 const stand=(slot,id)=>Object.assign(g.players[slot],target(g,id).stand);
 return {g,stand};
}
const near=(n,want)=>assert.ok(Math.abs(n-want)<1e-6,`${n} ≠ ${want}`);

test("real host input opens separate exits concurrently, one worker per route, exact 50 sec retained across cancellation and handoff",()=>{
 const {g,stand}=setupDorm();
 stand(0,"front");stand(1,"front");stand(2,"rear");
 step(g,{0:input({use:true}),1:input({use:true}),2:input({use:true})},.05);
 assert.equal(exitOpeningState(g,"front").owner,0);assert.equal(exitOpeningState(g,"rear").owner,2);
 assert(!g.players[1].exitPose);
 tick(g,[0,1,2],24);
 near(exitOpeningState(g,"front").elapsed,24);near(exitOpeningState(g,"rear").elapsed,24);
 // Tapping other than owner has no effect. Leaving movement cancels in the
 // same frame and the other route continues uninterrupted.
 step(g,{0:input({forward:1}),1:input(),2:input()},.05);
 assert(!g.players[0].exitPose);assert.equal(exitOpeningState(g,"front").owner,null);
 near(exitOpeningState(g,"front").elapsed,24);
 tick(g,[0,1,2],2);near(exitOpeningState(g,"front").elapsed,24);
 step(g,{0:input(),1:input({use:true}),2:input()},.05);
 assert.equal(exitOpeningState(g,"front").owner,1);
 tick(g,[0,1,2],25.95);assert(!exitIsOpen(g,"front"));
 tick(g,[0,1,2],.05);
 assert(exitIsOpen(g,"front")&&exitIsOpen(g,"rear"));
 assert(done(g,"front")&&done(g,"rear"));
 assert.equal(exitOpeningState(g,"front").elapsed,EXIT_OPEN_SECONDS);
 assert(!g.players[1].escaped&&!g.players[1].exitPose);assert.equal(g.result,"");
 // No half-time gate: under 60 seconds of gameplay, actual interact can
 // leave; no teammate is spirited away, and different routes are recorded.
 assert(g.team.time<60);
 tap(g,1);assert(g.players[1].escaped);assert(!g.players[2].escaped);
 tap(g,2);assert(g.players[2].escaped);assert.equal(g.result,"");
 removePlayer(g,0);assert.equal(g.result,"won");
 assert.equal(g.roundOutcome.escaped,2);assert.equal(g.roundOutcome.total,3);assert.equal(g.roundOutcome.winner,"survivors");
 assert.equal(g.roundOutcome.survivors[1].escapeRoute,"front");assert.equal(g.roundOutcome.survivors[2].escapeRoute,"rear");
});

test("genuine first hit, explicit remote cancel, missing input and disconnect each release opening without deleting progress",()=>{
 const {g,stand}=setupDorm();stand(0,"front");stand(1,"front");
 // Keep second survivor far from the genuine melee target initially.
 g.players[1].z-=4;
 tap(g,0);tick(g,[0],3);
 assert(g.players[0].exitPose);near(exitOpeningState(g,"front").elapsed,3);
 const p=g.players[0],hunter=g.ghost;
 Object.assign(hunter,{x:p.x,z:p.z,floor:p.floor,v2:true,active:true,delay:0,stun:0,attack:null,frozen:false,power:0});
 hunter.yaw=attackYaw(hunter,p);assert(beginAttack(hunter));hunter.attack.remaining=.01;
 step(g,{0:input()},.025);
 assert.equal(p.hits,1);assert(!p.exitPose);assert.equal(exitOpeningState(g,"front").owner,null);
 near(exitOpeningState(g,"front").elapsed,3.025);
 hunter.delay=999;
 stand(1,"front");tap(g,1);tick(g,[0,1],1);
 const accrued=exitOpeningState(g,"front").elapsed;
 const cancel=sanitizeRemoteInput(input({use:"exit:cancel",exitOpenings:{front:{open:true,elapsed:50}},elapsed:50}));
 assert.equal(cancel.use,"exit:cancel");assert(!cancel.exitOpenings&&!cancel.elapsed);
 step(g,{0:input(),1:cancel},.05);
 assert(!g.players[1].exitPose);near(exitOpeningState(g,"front").elapsed,accrued);
 tap(g,1);step(g,{0:input()},.05);
 assert.equal(exitOpeningState(g,"front").owner,null);
 near(exitOpeningState(g,"front").elapsed,accrued);
 tap(g,1);removePlayer(g,1);assert.equal(exitOpeningState(g,"front").owner,null);
 near(exitOpeningState(g,"front").elapsed,accrued);
 assert(!exitIsOpen(g,"front"));
});
test("hunter snapshots never reveal remote active exit site, owner, or increasing progress",()=>{
 const {g,stand}=setupDorm();stand(0,"front");tap(g,0);tick(g,[0],1);
 Object.assign(g.ghost,{floor:3,x:0,z:0,v2:true});
 const unseen=stateFor(g,3);
 assert.deepEqual(unseen.exitOpenings.front,{open:false});
 assert.deepEqual(unseen.exitOpenings.rear,{open:false});
 assert.deepEqual(unseen.exitOpenings.fire,{open:false});
 assert(!unseen.players[0].exitPose);
 const teammate=stateFor(g,1).exitOpenings.front;
 assert.equal(teammate.elapsed,1);assert.equal(teammate.owner,0);assert.equal(teammate.open,false);
 assert.equal(teammate.point.floor,1);
 assert(!Object.hasOwn(teammate,"nextSound"));
});
test("hospital opening uses same host clock and one-person escape does not terminate the round",()=>{
 const g=newGame([0,1,2],{map:"hospital",ghostSlot:2,questEnabled:true});
 Object.assign(g.ghost,{active:true,delay:999,wakeRemaining:0});
 const h=g.hospital;completeCaseFixture(h);g.installed=2;
 const [plan]=hospitalEscapePlans(h);h.routeProgress[0]=plan.prep.length;
 Object.assign(g.players[0],{x:plan.exit.x,z:plan.exit.z,floor:plan.exit.floor});
 tap(g,0);assert(g.players[0].exitPose);
 tick(g,[0],49.95);assert(!exitIsOpen(g,0));
 tick(g,[0],.05);assert(exitIsOpen(g,0));assert.equal(g.result,"");
 assert.equal(h.routeReadyAt[0]>0,true);assert(h.routes.includes(0));
 assert(!g.players[0].escaped);assert(g.elapsedPlay<52);
 tap(g,0);assert(g.players[0].escaped);assert(!g.players[1].escaped);assert.equal(g.result,"");
 g.seconds=.01;step(g,{},.05);
 assert.equal(g.result,"won");assert.equal(g.roundOutcome.escaped,1);
 assert.equal(g.roundOutcome.total,2);assert.equal(g.roundOutcome.winner,"draw");
 assert.equal(g.roundOutcome.survivors[0].escapeRoute,0);
});

test("Task Link shock interrupts new opening, never prevents escape through an already opened route",async()=>{
 const {lockTaskLinkActor,taskLinkLocked}=await import('../src/task-link-lock.js');
 const {g,stand}=setupDorm();stand(0,'front');stand(1,'rear');tap(g,0);tick(g,[0],50);assert(exitIsOpen(g,'front'));
 lockTaskLinkActor(g,g.players[0],5);lockTaskLinkActor(g,g.players[1],5);assert(taskLinkLocked(g,g.players[0]));
 tap(g,1);assert(!g.players[1].exitPose);tap(g,0);assert(g.players[0].escaped);
});
