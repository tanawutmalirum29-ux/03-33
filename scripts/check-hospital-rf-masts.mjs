// Run in each checkout. Only the initial fixture is placed. All collision,
// detours and the RF-002 radio use ordinary simulation inputs.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const load=p=>import(pathToFileURL(resolve(p)));
const {hospitalPlans,ROOF,F1,hospitalClear}=await load("src/hospital-plan.js");
const {hospitalDependencyTasks}=await load("src/hospital.js");
const {completePrereqFixture}=await load("test/hospital-case-fixture.js");
const {questView,questBotRequest}=await load("src/quest-work.js");
const {hospitalWaypoint}=await load("src/hospital-bot.js");
const {newGame,step}=await load("src/game.js");
const plan=hospitalPlans[ROOF],station=plan.rooms[1].station,dt=.025;
const masts=plan.props.filter(q=>q.kind==="mast");
const baseline=process.argv.includes("--baseline");
assert.equal(masts.length,baseline?0:2);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const line=x=>({x,z:-10,floor:ROOF});
function fixture(slot,origin){
  const g=newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
  const p=slot?g.ghost:g.players[0];
  Object.assign(g.ghost,{active:true,wakeRemaining:0,delay:0});
  Object.assign(slot?g.players[0]:g.ghost,hospitalPlans[F1].rooms[0].spawn);
  Object.assign(p,origin);
  const mission=hospitalDependencyTasks(g.hospital).find(t=>t.task.floor===ROOF&&t.task.id===1);
  completePrereqFixture(g.hospital,mission.requires);g.installed=2;
  const tick=(yaw,forward=0,use=false)=>{
    step(g,{[slot]:{yaw,pitch:0,forward,right:0,run:false,use}},dt);
    assert(!g.result&&!p.transit&&p.floor===ROOF&&hospitalClear(p.x,p.z,ROOF,g));
  };
  const walk=q=>{
    let length=0;
    for(let i=0;dist(p,q)>.025;i++){
      assert(i<800,"stalled at "+p.x+","+p.z);
      const n=hospitalWaypoint(p,q,g),last={x:p.x,z:p.z};
      assert(n);tick(Math.atan2(p.x-n.x,p.z-n.z),Math.min(1,dist(p,n)*9));
      length+=dist(last,p);
    }
    return +length.toFixed(3);
  };
  const finish=()=>{
    tick(0,0,true);assert.equal(questView(g,p)?.id,mission.id);
    for(let i=0;questView(g,p);i++){assert(i<2200);tick(0,0,questBotRequest(g,p));}
    assert(g.hospital.log.some(([c,n])=>c===mission.chapter&&n===mission.index));
    return mission.id;
  };
  return {p,tick,walk,finish};
}
for(const slot of [0,1]){
  for(const x of [-36,36]){
    const {p,tick}=fixture(slot,line(x));
    for(let i=0;i<120&&p.z>-14;i++)tick(0,1);
    assert(p.z<=-14&&p.x===x);
    console.log(JSON.stringify({slot,oldX:x,fromZ:-10,toZ:p.z,throughOldSite:true}));
  }
  for(const mast of masts)for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]]){
    const {x,z,w,d}=mast;
    const at=k=>({x:x+k*dx,z:z+k*dz,floor:ROOF});
    const {p,tick,walk,finish}=fixture(slot,at(2.23));
    for(let i=0;i<70;i++)tick(Math.atan2(dx,dz),1);
    const gap=dist(p,mast)-(dx?w:d)/2;
    assert(gap>=.23-1e-7&&gap<.32);
    const stop=[p.x,p.z],detour=walk(at(-2.23)),approach=walk(station);
    assert(detour>3.5);
    console.log(JSON.stringify({slot,mast:[x,z],from:[dx,dz],stop,gap,detour,approach,station,completed:slot?null:finish()}));
  }
}
