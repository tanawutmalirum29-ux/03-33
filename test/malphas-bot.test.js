import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {MALPHAS,malphasMarksFor,startMalphasCharge} from "../src/malphas.js";
import {malphasBotIntent} from "../src/malphas-bot.js";
function setup(map="dorm",difficulty="expert",range=2.8){
 const game=newGame([0,1],{map,dormV2:map==="dorm",ghostSlot:null,ghostType:"malphas",difficulty,spawnRandom:()=>.5});
 const g=game.ghost,p=game.players[0],at=map==="dorm"?{x:-22.5,z:-15.5,floor:3}:{x:0,z:46,floor:11};
 Object.assign(g,{...at,difficulty,active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,yaw:0,pitch:0});
 Object.assign(p,{...at,z:g.z+range,shield:0,lives:2});
 Object.assign(game.players[1],{...at,floor:g.floor+1,shield:0});
 const tick=()=>step(game,{0:{yaw:0,pitch:0,forward:0,right:0},1:{yaw:0,pitch:0,forward:0,right:0}},.025);
 return {game,g,p,tick};
}
for(const map of ["dorm","hospital"]){
 test(map+" four real AI tiers visibly charge, release after varied hold, use legal cap and actual ordinary contact",()=>{
  const starts=[],holds=[];
  for(const rank of ["easy","normal","hard","expert"]){
   const {g,p,tick}=setup(map,rank);let start=null,release=null,hit=null;
   for(let i=0;i<100;i++){
    const before={x:g.x,z:g.z,charge:!!g.malphasCharge};tick();
    if(before.charge&&g.malphasCharge)assert(Math.hypot(g.x-before.x,g.z-before.z)<=MALPHAS.chargeSpeed*.025+1e-6);
    if(g.malphasCharge&&start==null){start=i;assert.equal(p.lives,2);}
    if(g.attack?.charged&&release==null){release=i;assert.equal(p.lives,2);}
    if(g.attack?.charged&&g.attack.outcome){hit=i;assert.equal(g.attack.outcome,"hit");assert.equal(p.lives,1);assert.equal(g.attackSeq,1);break;}
   }
   assert(start!=null&&release!=null&&hit!=null&&release>start&&hit>release,rank);
   assert((release-start)*.025>=MALPHAS.chargeMin&&((release-start)*.025)<=MALPHAS.chargeMax);
   starts.push(start);holds.push(release-start);
  }
  assert(starts[0]>starts[1]&&starts[1]>starts[2]&&starts[2]>starts[3]);assert(new Set(holds).size>=3);
 });
 test(map+" AI lays a physically visible Soul Bind in a real chase, not on an unseen player",()=>{
  const f=setup(map,"expert",5.0);for(let i=0;i<10&&!malphasMarksFor(f.game,f.g).length;i++)f.tick();
  assert.equal(malphasMarksFor(f.game,f.g).length,1);assert(f.g.recharge>24.5);
  const h=setup(map,"expert",5);h.p.hidden=true;assert.equal(malphasBotIntent(h.game,h.g,[["0",h.p]]),null);
 });
}
test("visible loss cancels hold instead of reading unknown location; skill cannot auto-target human",()=>{
 const {game,g,p}=setup();assert(startMalphasCharge(game,g));p.hidden=true;p.x+=100;
 assert.deepEqual(malphasBotIntent(game,g,[["0",p]]),{cancel:true});
 g.slot=0;assert.equal(malphasBotIntent(game,g,[["0",p]]),null);
});

test("expert does not waste a held charge when a visibly escaping runner is still outside contact",()=>{
 const {game,g,p}=setup("dorm","expert",2.8);g.recharge=300;
 let first=null;
 for(let i=0;i<100;i++){
   step(game,{0:{yaw:Math.PI,pitch:0,forward:1,right:0},1:{yaw:0,pitch:0,forward:0,right:0}},.025);
   if(g.malphasCharge){first=Math.hypot(p.x-g.x,p.z-g.z);break;}
 }
 assert(first===null||first<2.35,"charge only after actual visible closing distance");
});

test("Expert Malphas sometimes holds a genuine visible Raven feint within the legal charge window",()=>{
 for(const map of ["dorm","hospital"]){
  const f=setup(map,"expert",1.6);f.p.job="raven";
  assert(startMalphasCharge(f.game,f.g));let release=null;
  for(let i=0;i<70;i++){
   f.tick();
   if(f.g.attack?.charged){release=(i+1)*.025;break;}
  }
  assert(release>=MALPHAS.chargeMin&&release<=MALPHAS.chargeMax,map+" observed hold "+release);
  if(map==="hospital")assert(release>=.85);else assert(release<.85);
 }
});
test("Expert may choose to extend a visible Raven charge after entering reach",()=>{
 const {game,g,p}=setup("hospital","expert",2.5);p.job="raven";assert(startMalphasCharge(game,g));
 const first=malphasBotIntent(game,g,[["0",p]]);assert(first?.walk&&!first.release);
 p.z=g.z+1.8;g.malphasCharge.elapsed=.4;
 const hold=malphasBotIntent(game,g,[["0",p]]);assert(hold?.walk&&!hold.release);
 g.malphasCharge.elapsed=1.3;
 assert(malphasBotIntent(game,g,[["0",p]])?.release);
});
