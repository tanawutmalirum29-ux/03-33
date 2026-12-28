import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,step,RULES} from "../src/game.js";
import {jobs,ghosts} from "../src/abilities.js";
import {makeHuman,poseHuman} from "../src/human-models.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {photoStride} from "../src/survivors/stride.js";
import {OSMAN} from "../src/osman-world.js";

const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
test("walking and sneaking at half pace leave sprint and Osman's multiplier intact",()=>{
  for(const type of Object.keys(ghosts)){
    const game=newGame([0,1],{ghostSlot:1,ghostType:type,spawnRandom:()=>.5});
    const h=game.ghost,p=game.players[0];
    Object.assign(h,{floor:3,x:0,z:-4,active:true,wakeRemaining:0});
    Object.assign(p,{floor:3,x:14.2,z:-4,power:0});
    for(const [mode,human,hunter] of [["walk",1.45,1.825],["crouch",.65,.725],["run",4.7,5.8]]){
      const input={yaw:0,pitch:0,forward:1,right:0,crouch:mode==="crouch",run:mode==="run"};
      step(game,{0:{...input},1:{...input}},.025);
      assert(Math.abs(p.motion-human)<1e-7,mode);
      assert(Math.abs(h.motion-hunter*(type==="osman"?OSMAN.speed:1))<1e-7,type+" "+mode);
    }
  }
});

test("all survivor walk cycles match the stride used for a frozen pose",()=>{
  for(const job of Object.keys(jobs)){
    const obj=makeHuman(mats,job),r=obj.userData.rig;
    for(const [motionX,motionZ] of [[0,1],[1,0],[0,-1]]){
      const p={job,motion:RULES.walk,motionX:motionX*RULES.walk,motionZ:motionZ*RULES.walk};
      poseHuman(obj,{...p,moving:p.motion},0,0);
      assert(Math.abs(r.motion.stride-photoStride(p))<1e-6,job);
      assert.equal(r.motion.run,0);
      const before=r.motion.phase;
      poseHuman(obj,{...p,moving:p.motion},.05,1);
      assert.notEqual(r.motion.phase,before,job);
      assert(r.limbs.every(l=>Number.isFinite(l.knee.rotation.x)),job);
    }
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
