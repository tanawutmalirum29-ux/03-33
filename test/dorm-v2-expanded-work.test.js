import test from "node:test";
import assert from "node:assert/strict";
import {newGame,removePlayer,step,stateFor} from "../src/game.js";
import {activeAudits,available,completedWork,objectives,target,plannedWork,EARLIEST_ESCAPE} from "../src/dorm-quests.js";
import {atWork,dormAction,workOwner} from "../src/dorm-play.js";
import {dormClear,dormRoute,dormSight} from "../src/dorm-path.js";

const roster=n=>Array.from({length:n},(_,i)=>i);
const dormant=n=>{
  const g=newGame(roster(n),{dormV2:true,spawnRandom:()=>.38});
  g.ghost.wakeRemaining=5000; // fixture isolation, not a chase/balance result
  return g;
};
function approach(g,p,id){
  const q=target(g,id);
  Object.assign(p,q.stand,{yaw:Math.atan2(q.stand.x-q.x,q.stand.z-q.z),pitch:0});
  assert.ok(dormClear(g,p.x,p.z,p.floor),id+" stand");
  assert.ok(atWork(g,p,id),id+" host range/sight");
  assert.equal(dormAction(g,p).idTask,id,id+" ordinary use prompt");
}
const tick=(g,slot,input={},dt=.025)=>step(g,{[slot]:input},dt);

test("8-player case offers distinct ready jobs and unique actual station prompts without revealing private answers",()=>{
  const g=dormant(8),p=g.players[0];
  assert.equal(g.dorm.humanCount,8);
  assert.equal(plannedWork(g),18);
  assert.ok(objectives(g).length>=8);
  const ids=activeAudits(g);
  assert.equal(ids.length,42);
  assert.equal(new Set(ids.map(id=>target(g,id).id)).size,42);
  // These facts are dependency fixtures only; the host starts and interrupts
  // each authentic audit board below through ordinary interaction.
  g.dorm.done.push("roll","footage","photo","unlock","fireKey");
  g.dorm.power=63;
  for(const id of ids){
    const q=target(g,id);
    assert.ok(dormRoute(g,g.players[1],q.stand).length,id);
    assert.ok(dormSight(g,q.stand,q),id);
    assert.ok(available(g,id),id);
    approach(g,p,id);
    tick(g,0,{use:true,yaw:p.yaw});
    assert.equal(p.work?.id,id);
    assert.equal(workOwner(g,id),p);
    assert.deepEqual(stateFor(g,1).players[0].work,{id});
    const {session,step:revision}=p.work;
    tick(g,0,{work:{session,step:revision,button:-1}});
    assert.equal(p.work,undefined,id+" canceled without granting evidence");
    assert.equal(available(g,id),true);
  }
});

test("a new scale-eight task retains progress after its owner leaves, rejects stale input and keeps the initial optional job pool",()=>{
  const g=dormant(8),id="audit37",p=g.players[0];
  approach(g,p,id);
  tick(g,0,{use:true,yaw:p.yaw});
  const first=p.work;
  assert.equal(first.id,id);
  const button=first.pins.findIndex((n,i)=>n!==first.goal[i]);
  tick(g,0,{work:{session:first.session,step:first.step,button}});
  const saved=p.work;
  assert.equal(saved.step,first.step+1);
  removePlayer(g,0);
  assert.equal(plannedWork(g),18);
  assert.equal(g.dorm.requiredTasks,18);
  assert.equal(workOwner(g,id),undefined);
  const ally=g.players[1];approach(g,ally,id);
  tick(g,1,{use:true,yaw:ally.yaw});
  assert.equal(ally.work.id,id);
  assert.equal(ally.work.step,saved.step);
  assert.deepEqual(ally.work.pins,saved.pins);
  assert.notEqual(ally.work.session,saved.session);
  tick(g,1,{work:{session:first.session,step:saved.step,button}});
  assert.equal(ally.work.step,saved.step);
});

test("full functional walkthrough: actual survivor AI walks and solves core jobs and individual 50s exits for all team sizes",()=>{
  // Isolate route and work correctness with the hunter sleeping. All bots
  // use production navigation and the same UI puzzle packets as a human.
  // This does not claim the live hunt is balanced or a physical-device test.
  const original=Math.random,dt=.08;
  try{
    for(let n=1;n<=8;n++){
      let seed=0xb100+n;
      Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
      const slots=roster(n),careers=Object.fromEntries(slots.map(i=>[i,["runner","medic","guard","blind"][i%4]]));
      const g=newGame(slots,{dormV2:true,botSlots:slots,ghostType:["warden","doll","blackout"][(n-1)%3],difficulty:"normal",careers,rescuePilot:n>1,spawnRandom:Math.random});
      g.ghost.wakeRemaining=5000;
      let concurrent=0,firstEscape=null;
      for(let i=0;i<Math.ceil(1114/dt)&&!g.result;i++){
        step(g,{},dt);
        const survivors=Object.values(g.players),work=survivors.filter(p=>p.work||p.exitPose).map(p=>p.work?.id??p.exitPose.id);
        assert.equal(new Set(work).size,work.length,n+" exclusive task owner");
        concurrent=Math.max(concurrent,work.length);
        if(firstEscape==null&&survivors.some(p=>p.escaped))firstEscape=g.team.time;
      }
      assert.equal(g.result,"won",n+" survivor functional round");
      assert.equal(completedWork(g),18,n+" mandatory jobs");
      assert.ok(concurrent>=Math.min(n,2)&&concurrent<=n,n+" multiple useful work lanes without requiring every optional audit");
      assert.ok(firstEscape>=50,n+" real exit opening time");
      assert.ok(g.dorm.escapedSlots.length===n,n+" every bot escaped individually");
    }
  }finally{Math.random=original;}
});
