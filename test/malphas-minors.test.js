import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {normalizeMinorPerks,applyMinorPerks} from "../src/minor-perks.js";
import {observeDeception,deceptionMissMultiplier,beforePriceMovement,afterPriceMovement,trackDevilPatience,resetDevilPatience,tickMalphasMinor,malphasMinorView} from "../src/malphas-minor-tactics.js";
import {beginAttack} from "../src/ghost-combat.js";
import {hunterMinorView} from "../src/hunter-minor-tactics.js";
const idle={yaw:-Math.PI,pitch:0,forward:0,right:0},see=()=>true,dark=()=>false;
function setup(type="malphas",job="raven",perks=["perfectDeception","priceOfEscape"]){
 const game=newGame([0,1,2],{map:"dorm",dormV2:true,ghostSlot:0,ghostType:type,careers:{1:job},ghostMinorPerks:perks,spawnRandom:()=>.5});
 const g=game.ghost,p=game.players[1];
 Object.assign(g,{x:-22.5,z:-15.5,floor:3,active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,yaw:0,pitch:0});
 Object.assign(p,{x:g.x,z:g.z+2,floor:3,shield:0,lives:2});
 Object.assign(game.players[2],{x:-15,z:-10,floor:4,shield:0,lives:2});
 const tick=(input={},dt=.025,other={})=>step(game,{0:{...idle,...input},1:{...idle,...other},2:{...idle}},dt);
 const tap=(kind)=>tick({malphasActions:[{kind,revision:g.malphasChargeSeq||0,yaw:-Math.PI,pitch:0}]});
 return {game,g,p,tick,tap};
}
test("transferable two slots; actual held miss after a visible dodge gets 30% recovery and one 20s cooldown",()=>{
 assert.deepEqual(normalizeMinorPerks("hunters",["perfectDeception","priceOfEscape","devilsPatience"]),["perfectDeception","priceOfEscape"]);
 assert.equal(normalizeMinorPerks("survivors",["devilsPatience"]).length,0);
 const {game,g,p,tap,tick}=setup();tap("start");tick({},.05);tick({},.25,{yaw:0,right:1,skill:true});tick({},.1);
 tap("release");tick({},.35);
 assert.equal(p.lives,2);assert.equal(g.attack?.outcome,"miss");assert(Math.abs(g.attack.duration-1.26)<1e-8);
 assert.equal(stateFor(game,0).hunterMinor.minorNotice.kind,"deception");
 assert.equal(stateFor(game,1).hunterMinor,undefined);
});
test("perfect deception requires genuine visible mobility displacement during windup, miss only, no repeat before cooldown",()=>{
 const {game,g,p}=setup("warden","raven",["perfectDeception"]);assert(beginAttack(g));
 const dodge=(visible=see)=>{
   const b=beforePriceMovement(game,p,[g],visible);p.animation={kind:"ravenDodge"};p.x+=.32;
   afterPriceMovement(game,p,b,visible);
 };
 // Ordinary visible walking does not qualify even when a true swing misses.
 const ordinary=beforePriceMovement(game,p,[g],see);p.x+=.35;afterPriceMovement(game,p,ordinary,see);
 assert.equal(deceptionMissMultiplier(g,"miss"),1);
 g.attack=null;assert(beginAttack(g));dodge();assert.equal(deceptionMissMultiplier(g,"miss"),.7);assert.equal(deceptionMissMultiplier(g,"miss"),1);
 tickMalphasMinor(g,19);g.attack=null;assert(beginAttack(g));dodge();assert.equal(deceptionMissMultiplier(g,"miss"),1);
 tickMalphasMinor(g,1);g.attack=null;assert(beginAttack(g));dodge();assert.equal(deceptionMissMultiplier(g,"hit"),1);
 g.attack=null;assert(beginAttack(g));dodge(dark);assert.equal(deceptionMissMultiplier(g,"miss"),1);
});
test("actual ordinary walking during Malphas held windup then real miss never gives the perk",()=>{
 const {game,g,p,tap,tick}=setup("malphas","runner",["perfectDeception"]);
 tap("start");tick({},.5,{yaw:-Math.PI,forward:1});
 assert(p.z-g.z>3);tap("release");tick({},.35);
 assert.equal(p.lives,2);assert.equal(g.attack?.outcome,"miss");assert.equal(g.attack.duration,1.8);
 assert.equal(stateFor(game,0).hunterMinor,null);
});
test("real boosted Runner and Guard mobility observed during hold qualify, not ordinary movement",()=>{
 for(const role of ["runner","guard"]){
   const {g,p,tap,tick}=setup("malphas",role,["perfectDeception"]);
   tap("start");tick({},.05);tick({},.35,{yaw:-Math.PI,forward:1,skill:true});tick({},.1);
   tap("release");tick({},.35);assert.equal(p.lives,2);assert.equal(g.attack?.outcome,"miss");assert(Math.abs(g.attack.duration-1.26)<1e-8,role);
 }
});
test("actual witnessed Kairos rewind during held windup qualifies without exposing its anchor",()=>{
 const {game,g,p,tap,tick}=setup("malphas","kairos",["perfectDeception"]);
 p.z=g.z+3.6;
 tick({},.025,{skill:true});tick({},.5,{yaw:0,forward:1});
 assert(p.z-g.z<2.2);tap("start");tick({},.25);tick({},.025,{skill:true});assert.equal(p.rewindSeq,1);
 tap("release");tick({},.35);
 assert.equal(p.lives,2);assert.equal(g.attack?.outcome,"miss");assert(Math.abs(g.attack.duration-1.26)<1e-8);
 assert.equal(stateFor(game,1).hunterMinor,undefined);
});
test("price of escape actual Raven dodge marks frozen last visible silhouette, not live movement or another viewer",()=>{
 const {game,g,p,tick}=setup("warden","raven",["priceOfEscape"]);
 tick({},.025,{yaw:0,right:1,skill:true});
 const cue=hunterMinorView(game,g)?.silhouette;assert(cue,"actual physical Raven displacement is witnessed");
 assert.equal(cue.remaining,2.5);assert.equal(stateFor(game,1).hunterMinor,undefined);
 assert(!Object.hasOwn(cue,"slot")&&!Object.hasOwn(cue,"target")&&!Object.hasOwn(cue,"motionX"));
 const frozen={x:cue.x,z:cue.z};tick({},.3);
 assert(Math.hypot(p.x-frozen.x,p.z-frozen.z)>.5);const still=hunterMinorView(game,g).silhouette;
 assert.deepEqual({x:still.x,z:still.z},frozen);
 tick({},2.3);assert.equal(hunterMinorView(game,g),null);
});
test("ordinary movement, blocked skill and wholly unseen skill never reveal a silhouette; if seen before loss only last observed point",()=>{
 const {game,g,p}=setup("warden","guard",["priceOfEscape"]);
 const owners=[g],b=beforePriceMovement(game,p,owners,see);p.x+=.5;afterPriceMovement(game,p,b,see);assert.equal(malphasMinorView(game,g),null);
 const hidden=setup("warden","raven",["priceOfEscape"]),h=hidden.g,q=hidden.p;
 let sample=beforePriceMovement(hidden.game,q,[h],dark);q.animation={kind:"ravenDodge"};q.x+=.6;afterPriceMovement(hidden.game,q,sample,dark);assert.equal(malphasMinorView(hidden.game,h),null);
 const last=setup("warden","raven",["priceOfEscape"]);sample=beforePriceMovement(last.game,last.p,[last.g],see);
 const x=last.p.x,z=last.p.z;last.p.animation={kind:"ravenDodge"};last.p.x+=.5;afterPriceMovement(last.game,last.p,sample,dark);
 const marker=malphasMinorView(last.game,last.g).silhouette;assert.equal(marker.x,x);assert.equal(marker.z,z);
});
test("Devil's Patience requires 20s net traveled same target, once per chase, 60 sec; cannot farm from false instantaneous velocity or oscillation",()=>{
 const {game,g,p}=setup("warden","runner",["devilsPatience"]);g.recharge=80;
 let reductions=0;const reduce=h=>{h.recharge*=.75;reductions++;return true;};
 trackDevilPatience(game,g,.025,see,reduce);
 // Last-frame velocity could be forged by oscillating collision resolution,
 // but neither stagnant nor sub-metre back/forth gives net traveled distance.
 for(let i=0;i<800;i++){g.motionZ=100;p.motionZ=100;g.z+=(i%2?.1:-.1);trackDevilPatience(game,g,.025,see,reduce);}
 assert.equal(reductions,0);
 // Consecutive real displacement toward the same moving target.
 for(let i=0;i<19;i++){g.z+=.9;p.z+=.9;trackDevilPatience(game,g,1,see,reduce);}
 assert.equal(reductions,0);
 for(let i=0;i<3&&!reductions;i++){g.z+=.9;p.z+=.9;trackDevilPatience(game,g,1,see,reduce);}
 assert.equal(reductions,1);assert.equal(g.recharge,60);
 tickMalphasMinor(g,61);
 for(let i=0;i<30;i++){g.z+=.9;p.z+=.9;trackDevilPatience(game,g,1,see,reduce);}
 assert.equal(reductions,1,"one reduction per chase even after cooldown");
 resetDevilPatience(g);trackDevilPatience(game,g,1,see,reduce);
 for(let i=0;i<20;i++){g.z+=.9;p.z+=.9;trackDevilPatience(game,g,1,see,reduce);}
 assert.equal(reductions,2);assert.equal(g.recharge,45);
});
test("a different observed target or sight loss resets the uninterrupted chase, no hidden tracking",()=>{
 const {game,g,p}=setup("warden","runner",["devilsPatience"]);let hit=0;const reduce=()=>{hit++;return true;};
 trackDevilPatience(game,g,1,see,reduce);for(let i=0;i<15;i++){g.z+=.9;p.z+=.9;trackDevilPatience(game,g,1,see,reduce);}
 trackDevilPatience(game,g,1,dark,reduce);
 for(let i=0;i<10;i++){g.z+=.9;p.z+=.9;trackDevilPatience(game,g,1,see,reduce);}assert.equal(hit,0);
});
test("actual hospital movement sustains a real same-player chase over 20s and reduces remaining physical role cooldown",()=>{
 const game=newGame([0,1,2],{map:"hospital",ghostSlot:0,ghostType:"malphas",ghostMinorPerks:["devilsPatience"],mapScope:"full",spawnRandom:()=>.5});
 const g=game.ghost,p=game.players[1],center={x:61,z:-47},r=6,dt=.025,omega=3/r,offset=.45;
 const point=a=>({x:center.x+r*Math.cos(a),z:center.z+r*Math.sin(a),floor:11});
 Object.assign(g,point(0),{active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,recharge:25,yaw:0,pitch:0});
 Object.assign(p,point(offset),{shield:0,lives:2});Object.assign(game.players[2],{x:0,z:0,floor:12,shield:0});
 function input(actor,q,base){
   const d=Math.hypot(actor.x-q.x,actor.z-q.z);
   return {yaw:Math.atan2(actor.x-q.x,actor.z-q.z),pitch:0,forward:Math.min(1,d/(base*dt)),right:0};
 }
 let first=null,error=0;
 for(let i=1;i<=840;i++){
   const t=i*dt,ga=point(t*omega),pa=point(t*omega+offset);
   // Only movement axes and camera; coordinates are never assigned after
   // the initial legal fixture. Host collision resolves every .025s slice.
   step(game,{0:input(g,ga,4.5),1:input(p,pa,3.8),2:{...idle}},dt);
   error=Math.max(error,Math.hypot(g.x-ga.x,g.z-ga.z),Math.hypot(p.x-pa.x,p.z-pa.z));
   if(hunterMinorView(game,g)?.minorNotice?.kind==="patience"&&first===null)first=t;
 }
 assert(error<.03,"the real host loop must remain physically traversable");
 assert(first>=20&&first<20.1,first+"");
 assert(Math.abs(g.recharge-2.75625)<1e-5);assert.equal(p.lives,2);
});
test("Price of Escape detects a boosted Runner over multiple real slices and physical Guard dash",()=>{
 for(const role of ["runner","guard"]){
   const {game,g,p,tick}=setup("warden",role,["priceOfEscape"]);
   const before={x:p.x,z:p.z};tick({},.10,{yaw:-Math.PI,forward:1,skill:true});
   assert(Math.hypot(p.x-before.x,p.z-before.z)>.14);
   const marker=stateFor(game,0).hunterMinor?.silhouette;assert(marker,role);
   assert(marker.remaining>2.3&&marker.remaining<=2.5);
 }
});
test("no qualifying displacement crosses an unobserved gap in a real mobility episode",()=>{
 const {game,g,p}=setup("warden","raven",["perfectDeception"]);
 assert(beginAttack(g));p.animation={kind:"ravenDodge"};
 let b=beforePriceMovement(game,p,[g],see);p.x+=.1;afterPriceMovement(game,p,b,see);
 // Hidden locomotion and reappearance cannot be added to the earlier
 // visible samples even if the same skill episode is still animating.
 b=beforePriceMovement(game,p,[g],dark);p.x+=1;afterPriceMovement(game,p,b,dark);
 b=beforePriceMovement(game,p,[g],dark);p.x+=.05;afterPriceMovement(game,p,b,see);
 b=beforePriceMovement(game,p,[g],see);p.x+=.05;afterPriceMovement(game,p,b,see);
 assert.equal(deceptionMissMultiplier(g,"miss"),1);
});
