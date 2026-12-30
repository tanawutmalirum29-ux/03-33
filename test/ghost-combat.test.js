import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,RULES } from "../src/game.js";
import { GHOST_ATTACKS,HIT_RECOVERY_SECONDS,attackRules,attackReady,beginAttack,tickAttack,cancelAttack } from "../src/ghost-combat.js";
import { stunGhost } from "../src/abilities.js";
const idle={yaw:Math.PI,pitch:0,light:false,forward:0,right:0,run:false};
function world(type="warden",bot=false){
  const g=newGame(bot?[0,1]:[0,1,2],{ghostSlot:bot?null:2,ghostType:type,rescuePilot:true});
  Object.assign(g.players[0],{x:0,z:-7,floor:3,shield:0});
  Object.assign(g.players[1],{x:11,z:-7,floor:2,shield:0});
  Object.assign(g.ghost,{x:0,z:-8,floor:3,yaw:0,active:true});
  return g;
}
function ticks(g,seconds,command={}){
 const n=Math.ceil(seconds/.025);
 for(let i=0;i<n;i++)step(g,g.ghost.slot===null?{}:{[g.ghost.slot]:{...idle,...(i===0?command:{})}},.025);
}
test("manual ghost cannot injure through contact, then a real attack captures once only",()=>{
 for(const type of Object.keys(GHOST_ATTACKS)){
  const g=world(type),p=g.players[0],r=attackRules(g.ghost);ticks(g,2);assert.equal(g.ghost.catches,0);
  ticks(g,r.windup/2,{attack:true});assert.equal(g.ghost.catches,0);assert.equal(g.ghost.attack.phase,"windup");
  ticks(g,r.windup+r.strike);assert.equal(g.ghost.catches,1);assert(!p.downed);assert.equal(p.hits,1);assert.equal(p.lives,1);assert(p.injuryTime>0);
  ticks(g,2,{attack:true});assert.equal(g.ghost.catches,1);
 }
});
test("face, range, floor, shielding and dodge are evaluated at impact",()=>{
 for(const variant of ["back","range","floor","shield","dodge","hidden"]){
  const g=world(),p=g.players[0];
  ticks(g,.15,{attack:true,yaw:variant==="back"?0:Math.PI});
  if(variant==="range"||variant==="dodge")p.z=-4;
  if(variant==="floor")p.floor=2;
  if(variant==="shield")p.shield=8;
  if(variant==="hidden")p.hidden=303;
  ticks(g,.6);assert.equal(g.ghost.catches,0,variant);assert(!p.downed);
  assert.equal(g.ghost.attack.phase,"recovery");
  ticks(g,2);assert(attackReady(g.ghost));
 }
});
test("stun cancels the windup and repeated attack cannot bypass cooldown",()=>{
 const g=world();ticks(g,.1,{attack:true});stunGhost(g,.3);
 ticks(g,1,{attack:true});assert.equal(g.ghost.catches,0);assert(!attackReady(g.ghost));
 ticks(g,1);assert(attackReady(g.ghost));ticks(g,.5,{attack:true});assert.equal(g.ghost.catches,1);
});
test("bot requests the same windup and can be dodged",()=>{
 const g=world("warden",true);ticks(g,.1);assert.equal(g.ghost.attack.phase,"windup");assert.equal(g.ghost.catches,0);
 g.players[0].z=-4;ticks(g,.5);assert.equal(g.ghost.catches,0);assert.equal(g.ghost.attack.phase,"recovery");
});

test("unprotected survivor bot responds to a visible windup and flees the longer melee reach",()=>{
 const g=newGame([0,1],{ghostSlot:0,botSlots:[1],difficulty:"easy",ghostType:"warden"});
 const p=g.players[1];
 Object.assign(p,{x:0,z:-6.2,floor:3,yaw:0,items:[],recharge:5});
 Object.assign(g.ghost,{x:0,z:-8,floor:3,yaw:0,active:true});
 ticks(g,.025,{attack:true});
 assert.equal(g.ghost.attack.phase,"windup");
 const before=p.z;
 ticks(g,.15);
 assert(p.z>before+.10,"bot must move outward during the visible windup");
 ticks(g,.35);
 assert.equal(g.ghost.catches,0);
});

test("all ghost types preserve walking speed even with legacy run input during windup and strike, then stop on miss and resume with held input",()=>{
 for(const type of Object.keys(GHOST_ATTACKS))for(const run of [false,true])for(const direction of [{forward:1,right:0},{forward:-1,right:0},{forward:0,right:1}]){
   const g=world(type),h=g.ghost;
   Object.assign(h,{x:0,z:-9,floor:3});
   Object.assign(g.players[0],{x:14.2,z:-7,floor:2});
   Object.assign(g.players[1],{x:14.2,z:-10,floor:2});
   const move={...idle,...direction,run};
   step(g,{2:{...move}},.025);
   assert(h.motion>0,type+" initial move");
   const seq=h.attackSeq;
   step(g,{2:{...move,attack:true}},.025);
   assert.equal(h.attack.phase,"windup");assert.equal(h.attackSeq,seq+1);
   assert(Math.abs(h.motion-RULES.ghostSpeed)<1e-7,"full selected pace during swing");
   let strike=false;const facing=h.attack.yaw;
   while(h.attack?.phase==="windup"||h.attack?.phase==="strike"){
     step(g,{2:{...move,yaw:idle.yaw+.02}},.025);
     if(h.attack?.phase==="strike")strike=true;
     if(h.attack?.phase!=="recovery")assert(h.motion>0,"moving during active swing");
     assert.equal(h.yaw,facing);
   }
   assert(strike);assert.equal(h.attack.phase,"recovery");assert.equal(h.attack.outcome,"miss");
   const x=h.x,z=h.z,seconds=h.attack.remaining;
   for(let t=0;t<seconds-.05;t+=.025){
     step(g,{2:{...move,attack:true,skill:true,use:true}},.025);
     assert.equal(h.x,x);assert.equal(h.z,z);assert.equal(h.motion,0);assert(!h.dash);assert.equal(h.attackSeq,seq+1);
   }
   while(h.attack)step(g,{2:{...move}},.025);
   step(g,{2:{...move}},.025);assert(h.motion>0,type+" resumes without releasing direction");
   assert.equal(h.attackSeq,seq+1);assert.equal(h.catches,0);
 }
});

