import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {fearConditions,initialFear,advanceFear,FEAR_RULES,ghostFearRate,recordFearWitness,witnessSequence,ambientPool} from "../src/fear.js";
import {tickTeamSanity} from "../src/fear-awareness.js";
import {sanityPercent,hostSanityPercent,sanityFear,applySanityBadge} from "../src/sanity-ui.js";
import {heartbeatTarget,heartbeatProximityTarget} from "../src/heartbeat.js";
import {clear,sight,distance} from "../src/floor.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
import {asHunter} from "../src/hunters.js";

const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-7,actual+" != "+expected);
const dark={eligible:true,ambient:false,torch:false,lit:false,companion:false,ghostRate:0,lastHeart:false,witness:0};
function run(prior,seconds,conditions,dt=.1){
 for(let t=0;t<seconds-1e-9;t+=dt)prior=advanceFear(prior,Math.min(dt,seconds-t),conditions);
 return prior;
}
const light={...dark,ambient:true,lit:true},torch={...dark,torch:true,lit:true},friend={...dark,companion:true};
const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
function hostTicks(g,seconds,dt=.1){
 for(let t=0;t<seconds-1e-9;t+=dt)step(g,Object.fromEntries(Object.keys(g.players).map(id=>[id,{...idle}])),Math.min(dt,seconds-t));
}
function meterTicks(g,seconds,dt=.1){for(let t=0;t<seconds-1e-9;t+=dt)tickTeamSanity(g,Math.min(dt,seconds-t));}
function world(map,bot=false){
 const g=newGame([0,1,8,9],{map,dormV2:map==="dorm",ghostSlot:8,secondGhost:{slot:9,type:"doll"},ghostType:"warden",botSlots:bot?[0]:[],rescuePilot:true});
 for(const h of [g.ghost,g.partner])Object.assign(h,{active:false,wakeRemaining:999,delay:0,stun:0,hearts:4,power:0});
 const p=g.players[0],q=g.players[1];
 // This controlled lighting fixture uses the original known ground-floor
 // positions; ordinary rounds now select a random floor.
 Object.assign(p,map==="dorm"?{floor:1,x:-1.05,z:14}:{floor:11,x:0,z:.4});
 q.floor=map==="dorm"?4:13;q.x=0;q.z=0;
 if(p.floor===q.floor)q.floor=map==="dorm"?1:10;
 // Actual dark legal points, not a fabricated light condition.
 if(ambientPool(g,p)>=FEAR_RULES.litPool){
  let point=null;
  for(let x=-30;x<=30&&!point;x++)for(let z=-30;z<=30;z++){
   const at={...p,x,z};
   if(clear(x,z,p.floor,true,true,g)&&ambientPool(g,at)<FEAR_RULES.litPool){point=at;break;}
  }
  assert(point,map+" has dark navigable point");
  Object.assign(p,{x:point.x,z:point.z});
 }
 assert(!fearConditions(g,0).ambient&&!fearConditions(g,0).companion,map+" dark isolated fixture");
 return {g,p,q,h:g.ghost,k:g.partner};
}
const codec=(g,slot)=>{
 const e=new HospitalFrameSender(8),d=new HospitalFrameReceiver(8),m={type:"frame",game:stateFor(g,slot)},p=e.prepare(JSON.stringify(m),100);
 assert(p);e.commit(p,100);const decoded=d.receive(p.packet).message.game;
 assert.deepEqual(decoded.teamSanity,m.game.teamSanity);return decoded;
};

