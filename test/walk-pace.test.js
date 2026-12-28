import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,step,RULES} from "../src/game.js";
import {jobs,ghosts,GUARD_DASH,walkSeconds} from "../src/abilities.js";
import {makeHuman,poseHuman} from "../src/human-models.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {photoStride} from "../src/survivors/stride.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {DASH} from "../src/ghost-powers.js";
import {SHADOW} from "../src/shadow-skill.js";
import {ROMAN_WALL} from "../src/roman-wall-geometry.js";
import {RESCUE_RULES} from "../src/rescue.js";

const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const forward={yaw:0,pitch:0,forward:1,right:0};
test("every job and hunter has one role speed for local and remote movement",()=>{
  const types=Object.keys(ghosts);
  const walk=3.8, hunt=4.5;
  assert(Math.abs(RULES.walk-walk)<1e-8);assert(Math.abs(RULES.ghostSpeed-hunt)<1e-8);
  for(const [i,job] of Object.keys(jobs).entries()){
    const type=types[i%types.length];
    const game=newGame([0,1],{careers:{0:job},ghostSlot:1,ghostType:type,spawnRandom:()=>.5});
    const h=game.ghost,p=game.players[0];
    assert.equal(p.job,job);assert.equal(h.type,type);
    Object.assign(h,{floor:3,x:0,z:-4,active:true,wakeRemaining:0});
    Object.assign(p,{floor:3,x:14.2,z:-4,power:0});
    const remote=sanitizeRemoteInput({...forward,run:true,right:2});
    assert(!remote.run);
    for(const [input,human,hunter] of [
      [forward,walk,hunt],[{...forward,crouch:true,run:true},1.008,1.058],
      [{...forward,run:true},walk,hunt],[remote,walk,hunt],
      [{...forward,forward:-1},walk,hunt],[{...forward,forward:0,right:.5},walk/2,hunt/2],
    ]){
      step(game,{0:{...input},1:{...input}},.025);
      assert(Math.abs(p.motion-human)<1e-7,job);
      assert(Math.abs(h.motion-hunter)<1e-7,type);
      assert.equal(p.running,false,job);
    }
  }
});

test("bot pursuit uses the same measured walking speed as a controlled hunter",()=>{
  for(const difficulty of ["easy","normal","hard"]){
    const game=newGame([0,1],{ghostType:"doll",difficulty,investigation:true});
    Object.assign(game.ghost,{floor:3,x:0,z:-4,active:true,wakeRemaining:0,delay:0});
    Object.assign(game.players[0],{floor:3,x:0,z:-8,shield:0,light:false});
    step(game,{},.025);
    assert(game.ghost.trail,difficulty);
    assert(Math.abs(game.ghost.motion-RULES.ghostSpeed)<1e-7,difficulty);
  }
});

test("role ratios retime vault and skill travel without changing range",()=>{
  const human=3.8/2.4505,hunter=4.5/3.08425;
  assert.equal(RESCUE_RULES.crawl,.504);
  assert.equal(ROMAN_WALL.humanVault,1.7/human);assert.equal(ROMAN_WALL.hunterVault,2.3/hunter);
  assert.equal(GUARD_DASH.speed,4.5*human);assert.equal(GUARD_DASH.distance,5);
  assert.equal(jobs.guard.duration,5/(4.5*human));
  assert.equal(DASH.speed,6*hunter);assert.equal(DASH.distance,7);assert.equal(DASH.windup,.35);
  assert.equal(SHADOW.travel,.30/hunter);assert.equal(SHADOW.distance,2);
  const game=newGame([0,1],{careers:{0:"runner"},ghostSlot:1});
  const p=game.players[0];Object.assign(p,{floor:3,x:0,z:-4,power:0});
  step(game,{0:{...forward,skill:true}},.025);
  assert(Math.abs(p.motion-1.2*RULES.walk)<1e-7);assert(!p.running);
});

test("all survivor walks and post-hit runs match the stride used for a frozen pose",()=>{
  for(const job of Object.keys(jobs)){
    const obj=makeHuman(mats,job),r=obj.userData.rig;
    for(const [motionX,motionZ] of [[0,1],[1,0],[0,-1]]){
      const p={job,motion:RULES.walk,motionX:motionX*RULES.walk,motionZ:motionZ*RULES.walk};
      poseHuman(obj,{...p,moving:p.motion},0,0);
      assert(Math.abs(r.motion.stride-photoStride(p))<1e-6,job);
      assert(r.motion.run>0&&r.motion.run<1);
      const stepsPerSecond=2*p.motion/r.motion.stride;
      assert(stepsPerSecond>2.8&&stepsPerSecond<4.7,job);
      const contacts=[0,0];
      const before=r.motion.phase;
      poseHuman(obj,{...p,moving:p.motion},.05,1);
      assert.notEqual(r.motion.phase,before,job);
      for(let frame=0;frame<65;frame++){
        poseHuman(obj,{...p,moving:p.motion},1/60,1+frame/60);
        r.limbs.forEach((l,i)=>{if(l.step.contact)contacts[i]++;});
        assert(r.limbs.every(l=>Number.isFinite(l.knee.rotation.x)),job);
      }
      assert(contacts.every(n=>n>19&&n<34),job+" alternates support and flight");
    }
    const speed=RULES.walk*RULES.injuryBoost;
    const sprint={job,motion:speed,moving:speed,motionX:0,motionZ:speed,running:true};
    poseHuman(obj,sprint,0,0);
    assert(r.motion.run>0,job);
    assert(Math.abs(r.motion.stride-photoStride(sprint))<1e-6,job);
  }
});

test("Vesper transfers weight and swings the wrists as the boots alternate",()=>{
  const model=makeGhostModel(mats,"shadow"),r=model.userData.rig;
  const lifts=[0,0],wrists=[],sway=[];
  for(let i=0;i<60;i++){
    poseGhost(model,{moving:RULES.ghostSpeed,motionZ:RULES.ghostSpeed},1/60,i/60);
    for(let j=0;j<2;j++)lifts[j]=Math.max(lifts[j],r.legs[j].foot.getWorldPosition(new T.Vector3()).y);
    wrists.push(r.arms[0].wrist.rotation.x);sway.push(r.pelvis.position.x);
  }
  assert(lifts.every(lift=>lift>.145));
  assert(Math.max(...wrists)-Math.min(...wrists)>.12);
  assert(Math.min(...sway)<-.02&&Math.max(...sway)>.02);
});

test("AI travel budgets stop counting temporary speed at each expiry",()=>{
 const p={job:"runner",power:1,injuryTime:3};
 const length=6.08*1.2+2*6.08+3.8;
 assert(Math.abs(walkSeconds(p,length)-4)<1e-8);
 assert.equal(p.injuryTime,3);
 assert.equal(p.power,1);
});
