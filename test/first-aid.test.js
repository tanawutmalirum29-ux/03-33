import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {takeMedkitCache,medkitCount,startFirstAid,firstAidInput,tickFirstAid,interruptFirstAid} from "../src/first-aid.js";
import {beginAttack,attackYaw} from "../src/ghost-combat.js";
import {sanitizeRemoteInput} from "../src/online.js";
const idle={yaw:0,pitch:0,forward:0,right:0,run:false};
const rnd=()=>0;
function setup(opts={}){
 const g=newGame([0,1,2,3],{careers:{0:"medic",2:"medic"},ghostSlot:3,spawnRandom:()=>.5,...opts});
 const [p,q,r]=Object.values(g.players);Object.assign(q,{x:p.x,z:p.z,floor:p.floor,lives:1,hits:1,downCount:2});
 Object.assign(r,{x:p.x,z:p.z,floor:p.floor,lives:1});
 assert(takeMedkitCache(g,p,g.firstAid.points[0]));assert(takeMedkitCache(g,r,g.firstAid.points[0]));
 return {g,p,q,r,item:p.items.find(i=>i.type==="medkit")};
}
test("finite shared caches in each map and every roster size; one ID passes across ordinary inventory",()=>{
 for(const map of [{},{dormV2:true},{map:"hospital"}])for(let n=1;n<=10;n++){
  const g=newGame(Array.from({length:n},(_,i)=>i),{...map,spawnRandom:()=>.5});
  assert.equal(g.firstAid.points.length,medkitCount(n));
  const p=g.players[0],key=g.firstAid.points[0];
  assert(takeMedkitCache(g,p,key));assert(!takeMedkitCache(g,p,key));assert.equal(p.items.filter(i=>i.type==="medkit").length,1);
 }
});
test("one box, one heart, no duplicate target; failed attempts do not reset folds/down count",()=>{
 const {g,p,q,r,item}=setup();
 assert(startFirstAid(g,p,"1",item.id,rnd));
 assert(!startFirstAid(g,r,"1",r.items.find(i=>i.type==="medkit").id,rnd));
 for(let i=0;i<4000&&q.lives<2;i++){
  tickFirstAid(g,.05,rnd);
  const c=p.firstAidPose?.challenge;
  if(c&&c.elapsed/1.8>=c.start)firstAidInput(g,p,{...idle,use:"heal:hit:"+c.seq});
 }
 assert.equal(q.lives,2);assert.equal(q.downCount,2);assert.equal(q.hits,1);assert(!p.items.some(i=>i.id===item.id));assert(!p.firstAidPose&&!q.firstAidPose);
});
test("both sides may interrupt, saved progress is patient and item specific; actual hit clears only recipient progress",()=>{
 const {g,p,q,r,item}=setup();
 assert(startFirstAid(g,p,"1",item.id,rnd));tickFirstAid(g,2,rnd);
 firstAidInput(g,q,{...idle,forward:1});assert(!p.firstAidPose);assert.equal(g.firstAid.progress["1:"+item.id],2);
 assert(startFirstAid(g,p,"2",item.id,rnd));assert.equal(p.firstAidPose.progress,0);firstAidInput(g,p,{...idle,use:"heal:cancel"});
 assert(startFirstAid(g,p,"1",item.id,rnd));assert.equal(p.firstAidPose.progress,2);
 interruptFirstAid(g,p,{hit:true});assert.equal(g.firstAid.progress["1:"+item.id],2);
 interruptFirstAid(g,q,{hit:true});assert.equal(g.firstAid.progress["1:"+item.id],undefined);
 assert(p.items.some(i=>i.id===item.id));
});
test("challenge cancel exposes a fixed point for exactly three seconds and denies restart for 1.5",()=>{
 const {g,p,q,item}=setup();
 assert(startFirstAid(g,p,"1",item.id,rnd));tickFirstAid(g,5,rnd);assert(p.firstAidPose.challenge);
 firstAidInput(g,q,{...idle,run:true});assert(p.firstAidPose,"the retired sprint flag does not move the patient");
 firstAidInput(g,q,{...idle,right:1});assert(!p.firstAidPose);assert.equal(g.questFailures[0].ttl,3);
 assert.equal(g.firstAid.progress["1:"+item.id],5);
 assert(!startFirstAid(g,p,"1",item.id,rnd));tickFirstAid(g,1.5,rnd);assert(startFirstAid(g,p,"1",item.id,rnd));assert.equal(p.firstAidPose.progress,5);
});
test("remote intent rejects fabricated outcome and host validates role and range",()=>{
 const {g,p,q,item}=setup();q.x+=10;
 assert(!startFirstAid(g,p,"1",item.id,rnd));assert(!startFirstAid(g,q,"1",item.id,rnd));
 assert.equal(sanitizeRemoteInput({...idle,use:"heal:success:1",hearts:2,progress:60}).use,false);
 assert.equal(sanitizeRemoteInput({...idle,use:"heal:hit:5"}).use,"heal:hit:5");
 assert(!stateFor(g,3).firstAid);
});
test("same engine step starts self treatment and movement cancels immediately",()=>{
 const {g,p,item}=setup();p.lives=1;
 step(g,{0:{...idle,use:"heal:start:0:"+item.id},1:{...idle},2:{...idle},3:{...idle}},.05);
 assert(p.firstAidPose);step(g,{0:{...idle,forward:1},1:{...idle},2:{...idle},3:{...idle}},.05);
 assert(!p.firstAidPose);
});
test("both hunter slots receive fixed failure marker but survivors never receive private points",()=>{
 const {g,p,q,item}=setup({dormV2:true,secondGhost:{slot:4,type:"doll"}});
 assert(startFirstAid(g,p,"1",item.id,rnd));tickFirstAid(g,5,rnd);
 firstAidInput(g,p,{...idle,use:"heal:hit:"+p.firstAidPose.challenge.seq}); // early miss
 const at={x:p.x,z:p.z,floor:p.floor};p.x+=.3;
 for(const slot of [3,4]){const snap=stateFor(g,slot);assert.equal(snap.questFailures.length,1);assert.equal(snap.questFailures[0].x,at.x);assert.equal(snap.questFailures[0].ttl,3);assert.equal(snap.firstAid,undefined);}
 assert.equal(stateFor(g,1).questFailures,undefined);
 assert.equal(q.lives,1);assert(p.items.some(i=>i.id===item.id));
});
test("disconnect, out-of-range, pause then hit cannot strand a treatment or consume its box",()=>{
 const {g,p,q,item}=setup();
 assert(startFirstAid(g,p,"1",item.id,rnd));tickFirstAid(g,2,rnd);q.x+=10;tickFirstAid(g,.05,rnd);
 assert(!p.firstAidPose&&!q.firstAidPose);assert(p.items.some(i=>i.id===item.id));
 q.x=p.x;assert(startFirstAid(g,p,"1",item.id,rnd));removePlayer(g,1);assert(!p.firstAidPose);assert(p.items.some(i=>i.id===item.id));
});
test("real hunter impact wins over heal completion on the same host tick",()=>{
 const {g,p,q,item}=setup({rescuePilot:true});
 Object.assign(p,{x:.8,z:-8,floor:3});Object.assign(q,{x:0,z:-8,floor:3,lives:1,downCount:0,shield:0});
 Object.assign(g.players[2],{x:14,z:-15,floor:3});
 assert(startFirstAid(g,p,"1",item.id,rnd));
 g.firstAid.progress["1:"+item.id]=59.99;
 const h=g.ghost;Object.assign(h,{x:0,z:-8.5,floor:3,active:true,wakeRemaining:0,delay:0,stun:0,attack:null,frozen:false});
 h.yaw=attackYaw(h,q);assert(beginAttack(h));h.attack.remaining=.01;
 step(g,{0:{...idle},1:{...idle},2:{...idle}},.025);
 assert(q.downed||q.eliminated);assert(!q.firstAidPose&&!p.firstAidPose);assert(p.items.some(i=>i.id===item.id));assert.equal(g.firstAid.progress["1:"+item.id],undefined);
});
test("ordinary team handoff retains medkit ID and interrupted progress for same patient",async()=>{
 const {applyTeamMessage}=await import("../src/team-play.js");
 const {g,p,q,r,item}=setup();r.items=r.items.filter(i=>i.type!=="medkit");
 p.x=0;p.z=-8;q.x=.4;q.z=-8;r.x=.7;r.z=-8;
 assert(startFirstAid(g,p,"1",item.id,rnd));tickFirstAid(g,2,rnd);
 const offered=applyTeamMessage(g,0,{type:"offer",to:2,itemId:item.id});
 assert(offered.ok);const accepted=applyTeamMessage(g,2,{type:"accept",id:offered.offer.id});
 assert(accepted.ok);assert(!p.firstAidPose&&!q.firstAidPose);assert(r.items.some(i=>i===item));assert(!p.items.some(i=>i.id===item.id));
 assert(startFirstAid(g,r,"1",item.id,rnd));assert.equal(r.firstAidPose.progress,2);
});
