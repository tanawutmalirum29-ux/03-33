// Controlled checkpoint fixtures, NOT a round benchmark. Start all work
// through ordinary inputs, including the three route-search alternatives.
import assert from "node:assert/strict";
import {newGame,step,removePlayer,stateFor} from "../src/game.js";
import {ROOF,hospitalPlans,hospitalClear} from "../src/hospital-plan.js";
import {hospitalScenario,hospitalDependencyTasks,MINIMUM_ESCAPE_SECONDS,caseTotal,hospitalEscapePlans} from "../src/hospital.js";
import {questView,questBotRequest} from "../src/quest-work.js";
import {questPresentation,sampleQuestMotion} from "../src/quest-motion.js";
import {completePrereqFixture,completeCaseFixture} from "../test/hospital-case-fixture.js";
const expected=[3,4,5,5,5,6,6,6],plan=hospitalPlans[ROOF];
assert.equal(hospitalScenario.seconds,1593);assert.equal(MINIMUM_ESCAPE_SECONDS,797);
function fixture(n,seed){
  const random=Math.random;
  try{
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    return newGame(Array.from({length:n},(_,i)=>i),{map:"hospital",questEnabled:true,ghostSlot:8,spawnRandom:()=>.5});
  }finally{Math.random=random;}
}
const jobs=g=>hospitalDependencyTasks(g.hospital).filter(t=>t.task.floor===ROOF);
function run(g,n,seed,q,id){
  const r=plan.rooms[q.id],h=g.hospital,initial=h.log.length;
  const counter=plan.props.find(p=>p.kind==="station"&&p.roomName===r.name);
  const face=counter.z-r.dir*counter.d/2;
  const device=counter.contacts[q.questType];
  assert(device,r.code+" "+q.questType);
  let slot=0,transfer=0,stages=0,stage=-1,minGap=Infinity;
  const actor=()=>g.players[slot];
  const send=use=>step(g,{[slot]:{use,yaw:actor().yaw,pitch:0,forward:0,right:0,run:false,light:false}},.05);
  const begin=()=>{
    Object.assign(actor(),{x:q.x,z:q.z,floor:ROOF,yaw:r.dir>0?Math.PI:0});
    assert(hospitalClear(actor().x,actor().z,ROOF,g));
    send(true);const view=questView(g,actor());
    assert.equal(view?.id,id,r.code+" "+id+" team "+n);
    return view;
  };
  const start=begin();
  for(let tick=0;tick<1800&&questView(g,actor());tick++){
    const p=actor(),phase=questView(g,p),request=questBotRequest(g,p);
    if(p.questPose&&phase.stage!==stage){
      const presentation=questPresentation(g,p),remote=stateFor(g,slot);
      assert.deepEqual(remote.players[slot].questPose,p.questPose);
      assert.equal(remote.questView.id,id);assert(!remote.questWork);
      assert(presentation.near&&Number.isFinite(presentation.contact.y),r.code);
      const {yaw,contact}=presentation;
      const x=p.x+Math.sin(yaw)*contact.z,z=p.z+Math.cos(yaw)*contact.z;
      assert(Math.hypot(x-device.x,z-device.z)<1e-6);
      assert.equal(contact.y,device.y);
      assert(Math.abs(z-face+.045*r.dir)<1e-6);
      assert(Math.abs(x-counter.x)<counter.w/2);
      for(const progress of [0,.25,.5,.75,1]){
        const motion=sampleQuestMotion({...presentation,progress});
        for(const hand of [motion.L,motion.R]){
          const X=p.x+hand.z*Math.sin(yaw)+hand.x*Math.cos(yaw);
          const Z=p.z+hand.z*Math.cos(yaw)-hand.x*Math.sin(yaw);
          const gap=(face-Z)*r.dir;
          assert(gap>0&&Number.isFinite(hand.y),r.code+" "+gap);
          minGap=Math.min(minGap,gap);
        }
      }
      stages++;stage=phase.stage;
    }
    if(n===8&&phase.stage>=1&&!transfer){
      removePlayer(g,slot);slot=1;
      const next=begin();transfer=next.stage;
      assert.equal(transfer,phase.stage);assert.notEqual(next.nonce,phase.nonce);
      send(request);assert.equal(questView(g,actor()).stage,transfer);
    }else send(request);
  }
  assert.equal(questView(g,actor()),null);
  if(q.kind==="unlock")assert.equal(h.routeProgress[q.route],q.phase+1);
  else{
    assert.equal(h.log.length,initial+1,id);
    assert.equal("hospital:chapter:"+h.log.at(-1).join(":"),id);
  }
  assert.equal(caseTotal(h),22+6*(n-1));assert.equal(stages,start.steps);if(n===8)assert(transfer>0);
  console.log(JSON.stringify({n,seed,room:r.code,id,type:q.questType,model:counter.model,device,stages,minGap:+minGap.toFixed(4),transfer,seconds:g.elapsedPlay}));
}
for(const [i,total] of expected.entries()){
  const n=i+1,seed=113*n+19;
  assert.equal(jobs(fixture(n,seed)).length,total);
  for(let j=0;j<total;j++){
    const g=fixture(n,seed),h=g.hospital,{task:q,id,requires}=jobs(g)[j];
    completePrereqFixture(h,requires);
    if(h.log.some(([a,b])=>a===2&&b===0))g.installed=2;
    run(g,n,seed,q,id);
  }
}
const seen=new Set();
for(const seed of [1,185,559])for(const phase of [0,1,2,3]){
  const g=fixture(8,seed),h=g.hospital;
  completeCaseFixture(h);g.installed=2;h.routeProgress[3]=phase;
  const q=hospitalEscapePlans(h)[3].prep[phase];
  if(seen.has(q.id))continue;
  seen.add(q.id);run(g,8,seed,q,"hospital:route:3:"+phase);
}
assert.deepEqual([...seen].sort(),[0,4,5,6,7,8]);
