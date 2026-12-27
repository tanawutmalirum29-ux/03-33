// node scripts/check-hospital-departments.mjs /path/to/base-checkout
// Compare stable identifiers, not mutable world coordinates. The assertions
// below deliberately accept only this exact set of retired leaves/ducts.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import * as current from "../src/hospital-plan.js";
import {newGame,step} from "../src/game.js";
import {hospitalQuestSpecs,hospitalTraceStations} from "../src/hospital.js";
import {traceStationLanding} from "../src/trace-perk.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";
import {ghostCanSee} from "../src/hearing.js";
const {B,F1,F2,ROOF,levels,hospitalPlans,hospitalClear}=current;
const prior=name=>import(pathToFileURL(resolve(process.argv[2],"src",name+".js")));
const base=await prior("hospital-plan"),host=await prior("game"),tasks=await prior("hospital");
const retired={
  [B]:[1,2,4,6,8],
  [F1]:[2,7,13,16,17,18,19,20,21,22,23,24,25,26,27,28,29,34,37,39,44,47,49],
  [F2]:[5,13,15,16,18,19,22,25,26,29,32,35,37,38,39,40,48,49,50,51,53,54,55,58,59,60],
  [ROOF]:[]
};
for(const k of ["levels","grounds","outlines","cores","shafts","elevators","pad","hospitalEscapeGates","hospitalFeeds"])
  assert.deepEqual(current[k],base[k],k);
for(const f of levels){
  const a=base.hospitalPlans[f],b=hospitalPlans[f];
  const removed=new Set(retired[f].map(id=>a.rooms[id-1].code+"-door-1"));
  const keys=p=>p.rooms.map(r=>[r.id,r.code,r.name,r.style,r.dir,r.hides.map(h=>h.id)]);
  assert.deepEqual(keys(b),keys(a));
  const ids=p=>p.spots.filter(q=>!removed.has(q.door)).map(q=>[q.id,q.door,q.roomCode,q.kind,q.name,q.shelter?.kind]);
  assert.deepEqual(ids(b),ids(a));
  assert.equal(a.spots.length-b.spots.length,removed.size);
  assert.deepEqual(b.doors.map(d=>d.id),a.doors.filter(q=>!removed.has(q.id)).map(d=>d.id));
  assert.deepEqual(b.devices.map(q=>[q.id,q.kind]),a.devices.map(q=>[q.id,q.kind]));
  const fixed=p=>p.ports.filter(q=>q.kind!=="vent");
  assert.deepEqual(fixed(b),fixed(a));
  assert.deepEqual(b.bays,a.bays);assert.deepEqual(b.pools,a.pools);
  assert.deepEqual(b.props.filter(p=>!p.roomName),a.props.filter(p=>!p.roomName));
  const ducts=p=>p.ports.filter(q=>q.kind==="vent").map(q=>q.name);
  const keep=f===F1?[35,36,45,46]:f===F2?[41,42,56,57]:[];
  assert.deepEqual(ducts(b).sort(),keep.map(n=>a.rooms[n-1].name).sort());
  for(const r of b.rooms)for(const q of [r.spawn,r.station,r.warp,r.entry,...r.links,...r.hides]){
    assert(hospitalClear(q.x,q.z,f),r.code);
  }
  console.log(JSON.stringify({floor:f,rooms:b.rooms.length,doors:[a.doors.length,b.doors.length],ports:[a.ports.length,b.ports.length],spots:b.spots.length}));
}

// Trace marker keys encode coordinates. Compare the physical destination
// names and floors, then ask the actual host to resolve each new landing.
const trace=hospitalTraceStations();
const stationKeys=list=>list.map(q=>[q.floor,q.title]);
assert.deepEqual(stationKeys(trace),stationKeys(tasks.hospitalTraceStations()));
const world=newGame([0],{map:"hospital",questEnabled:true});
for(const closed of [false,true]){
  world.hospital.closed=Object.fromEntries(levels.flatMap(f=>hospitalPlans[f].doors.map(d=>[d.id,closed])));
  for(const q of trace){
    const at=traceStationLanding(world,q.id);
    assert(at&&at.floor===q.floor&&hospitalClear(at.x,at.z,at.floor,world),q.id);
  }
}
console.log(trace.length+" Trace stations resolve with doors both open and closed");

