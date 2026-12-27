import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {jobs,activate} from "../src/abilities.js";
import {MAGICIAN,magicianInvisible,magicianDecoyEntries,magicianReady,magicianTeamDecoys} from "../src/magician.js";
import {attackTarget,attackPreviewTarget,attackRules,attackYaw,beginAttack,tickAttack} from "../src/ghost-combat.js";
import {ghostCanSee,hunterVisible} from "../src/hearing.js";
import {bloodMarksFor} from "../src/blood-trail.js";
import {clear,distance,sight} from "../src/floor.js";
import {F1} from "../src/hospital-plan.js";
import {skillPresentation} from "../src/skill-ui.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {createPracticeGame} from "../src/practice.js";
import {applyPracticeCommand} from "../src/practice-sandbox.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";

const dt=.025, idle={yaw:0,pitch:0,forward:0,right:0,light:false};
function fixture(map,opts={}){
 const game=newGame([0,1,8,9],{map,dormV2:map==="dorm",ghostSlot:8,ghostType:"warden",ghostPerk:"silent",careers:{0:"magician"},
  secondGhost:{slot:9,type:"doll",perk:"silent"},rescuePilot:true,investigation:true,spawnRandom:()=>.35,...opts});
 const h=game.ghost,p=game.players[0],q=game.players[1],other=game.partner,[x,z,floor]=map==="dorm"?[8,-6,2]:[0,0,F1];
 Object.assign(p,{x,z,floor,yaw:0,shield:0,light:false});
 Object.assign(q,{x,z:z+3,floor,shield:0});
 for(const g of [h,other])Object.assign(g,{x,z:z-2.4,floor,yaw:0,active:true,wakeRemaining:0,skillLock:20,recharge:20,delay:0,stun:0});
 assert(clear(p.x,p.z,p.floor,true,true,game));assert(sight(h,p,game));return {game,p,q,h,other};
}
const decoy=game=>magicianDecoyEntries(game)[0]?.[1];
const direction=(yaw)=>({...idle,yaw,forward:1});
function tick(game,n,input={}){for(let i=0;i<n;i++)step(game,structuredClone(input),dt);}
for(const map of ["dorm","hospital"]){
 test(map+": ordinary input casts one silent decoy; both hunters see only fake and blood stays on real wounded body",()=>{
  const {game,p,h,other}=fixture(map);p.lives=1;
  const initial=Object.keys(game.players);
  step(game,{0:{...idle,skill:true}},dt);
  assert(magicianInvisible(p));assert.equal(p.recharge,45);assert.equal(p.power,5);assert(decoy(game));assert(!ghostCanSee(h,p,game));assert(!hunterVisible(h,p,game));
  assert.deepEqual(Object.keys(game.players),initial);
  const d=decoy(game),start={x:d.x,z:d.z,floor:d.floor};
  tick(game,16,{0:direction(Math.PI)});
  assert(distance(d,start)>.30);assert(distance(p,d)>.5);
  assert(clear(d.x,d.z,d.floor,true,true,game));
  for(const slot of [8,9]){
   const view=stateFor(game,slot);assert.deepEqual(Object.keys(view.players),initial);
   assert.equal(view.players[0].x,d.x);assert.equal(view.players[0].z,d.z);
   assert.equal(view.magicianDecoys,undefined);assert.equal(view.players[0].owner,undefined);
   assert.equal(view.players[0].job,"magician");assert.notEqual(view.players[0].z,p.z);
   assert(view.bloodMarks.some(m=>Math.hypot(m.x-p.x,m.z-p.z)<.025),"real body blood");
   const sender=new HospitalFrameSender(1),receiver=new HospitalFrameReceiver(1),msg=JSON.stringify({type:"frame",game:view});
   const packet=sender.prepare(msg,0);assert(packet);sender.commit(packet,0);const received=receiver.receive(packet.packet);assert(received);
   assert.equal(received.message.game.players[0].z,d.z);
  }
  const sound=h.noises.filter(e=>e.kind==="walk"||e.kind==="run");
  assert(sound.length,"real footsteps heard");
  assert(sound.every(e=>String(e.slot)==="0"&&Math.abs(e.z-d.z)>.01));
  const teammate=stateFor(game,1);assert.equal(teammate.players[0].z,p.z);assert.equal(teammate.magicianDecoys[0].z,d.z);
  assert.equal(magicianTeamDecoys(game,p).length,1);
  // Holding repeated skill taps cannot create an extra decoy or reset clock.
  tick(game,40,{0:{...idle,skill:true}});
  assert.equal(decoy(game),d);assert(p.recharge<45&&p.power<5);
  tick(game,144);
  assert.equal(p.power,0);assert(!magicianInvisible(p));assert(!decoy(game));
  assert(Math.abs(p.recharge-40)<1e-8);assert.equal(skillPresentation(p).state,"cooldown");
 });
 test(map+": phantom contact consumes only one miss; real invisible survivor remains a physical hit",()=>{
  const {game,p,h}=fixture(map);activate(game,p);const d=decoy(game);
  Object.assign(h,{x:p.x,z:p.z-1,floor:p.floor,yaw:0});
  // Both bodies share the exact cast point at the first contact. The
  // illusion takes this strike once, not two impacts or a blood wipe.
  assert.equal(attackTarget(game)[1],d);const hearts=p.lives,seconds=game.seconds;
  assert(beginAttack(h));assert.equal(tickAttack(game,attackRules(h).windup),null);
  assert.equal(h.attack.outcome,"miss");assert.equal(h.attack.duration,attackRules(h).recovery);
  assert.equal(p.lives,hearts);assert.equal(h.catches,0);assert.equal(game.seconds,seconds);assert(!decoy(game));assert(magicianInvisible(p));
  assert.deepEqual(stateFor(game,8).players[0],{obscured:true});
  // Advance the actual host miss recovery then attack the real location.
  for(let i=0;i<70&&h.attack;i++)step(game,{},dt);
  assert(!h.attack);assert(magicianInvisible(p));
  const yaw=attackYaw(h,p);assert.equal(attackTarget(game,yaw)[1],p);assert.equal(attackPreviewTarget(game,yaw),null);
  step(game,{8:{...idle,yaw:yaw-Math.PI,attack:true}},dt);
  for(let i=0;i<50&&!h.catches;i++)step(game,{},dt);
  assert.equal(h.catches,1);assert.equal(p.lives,hearts-1);assert.equal(h.attack.duration,2.8);assert(magicianInvisible(p));
  assert(!ghostCanSee(h,p,game));assert.equal(stateFor(game,8).players[0].x,undefined);
 });
 test(map+": bot magician uses real skill, hunter AI can detect only decoy by sight",()=>{
  const {game,p,h}=fixture(map,{botSlots:[0]});p.items=[];
  h.z=p.z-4;
  step(game,{},dt);assert(magicianInvisible(p));assert(decoy(game));assert(!ghostCanSee(h,p,game));
  assert(ghostCanSee(h,decoy(game),game));
  // Removing invisible real player from the AI's visual candidate set
  // does not disable hearing, physical collisions or ordinary attacks.
  assert(!hunterVisible(h,p,game));assert(hunterVisible(h,decoy(game),game));
 });
 test(map+": actual hunter bot pursues phantom and misses while the real player escapes",()=>{
  const game=newGame([0,1],{map,dormV2:map==="dorm",ghostType:"warden",ghostPerk:"silent",careers:{0:"magician"},spawnRandom:()=>.4,investigation:true,rescuePilot:true});
  const h=game.ghost,p=game.players[0],q=game.players[1],[x,z,floor]=map==="dorm"?[8,-6,2]:[0,0,F1];
  Object.assign(p,{x,z,floor,yaw:0,shield:0});q.floor=map==="dorm"?3:12;
  Object.assign(h,{x,z:z-3.2,floor,yaw:0,active:true,wakeRemaining:0,skillLock:20,recharge:20});
  step(game,{0:{...idle,skill:true}},dt);
  const created=decoy(game);assert(created);assert(magicianInvisible(p));
  assert.equal(h.trail.x,created.x);assert.equal(h.trail.z,created.z);
  // The AI chooses its actual target and reaches the moving clone via its
  // normal path and windup. The living magician moves in the other direction.
  for(let i=0;i<100&&decoy(game);i++)step(game,{0:{...direction(Math.PI),run:true}},dt);
  assert(!decoy(game));assert.equal(h.attack.outcome,"miss");assert.equal(h.attack.duration,attackRules(h).recovery);
  assert.equal(p.lives,2);assert.equal(p.hits,0);assert.equal(h.catches,0);assert(magicianInvisible(p));
 });
 test(map+": decoy walks legally around collision, expiry and disconnect remove with no stale participant",()=>{
  const {game,p}=fixture(map);activate(game,p);const initial=Object.keys(game.players);
  for(let i=0;i<199;i++){
   step(game,{},dt);const d=decoy(game);assert(d);
   assert(clear(d.x,d.z,d.floor,true,true,game));
   assert.deepEqual(Object.keys(game.players),initial);
  }
  step(game,{},dt);assert(!decoy(game));assert(!magicianInvisible(p));
  assert(!magicianReady(game,p));p.recharge=0;step(game,{0:{...idle,skill:true}},dt);assert(decoy(game));assert(magicianInvisible(p));
  removePlayer(game,0);assert(!decoy(game));assert(!game.players[0]);
 });
}
test("practice player can select and cast magician, admin restore clears the phantom and cooldown",()=>{
 const game=createPracticeGame({map:"hospital",side:"human",job:"magician",count:0});
 const p=game.players[0];assert.equal(p.job,"magician");
 step(game,{0:{...idle,skill:true}},dt);assert(magicianInvisible(p));assert(decoy(game));
 const result=applyPracticeCommand(game,{action:"restore",target:"self"},{localHost:true,slot:0});
 assert(result.ok);assert.equal(p.power,0);assert.equal(p.recharge,0);assert(!decoy(game));
});
test("magician picker definition has unlimited charges, legal cooldown and no client-supplied clone fields",()=>{
 assert.equal(jobs.magician.cooldown,MAGICIAN.cooldown);assert.equal(jobs.magician.duration,5);
 assert.equal(jobs.magician.cooldown,45);assert.match(jobs.magician.detail,/ร่างลวง.*ล่องหน/);assert.equal(skillPresentation({job:"magician",power:0,recharge:0}).remaining,null);
 const sanitized=sanitizeRemoteInput({...idle,skill:true,magicianDecoys:[{x:999}],owner:9,power:999,slot:9});
 assert(sanitized.skill);for(const key of ["magicianDecoys","owner","power","slot"])assert.equal(sanitized[key],undefined);
});