test("new exact rate matrix, smooth distance edges, cap, no free recovery during dark delay, stall-safe",()=>{
 assert.equal(FEAR_RULES.delay,15);assert.equal(FEAR_RULES.rise,.004);
 for(const [d,rate] of [[0,.015],[2,.015],[2.4,.010],[3,.010],[4,.010],[4.4,.005],[5,.005],[6.6,.005],[7,0],[8,0]])near(ghostFearRate(d),rate);
 for(let d=0;d<7;d+=.01)assert(ghostFearRate(d+.01)<=ghostFearRate(d)+1e-9);
 for(const edge of [2,2.4,4,4.4,6.6,7])assert(Math.abs(ghostFearRate(edge+1e-5)-ghostFearRate(edge-1e-5))<1e-5);
 near(run(initialFear(),60,dark).level,.18);
 assert.equal(sanityPercent(run(initialFear(),60,dark)),82);
 near(run(initialFear(),10,{...dark,ghostRate:ghostFearRate(1)}).level,.15);
 assert.equal(sanityPercent(run(initialFear(),10,{...dark,ghostRate:.015})),85);
 near(run(initialFear(),10,{...dark,ghostRate:.010}).level,.10);
 near(run(initialFear(),10,{...dark,ghostRate:.005}).level,.05);
 near(run(initialFear(),10,{...dark,lastHeart:true}).level,.02);
 const mature={...initialFear(),alone:15,level:.2};
 near(run(mature,10,{...dark,ghostRate:.015,lastHeart:true}).level,.4); // capped at .02/sec
 near(run({...initialFear(),level:.2},14,dark).level,.2);
 near(advanceFear(mature,999,{...dark,ghostRate:.015,lastHeart:true}).level,.205);
 near(advanceFear({...mature,alone:14.95},.1,{...dark,ghostRate:.015,lastHeart:true}).level,.20185);
 near(advanceFear(mature,Infinity,dark).level,.2);
});

test("dark exposure pauses through torch or companion toggles; safe regen needs five fresh seconds and max rather than sum",()=>{
 let s=run(initialFear(),12,dark);near(s.alone,12);
 s=run(s,1,torch);near(s.alone,12);near(s.level,0);
 s=run(s,2,friend);near(s.alone,12);near(s.safeTime,2);
 s=run(s,3,dark);near(s.alone,15);near(s.level,0);near(s.safeTime,0);
 s=run(s,10,dark);near(s.level,.04);
 const hurt={...initialFear(),level:.5,lastHeart:true};
 for(const [conditions,rate] of [[light,.008],[friend,.004],[{...light,companion:true},.008]]){
  let state=run(hurt,5,{...conditions,lastHeart:true});near(state.level,.5);
  state=run(state,10,{...conditions,lastHeart:true});near(state.level,.5-10*rate);
 }
 let safe=run(hurt,4.9,light);near(safe.safeTime,4.9);
 safe=advanceFear(safe,.025,{...light,ghostRate:.015});near(safe.safeTime,0);
 safe=run(safe,5,light);near(safe.level,.5+.015*.025);
 safe=run(safe,1,light);near(safe.level,.5+.015*.025-.008);
 near(run(hurt,20,torch).level,.5);
 const torchLastHeart=run(hurt,10,{...torch,lastHeart:true});near(torchLastHeart.level,.52);
 const paused=advanceFear(s,.25,{...dark,eligible:false});near(paused.level,s.level);near(paused.alone,s.alone);near(paused.safeTime,0);
});

