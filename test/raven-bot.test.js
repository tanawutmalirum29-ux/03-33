import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {ravenBotInput,RAVEN_BOT_TIMING} from "../src/raven-bot.js";
import {ravenDodgeLane,ravenView,pressRaven,tickRavenMovement,finishRavenSlice} from "../src/raven.js";
import {beginAttack,attackYaw,tickAttack} from "../src/ghost-combat.js";
import {scoreSnapshot} from "../src/score-system.js";
const dt=.025,idle={yaw:0,pitch:0,forward:0,right:0,light:false};
function fixture(map,level,bot=true){
 const g=newGame([0,1,2],{map,dormV2:map==="dorm",mapScope:"full",ghostSlot:2,botSlots:bot?[0]:[],careers:{0:"raven"},survivorsLevel:level,rescuePilot:true,spawnRandom:()=>.5}),p=g.players[0],h=g.ghost;
 // Fixed legal room from the original test, not the changing spawn pool.
 if(map==="hospital")Object.assign(p,{x:-39,z:-15,floor:12});
 p.items=[];p.light=false;p.battery=0;Object.assign(h,{active:true,delay:0,stun:0,wakeRemaining:0,attack:null,x:p.x,z:p.z-.4,floor:p.floor,yaw:0,hearts:4});h.yaw=attackYaw(h,p);
 return {g,p,h};
}
test("Raven bot uses only continuously visible windup and keeps humans under manual control",()=>{
 const {g,p,h}=fixture("dorm","expert");
 assert(beginAttack(h));h.attack.remaining=.06;
 assert.equal(ravenBotInput(g,p,idle,dt),idle,"new sighting cannot auto-react");
 g.team.time+=dt;h.cloaked=true;assert.equal(ravenBotInput(g,p,idle,dt),idle);
 h.cloaked=false;g.team.time+=dt;assert.equal(ravenBotInput(g,p,idle,dt),idle,"hidden phase discarded");
 g.team.time+=dt;h.floor++;assert.equal(ravenBotInput(g,p,idle,dt),idle);
 h.floor--;g.team.time+=dt;p.bot=false;assert.equal(ravenBotInput(g,p,idle,dt),idle);
 p.bot=true;h.attack.phase="recovery";assert.equal(ravenBotInput(g,p,idle,dt),idle);
});
test("role-specific bot decisions differ by visible timing and execute through the actual contact resolver on both maps",()=>{
 for(const map of ["dorm","hospital"])for(const level of ["easy","normal","hard","expert"]){
  const {g,p,h}=fixture(map,level);assert(beginAttack(h));let command=null,spentAt=null;
  for(let i=0;i<30;i++){
   g.team.time+=dt;
   const request=ravenBotInput(g,p,idle,dt);
   if(request.skill&&!command){command=request;spentAt=h.attack.remaining;
    const dx=Math.cos(request.yaw)*request.right-Math.sin(request.yaw)*request.forward,dz=-Math.cos(request.yaw)*request.forward-Math.sin(request.yaw)*request.right;
    assert(ravenDodgeLane(g,p,dx,dz)>1.59);assert(pressRaven(g,p,request));
   }
   tickRavenMovement(g,p,dt);tickAttack(g,dt);finishRavenSlice(g,p);
  }
  assert(command,map+" "+level);assert(spentAt<=RAVEN_BOT_TIMING[["easy","normal","hard","expert"].indexOf(level)].lead+1e-8);
  assert.equal(ravenView(g,p).own.charges,1);assert.equal(h.attack?.outcome,level==="easy"?"hit":"miss",map+" "+level);
  assert.equal(scoreSnapshot(g,p).skill,level==="easy"?undefined:1,map+" "+level);
 }
});
test("actual normal bot route spends easy charge early in both maps without receiving false credit",()=>{
 for(const map of ["dorm","hospital"]){
  const {g,p,h}=fixture(map,"easy");assert(beginAttack(h));
  for(let i=0;i<25;i++)step(g,{},dt);
  assert.equal(ravenView(g,p).own.charges,1,map);assert.equal(scoreSnapshot(g,p).skill,undefined,map);assert(p.ravenStagger>0,map);assert.equal(h.attack?.outcome,"miss");
 }
});

test("expert bot in real hospital navigation reads a visible advancing hunter and earns one perfect dodge",()=>{
 const {g,p,h}=fixture("hospital","expert"),a=3*Math.PI/8,d=1.8;
 Object.assign(h,{x:p.x+Math.sin(a)*d,z:p.z+Math.cos(a)*d});h.yaw=attackYaw(h,p);assert(beginAttack(h));
 for(let i=0;i<25;i++)step(g,{2:{...idle,forward:1}},dt);
 assert.equal(p.lives,2);assert.equal(ravenView(g,p).own.charges,1);assert.equal(scoreSnapshot(g,p).skill,1);assert.equal(h.attack?.outcome,"miss");
});
