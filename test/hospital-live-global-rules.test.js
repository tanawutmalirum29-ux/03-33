import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,RULES} from "../src/game.js";
import {hospitalPlans,levels,F1,hospitalClear} from "../src/hospital-plan.js";
import {caseTotal,MINIMUM_ESCAPE_SECONDS,hospitalEscapePlans} from "../src/hospital.js";
import {sight,distance} from "../src/floor.js";
import {attackYaw,beginAttack} from "../src/ghost-combat.js";
import {damageHunter,hunterDead,HUNTER_HEARTS} from "../src/ghost-health.js";
import {castNoviceField,applyNoviceField,noviceUsesLeft} from "../src/novice-field.js";
import {actionAt} from "../src/story.js";
import {addItem} from "../src/inventory.js";
import {updateInstinct} from "../src/survivor-perks.js";
import {downCount,finishDown} from "../src/rescue.js";
const neutral=()=>({yaw:0,pitch:0,forward:0,right:0,light:false});
const round=(count=2,dual=true,opts={})=>newGame([...Array.from({length:count},(_,i)=>i),8,...(dual?[9]:[])],{map:"hospital",ghostSlot:8,ghostPerk:"silent",secondGhost:dual?{slot:9,type:"doll",perk:"silent"}:null,rescuePilot:true,...opts});
const at=(p,x,z,floor=F1)=>Object.assign(p,{x,z,floor});
const inactive=g=>{if(g){g.active=false;g.wakeRemaining=5000;}};
function hit(g,p,h=g.ghost){
 at(p,0,0);p.shield=0;
 Object.assign(h,{x:0,z:-1,floor:F1,active:true,wakeRemaining:0,delay:0,stun:0,attack:null,frozen:false,power:0,yaw:0});
 assert(hospitalClear(p.x,p.z,p.floor,g)&&hospitalClear(h.x,h.z,h.floor,g)&&sight(p,h,g));
 h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=.01;step(g,{},.025);
}
test("hospital live host supports up to 8 humans and 1–2 player hunters in actual ten IDs, exact quests and one initial flashlight",()=>{
 for(let n=1;n<=8;n++)for(const dual of [false,true]){
  const g=round(n,dual,{careers:{0:"novice"}});
  assert.equal(Object.keys(g.players).length,n);assert.equal(g.ghost.slot,8);
  assert.equal(g.partner?.slot,dual?9:undefined);
  assert.equal(g.seconds,1593);assert.equal(caseTotal(g.hospital),22+6*(n-1));assert.equal(MINIMUM_ESCAPE_SECONDS,797);
  assert.equal(hospitalEscapePlans(g.hospital).length,4);
  assert.equal(g.players[0].noviceCharges,dual?5:3);
  for(const p of Object.values(g.players)){assert.equal(p.items.filter(i=>i.type==="light").length,1);assert.equal(addItem(g,"light",p),null);}
  assert.equal(g.drops.filter(d=>d.item.type==="light").length,0);
  for(const h of [g.ghost,g.partner].filter(Boolean)){assert.equal(h.hearts,4);assert(levels.includes(h.floor));assert(hospitalClear(h.x,h.z,h.floor,g));}
  assert.equal(stateFor(g,8).questOverview,undefined);if(dual)assert.equal(stateFor(g,9).questOverview,undefined);
 }
});
test("hospital each hunter independently dies and respawns on authored legal hospital floor after 10s",()=>{
 const g=round(),p=g.players[0],a=g.ghost,b=g.partner;inactive(b);
 a.active=true;a.wakeRemaining=0;
 for(let i=0;i<4;i++)assert(damageHunter(g,a,1));
 assert(hunterDead(a));assert.equal(a.respawnRemaining,10);assert.equal(b.hearts,4);
 const dead={x:a.x,z:a.z,floor:a.floor};
 for(let i=0;i<399;i++)step(g,{8:{...neutral(),forward:1,attack:true}},.025);
 assert.deepEqual({x:a.x,z:a.z,floor:a.floor},dead);assert(hunterDead(a));
 step(g,{},.025);assert.equal(a.hearts,HUNTER_HEARTS);assert.equal(a.respawnSeq,1);
 assert(levels.includes(a.floor)&&hospitalClear(a.x,a.z,a.floor,g));assert(distance(p,a)>=.6);
 assert.notDeepEqual({x:a.x,z:a.z,floor:a.floor},dead);assert.equal(b.hearts,4);
});
test("hospital novice field applies one damage to each valid hunter, not repeat or cross-floor",()=>{
 const g=round(2,true,{careers:{0:"novice"}}),p=g.players[0],a=g.ghost,b=g.partner;
 at(p,0,0);at(a,0,-1);at(b,0,1);a.active=b.active=true;a.wakeRemaining=b.wakeRemaining=0;
 assert(castNoviceField(g,p));assert.equal(noviceUsesLeft(p),4);
 assert(applyNoviceField(g,a));assert(applyNoviceField(g,b));
 assert.equal(a.hearts,2.5);assert.equal(b.hearts,2.5);
 assert.equal(applyNoviceField(g,a),false);assert.equal(applyNoviceField(g,b),false);
});
test("hospital actual final-heart adrenaline blocks quest/camera/escape and collapses after exactly four seconds",()=>{
 const g=round(2,true,{humanPerks:{0:"adrenaline",1:"teamspirit"}}),p=g.players[0];inactive(g.partner);
 p.hits=1;p.lives=1;const seconds=g.seconds;hit(g,p);
 assert(p.adrenalinePending);assert.equal(p.adrenalineTime,4);assert.equal(g.ghost.catches,1);
 assert.equal(actionAt(g,p),null);assert(!p.questPose);
 inactive(g.ghost);
 for(let i=0;i<159;i++){step(g,{0:{...neutral(),use:true}},.025);assert(!p.downed);}
 step(g,{0:{...neutral(),use:true}},.025);assert(p.downed);assert(!p.adrenalinePending);assert.equal(p.downed.remaining,50);
 assert.equal(downCount(p),1);assert.equal(g.ghost.catches,1);assert(Math.abs(g.seconds-(seconds-RULES.penalty-4.025))<1e-7);
 assert.equal(g.players[1].teamspiritTime,undefined);
 finishDown(g,p);hit(g,p);assert.ok(Math.abs(p.downed.remaining-(30-.025))<1e-7);
});

test("hospital Instinct warns only within 15m on the same floor, through walls/cloak but no across-floor or dead hunter cue",()=>{
 const g=round(2,true,{humanPerks:{0:"instinct"}}),p=g.players[0],a=g.ghost,b=g.partner;
 inactive(a);b.active=true;b.wakeRemaining=0;b.cloaked=true;
 for(const floor of levels){
   at(p,0,0,floor);at(b,0,1,levels.find(f=>f!==floor));updateInstinct(g);assert.equal(p.instinctTime,0);
   at(b,0,14.9,floor);updateInstinct(g);assert.equal(p.instinctTime,1);
   assert.equal(stateFor(g,0).players[0].instinctTime,1);assert.equal(stateFor(g,9).players[0]?.instinctTime,undefined);
   at(b,0,16,floor);updateInstinct(g);assert.equal(p.instinctTime,0);
 }
 at(b,0,1,p.floor);b.hearts=0;updateInstinct(g);assert.equal(p.instinctTime,0);
});