for(const map of ["dorm","hospital"]){
 test(map+": exact host 60s dark 82%, 10s near ghost 85% and dual hunters do not stack; compact recipients match",()=>{
  const a=world(map);hostTicks(a.g,60,.1);
  assert.equal(a.g.teamSanity[0],82);
  assert.equal(codec(a.g,0).teamSanity[0],82);
  assert.equal(codec(a.g,1).teamSanity[0],82);
  assert.equal(codec(a.g,8).teamSanity,undefined);assert.equal(codec(a.g,9).teamSanity,undefined);
  const b=world(map);
  for(const h of [b.h,b.k])Object.assign(h,{x:b.p.x,z:b.p.z,floor:b.p.floor,active:true,wakeRemaining:0,delay:0});
  assert(sight(b.p,b.h,b.g));near(fearConditions(b.g,0).ghostRate,.015);
  hostTicks(b.g,10,.1);assert.equal(b.g.teamSanity[0],85);
  b.h.floor=b.p.floor+1;near(fearConditions(b.g,0).ghostRate,.015);
  b.k.type="blackout";b.k.power=5;near(fearConditions(b.g,0).ghostRate,0);
  assert.equal(heartbeatProximityTarget(b.g,b.p),0);assert(heartbeatTarget(b.g,b.p)>0);
  const before=b.g.teamSanity[0];b.p.camera=0;meterTicks(b.g,10);assert.equal(b.g.teamSanity[0],before);
  b.p.camera=null;b.p.downed={remaining:20};meterTicks(b.g,10);assert.equal(b.g.teamSanity[0],before);
  delete b.p.downed;b.p.hidden=301;meterTicks(b.g,1);assert(b.g.teamSanity[0]<=before);
  // Actual engine removes disconnected survivor; no invented restoration
  // or reset for a still-existing player. New rounds correctly start full.
  removePlayer(b.g,0);assert.equal(b.g.teamSanity[0],undefined);assert.equal(b.g.players[0],undefined);
  assert.equal(world(map).g.teamSanity[0],100);
 });
 test(map+": actual visible companions only, per-player witness token cooldown and exact 8% once",()=>{
  const {g,p,q,h,k}=world(map);
  Object.assign(q,{x:p.x,z:p.z,floor:p.floor});
  Object.assign(h,{x:p.x,z:p.z,floor:p.floor,active:true,wakeRemaining:0,delay:0});
  Object.assign(k,{x:p.x,z:p.z,floor:p.floor,active:true,wakeRemaining:0,delay:0});
  assert(fearConditions(g,0).companion);q.floor=p.floor+1;assert(!fearConditions(g,0).companion);q.floor=p.floor;
  // Two actual hunter event paths can see the same attack witness in one
  // frame; token and cooldown must reject the second identical shock.
  recordFearWitness(g,q);asHunter(g,k,()=>recordFearWitness(g,q));
  assert.equal(witnessSequence(g,0),1);
  const first=advanceFear(initialFear(),0,{...dark,witness:1});near(first.level,.08);
  near(advanceFear(first,0,{...dark,witness:1}).level,.08);
  tickTeamSanity(g,.025);assert.equal(g.teamSanity[0],92);
  recordFearWitness(g,q);assert.equal(witnessSequence(g,0),1);
  meterTicks(g,9.95);recordFearWitness(g,q);assert.equal(witnessSequence(g,0),1);
  meterTicks(g,.025);recordFearWitness(g,q);assert.equal(witnessSequence(g,0),2);
  assert.equal(stateFor(g,8).fearWitness,undefined);assert.equal(stateFor(g,9).fearWitness,undefined);
 });
}

test("a visible hunter briefly approaching between 5Hz samples immediately breaks an in-progress safe dwell",()=>{
 const {g,p,q,h}=world("hospital");
 Object.assign(h,{x:p.x,z:p.z,floor:p.floor,active:true,wakeRemaining:0});
 meterTicks(g,10);assert.equal(g.teamSanity[0],85);
 h.active=false;Object.assign(q,{x:p.x,z:p.z,floor:p.floor});
 meterTicks(g,4.9);assert.equal(g.teamSanity[0],85);
 h.active=true;tickTeamSanity(g,.025);h.active=false; // never spans a .2s full sample
 meterTicks(g,1);assert.equal(g.teamSanity[0],85,"brief genuine threat must reset dwell rather than grant immediate recovery");
 meterTicks(g,5);assert(g.teamSanity[0]>85);
});

test("bot receives the same authoritative stress formula, not packet-supplied sanity; quantized wire and visual-only interpolation",()=>{
 const {g,p,h}=world("dorm",true);
 Object.assign(h,{x:p.x,z:p.z,floor:p.floor,active:true,wakeRemaining:0,delay:0});
 meterTicks(g,10);assert.equal(g.teamSanity[0],85);
 assert.equal(hostSanityPercent({level:.123456}),87.7);assert.equal(sanityPercent({level:.123456}),88);
 assert.equal(codec(g,0).teamSanity[0],85);
 const attrs={},style={};
 const badge={dataset:{},style:{setProperty:(k,v)=>style[k]=v},setAttribute:(k,v)=>attrs[k]=v,closest:()=>null};
 applySanityBadge(badge,100,0);applySanityBadge(badge,85,100);
 assert.equal(attrs["aria-valuenow"],"100");assert.equal(style["--sanity-loss"],"0%");assert.equal(style["--sanity"],"1");
 applySanityBadge(badge,85,180);assert.equal(attrs["aria-valuenow"],"93");assert.equal(style["--sanity-loss"],"7.5%");assert.equal(style["--sanity"],"0.925");
 applySanityBadge(badge,85,260);assert.equal(attrs["aria-valuenow"],"85");assert.equal(style["--sanity"],"0.85");assert.equal(style["--sanity-loss"],"15%");
 applySanityBadge(badge,84.9,270);applySanityBadge(badge,84.9,350);assert.equal(attrs["aria-valuenow"],"85");assert.equal(style["--sanity"],"0.8495","brain darkening changes even while rounded accessibility value is unchanged");
 near(sanityFear(g,p),.15); // visual interpolation never changed host state
});
