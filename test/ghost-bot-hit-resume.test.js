import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step } from "../src/game.js";
import { HIT_RECOVERY_SECONDS,GHOST_ATTACKS,attackRules } from "../src/ghost-combat.js";
import { F1 } from "../src/hospital-plan.js";
import { clear,distance,sight } from "../src/floor.js";
import { ghostCanSee } from "../src/hearing.js";

const dt=.025;
const point=p=>({x:p.x,z:p.z,floor:p.floor});
const round=(map,type,difficulty="normal",outcome="injury")=>{
 const game=newGame([0,1],{
   map,dormV2:map==="dorm",ghostType:type,ghostPerk:"silent",difficulty,
   investigation:true,rescuePilot:outcome!=="death",spawnRandom:()=>.4
 });
 const h=game.ghost,[p,q]=Object.values(game.players);
 const [x,z,floor]=map==="dorm"?[8,-8,2]:[0,-1,F1];
 Object.assign(h,{x,z,floor,yaw:0,active:true,wakeRemaining:0,skillLock:20,recharge:20});
 Object.assign(p,{x,z:z+1.25,floor,shield:0,power:0,light:false,...(outcome!=="injury"?{lives:1}:{} )});
 Object.assign(q,{x,z:z+5,floor,shield:0,power:0,light:false});
 assert.equal(h.slot,null);for(const a of [h,p,q])assert(clear(a.x,a.z,a.floor,true,true,game));
 assert(sight(h,p,game));assert(ghostCanSee(h,p,game));assert(ghostCanSee(h,q,game));
 return {game,h,p,q};
};
function verify(map,type,difficulty,outcome){
 const {game,h,p,q}=round(map,type,difficulty,outcome);
 const initialSeq=h.attackSeq;
 // Real bot chooses, winds up, moves into range and hits on its own.
 for(let i=0;i<45&&!h.catches;i++)step(game,{},dt);
 assert.equal(h.catches,1);assert.equal(h.attackSeq,initialSeq+1);
 assert.equal(h.attack.outcome,"hit");assert.equal(h.delay,HIT_RECOVERY_SECONDS);assert.equal(h.attack.duration,HIT_RECOVERY_SECONDS);
 if(outcome==="injury")assert.equal(p.lives,1);
 else if(outcome==="down")assert(p.downed);
 else assert(p.eliminated);
 const contact=point(h),bearing=h.yaw;
 // First target escapes using ordinary input after injury; another real
 // visible target remains far enough away that pursuit must involve a walk.
 for(let i=1;i<=Math.round(HIT_RECOVERY_SECONDS/dt);i++){
   step(game,outcome==="injury"?{0:{yaw:Math.PI,pitch:0,forward:1,right:0,run:true,light:false}}:{},dt);
   assert.deepEqual(point(h),contact,"hunter cannot move during the wipe");
   assert.equal(h.yaw,bearing,"hunter cannot spin during the wipe");
   if(i*dt<HIT_RECOVERY_SECONDS-1e-9){assert(h.attack);assert(h.delay>0);}
 }
 assert.equal(h.attack,null);assert.equal(h.delay,0);assert(!game.result);
 assert(ghostCanSee(h,q,game));assert(distance(h,q)>attackRules(h).reach);
 if(outcome==="injury")assert(distance(h,p)>attackRules(h).reach);
 const before=distance(h,q);
 step(game,{},dt);
 assert(h.motion>.1,"bot should move on the first free host tick after wipe");
 assert(distance(h,q)<before,"bot moves toward the real visible target");
 assert(clear(h.x,h.z,h.floor,true,true,game),"normal collision remains active");
 assert(Math.abs(Math.atan2(Math.sin(h.yaw-bearing),Math.cos(h.yaw-bearing)))<.05,"no idle spin");
 assert.equal(h.catches,1);assert.equal(h.attackSeq,initialSeq+1);
}
for(const map of ["dorm","hospital"]){
 test(map+": all five bots resume pursuit after precisely 2.8s hit recovery",()=>{
  for(const type of Object.keys(GHOST_ATTACKS))verify(map,type,"normal","injury");
 });
 test(map+": easy/normal/hard, down or death never add idle spin after wipe",()=>{
  for(const difficulty of ["easy","normal","hard"])for(const outcome of ["down","death"])verify(map,"warden",difficulty,outcome);
 });
}