test("moving strike checks impact at the real new position, hit locks movement until fixed wipe ends",()=>{
 for(const type of Object.keys(GHOST_ATTACKS)){
  const g=world(type),h=g.ghost,p=g.players[0],r=attackRules(h);
  p.z=h.z+r.reach+RULES.ghostSpeed*r.windup;p.lives=1;p.hits=1;
  const movement={...idle,forward:1,run:true};
  step(g,{2:{...movement,attack:true}},.025);
  assert(h.motion>0);assert.equal(h.catches,0);
  for(let i=0;i<40&&!h.catches;i++)step(g,{2:{...movement}},.025);
  assert.equal(h.catches,1,type);assert(p.downed);
  assert.equal(h.attack.outcome,"hit");assert.equal(h.attack.duration,HIT_RECOVERY_SECONDS);assert.equal(h.delay,HIT_RECOVERY_SECONDS);
  const x=h.x,z=h.z;
  for(let i=0;i<111;i++){step(g,{2:{...movement,attack:true,skill:true}},.025);assert.equal(h.x,x);assert.equal(h.z,z);assert.equal(h.motion,0);assert.equal(h.attack.outcome,"hit");}
  for(let i=0;i<30;i++)step(g,{2:{...movement}},.025);
  assert(!h.attack);assert(!h.delay);assert(h.motion>0);assert.equal(h.catches,1);
 }
});

test("failed attack while moving respects a closed barrier and recovery cannot be bypassed by skills",()=>{
 const g=world("warden"),h=g.ghost;
 // Solid middle partition of the two wings; cannot phase or force it by attacking.
 Object.assign(h,{x:6.75,z:-9,floor:3,yaw:Math.PI/2});
 Object.assign(g.players[0],{x:7.45,z:-9,floor:3});g.players[1].floor=2;
 const command={...idle,yaw:-Math.PI/2,forward:1,run:true};
 step(g,{2:{...command,attack:true}},.025);
 for(let i=0;i<35;i++)step(g,{2:{...command,skill:true}},.025);
 assert(h.x<6.79);assert.equal(h.catches,0);assert.equal(h.attack.outcome,"miss");assert(!h.dash);
});

test("each ghost has exact 2.8s hit recovery, shorter misses and unchanged interruptions",()=>{
 const old={warden:1.6,doll:1.5,blackout:1.4};
 for(const [type,base] of Object.entries(old)){
   for(const perk of [null,"bloodlust"]){
     const g=world(type),h=g.ghost,r=attackRules(h);
     h.perk=perk;h.yaw=0;g.players[0].z=h.z+5;
     assert(beginAttack(h));assert.equal(tickAttack(g,r.windup+r.strike+.01),null);
     assert.equal(h.attack.outcome,"miss");
     assert(Math.abs(h.attack.duration-base*.9*(perk==="bloodlust"?.75:1))<1e-9);
     tickAttack(g,h.attack.duration-.001);assert(!attackReady(h));
     tickAttack(g,.002);assert(attackReady(h));
     assert(beginAttack(h));cancelAttack(h);
     assert.equal(h.attack.outcome,"interrupted");assert.equal(h.attack.duration,base);
   }
   for(const finalHeart of [false,true]){
     const g=world(type),h=g.ghost,p=g.players[0];p.lives=finalHeart?1:2;p.hits=finalHeart?1:0;
     ticks(g,rtime(type),{attack:true});
     const expected=HIT_RECOVERY_SECONDS;
     assert.equal(h.attack.outcome,"hit");assert.equal(h.attack.duration,expected);
     assert(h.delay>0&&h.delay<=expected);
     const delay=h.delay;
     for(let t=0;t<delay-.05;t+=.025){step(g,{2:{...idle,attack:true}},.025);assert.equal(h.catches,1);}
     ticks(g,.15);assert(attackReady(h));
   }
 }
});
function rtime(type){return GHOST_ATTACKS[type].windup+.025;}

test("hit wipe keeps body facing and position locked while third-person optical origin moves independently",async()=>{
 const {hunterLens}=await import("../src/player-camera.js");
 for(const type of ["warden","blackout","osman"]){
  const g=world(type),h=g.ghost,p=g.players[0],r=attackRules(h);
  p.z=h.z+r.reach+RULES.ghostSpeed*r.windup;p.lives=1;p.hits=1;
  const movement={...idle,forward:1};
  step(g,{2:{...movement,attack:true}},.025);
  for(let i=0;i<40&&!h.catches;i++)step(g,{2:{...movement}},.025);
  assert.equal(h.attack.outcome,"hit",type);
  const body={x:h.x,z:h.z,yaw:h.yaw,pitch:h.pitch};
  const lenses=[];
  for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   step(g,{2:{...idle,yaw:angle,pitch:.3,forward:1,viewMode:3,viewYaw:angle,viewPitch:0}},.025);
   assert.deepEqual({x:h.x,z:h.z,yaw:h.yaw,pitch:h.pitch},body);
   const lens=hunterLens(g,h);if(lens)lenses.push([lens.x,lens.z]);
  }
  assert(new Set(lenses.map(q=>q.join(":"))).size>=2,"camera can rotate without rotating the hunter");
 }
});
