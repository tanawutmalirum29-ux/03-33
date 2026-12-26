// Isolate each F1 work station from pursuit, using the existing prerequisite
// fixture. Only actual host start, pulse, checkpoint and transfer commands
// can advance the task. This does not measure round length or win rate.
import assert from "node:assert/strict";
import {newGame,step,removePlayer} from "../src/game.js";
import {F1,hospitalPlans,hospitalClear} from "../src/hospital-plan.js";
import {hospitalScenario,hospitalDependencyTasks,MINIMUM_ESCAPE_SECONDS,caseTotal} from "../src/hospital.js";
import {questView,questBotRequest} from "../src/quest-work.js";
import {questPresentation,sampleQuestMotion} from "../src/quest-motion.js";
import {completePrereqFixture} from "../test/hospital-case-fixture.js";
const expected=[7,10,13,16,18,19,22,25];
assert.equal(hospitalScenario.seconds,1593);assert.equal(MINIMUM_ESCAPE_SECONDS,797);
function fixture(n,seed){
  const random=Math.random;
  try{
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    return newGame(Array.from({length:n},(_,i)=>i),{map:"hospital",questEnabled:true,ghostSlot:8,spawnRandom:()=>.5});
  }finally{Math.random=random;}
}
const jobs=g=>hospitalDependencyTasks(g.hospital).filter(t=>t.task.floor===F1);
const start=(p,room,q)=>Object.assign(p,{x:q.x,z:q.z+.37*room.dir,floor:F1,yaw:room.dir>0?Math.PI:0});
for(const [i,total] of expected.entries()){
  const n=i+1,seed=113*n+19;
  assert.equal(jobs(fixture(n,seed)).length,total);
  for(let j=0;j<total;j++){
    const g=fixture(n,seed),h=g.hospital,{task:q,id,requires}=jobs(g)[j];
    const r=hospitalPlans[F1].rooms[q.id];
    completePrereqFixture(h,requires);
    if(h.log.some(([a,b])=>a===2&&b===0))g.installed=2;
    const initial=h.log.length;
    const desk=hospitalPlans[F1].props.find(p=>p.roomName===r.name&&p.kind==="station");
    const face=desk.z-desk.d*.5*r.dir;
    let closest=Infinity;
    let slot=0,transfer=0,poseCount=0,stage=-1;
    const actor=()=>g.players[slot];
    const send=use=>step(g,{[slot]:{use,yaw:actor().yaw,pitch:0,forward:0,right:0,run:false,light:false}},.05);
    const begin=()=>{
      start(actor(),r,q);
      assert(hospitalClear(actor().x,actor().z,F1,g));
      send(true);const view=questView(g,actor());
      assert.equal(view?.id,id,r.code+" "+id+" team "+n);
      return view;
    };
    const view=begin();
    for(let tick=0;tick<1800&&questView(g,actor());tick++){
      const p=actor(),phase=questView(g,p),request=questBotRequest(g,p);
      if(p.questPose&&phase.stage!==stage){
        const presentation=questPresentation(g,p);
        assert(presentation.near&&Number.isFinite(presentation.contact.y),r.code);
        const {yaw,contact}=presentation;
        assert(Math.abs(p.z+Math.cos(yaw)*contact.z-face+.045*r.dir)<1e-6);
        for(const progress of [0,.25,.5,.75,1]){
          const motion=sampleQuestMotion({...presentation,progress});
          for(const hand of [motion.L,motion.R]){
            const wrist=p.z+hand.z*Math.cos(yaw)-hand.x*Math.sin(yaw);
            closest=Math.min(closest,(face-wrist)*r.dir);
            assert(closest>0&&Number.isFinite(hand.y),r.code);
          }
        }
        poseCount++;stage=phase.stage;
      }
      if(n===8&&phase.stage>=1&&!transfer){
        removePlayer(g,slot);slot=1;
        const next=begin();transfer=next.stage;
        assert.equal(next.stage,phase.stage);assert.notEqual(next.nonce,phase.nonce);
        send(request);assert.equal(questView(g,actor()).stage,transfer);
      }else send(request);
    }
    assert.equal(questView(g,actor()),null);
    assert.equal(h.log.length,initial+1,id);assert.equal(caseTotal(h),22+6*i);
    assert.equal("hospital:chapter:"+h.log.at(-1).join(":"),id);
    assert.equal(poseCount,view.steps);if(n===8)assert(transfer>0);
    console.log(JSON.stringify({n,seed,room:r.code,id,type:q.questType,steps:view.steps,poseCount,minWristGap:+closest.toFixed(4),transfer,seconds:g.elapsedPlay}));
  }
}