function sample(create,specs,n,seed){
  const original=Math.random;
  try{
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const g=create(Array.from({length:n},(_,i)=>i),{map:"hospital",questEnabled:true,ghostSlot:8});
    return [g.seconds,g.hospital.fuseRooms,g.hospital.routeSearchRooms,g.firstAid.points,
      g.drops.map(q=>[q.item.type,q.item.id,q.floor]),
      specs(g).map(q=>[q.id,q.title,q.stationId,q.floor,q.questType])];
  }finally{Math.random=original;}
}
for(let n=1;n<=8;n++)for(let seed=1;seed<=32;seed++)
  assert.deepEqual(sample(newGame,hospitalQuestSpecs,n,seed),sample(host.newGame,tasks.hospitalQuestSpecs,n,seed));
console.log("256 seeded rounds match the baseline quest order, supplies and item IDs");

// Start with visual contact. From the first tick use ordinary sprint inputs
// and the live hunter AI only, including its own perception and attacks.
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
let seed=71277;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
for(const f of levels){
  const plan=hospitalPlans[f],cases=[];
  for(const q of plan.passages){
    const dir=Math.sign(q.z),at=t=>({x:q.x,z:q.z+dir*t,floor:f});
    cases.push([q.from+"/"+q.to,at(-q.d/2+Math.min(q.d-.45,3.8)),at(-q.d/2-.42),at(q.d/2+.78),dir]);
  }
  for(const r of plan.rooms.filter(r=>r.service)){
    cases.push([r.code,r.spawn,{...r.entry,z:r.z-r.dir*Math.min(4.25,r.d/2+.74)},{...r.service,z:r.service.z+r.dir*.8},r.dir]);
  }
  for(const type of ["warden","shadow"])for(const lead of ["running","close"]){
    const stats={floor:f,type,lead,runs:0,crossed:0,followed:0,caught:0};
    for(const [id,start,enemy,end,dir] of cases){
      const g=newGame([0],{map:"hospital",questEnabled:true,ghostType:type}),p=g.players[0],a=g.ghost;
      const hunter=lead==="close"?{...enemy,z:start.z-dir*2.45}:enemy;
      Object.assign(a,hunter,{active:true,wakeRemaining:0,delay:0});Object.assign(p,start);
      const legal=q=>q.floor===f&&hospitalClear(q.x,q.z,f,g);
      assert(legal(p)&&legal(a)&&legal(end)&&ghostCanSee(a,p,g),id+" start");
      const turn=[-1,1].map(s=>({...end,x:end.x+s*2.6})).find(legal);
      assert(turn,id+" turn");
      let crossed=false,through=false,trail=false;
      for(let i=0;i<320&&!g.result&&!a.catches&&!through;i++){
        const next=hospitalWaypoint(p,crossed?turn:end,g);
        assert(next,id);
        const yaw=Math.atan2(p.x-next.x,p.z-next.z);
        step(g,{0:{yaw,pitch:0,forward:Math.min(1,distance(p,next)*8),right:0,run:true}},.025);
        assert(legal(p)&&legal(a),id+" collision");
        trail||=!!a.trail;
        crossed||=dir*(p.z-end.z)>-.13;
        through||=dir*(a.z-end.z)>-.59;
      }
      assert(trail||a.catches,id+" no pursuit");
      assert(through||a.catches,id+" hunter stalled");
      stats.runs++;stats.crossed+=+crossed;stats.followed+=+through;stats.caught+=+!!a.catches;
    }
    if(lead==="running")assert.equal(stats.crossed,stats.runs);
    else assert(stats.caught>0);
    console.log(JSON.stringify(stats));
  }
}
