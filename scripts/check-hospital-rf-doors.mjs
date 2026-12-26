// Run from the checkout under test. Each trial has one straight input axis.
// node /path/to/scripts/check-hospital-rf-doors.mjs [--baseline]
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
const src=file=>import(pathToFileURL(resolve("src",file+".js")));
const {newGame,step}=await src("game"),{sight}=await src("floor");
const {hospitalDoorAction,toggleHospitalDoor}=await src("hospital");
const {hospitalPlans,hospitalClear,ROOF,B}=await src("hospital-plan");
const plan=hospitalPlans[ROOF],baseline=process.argv.includes("--baseline");
const closed=Object.fromEntries(plan.doors.map(d=>[d.id,true]));
const stats={front:0,rear:0,side:0,fail:0};
for(const d of plan.doors){
  const r=plan.rooms.find(r=>r.code===d.roomCode);
  const axis=d.w>d.d?"z":"x",lateral=axis==="x"?"z":"x";
  const kind=axis==="x"?"side":d.z===r.front?"front":"rear";
  const sign=kind==="rear"?-r.dir:r.dir;
  const at=t=>({x:d.x,z:d.z,floor:ROOF,[axis]:d[axis]+t*sign});
  const ends=[at(-1.04),at(1.58)],tests=[];
  for(const slot of [0,1])for(const reverse of [0,1]){
    const g=newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
    const p=slot?g.ghost:g.players[0],other=slot?g.players[0]:g.ghost;
    Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
    Object.assign(other,hospitalPlans[B].rooms[0].spawn);
    const start=ends[reverse],end=ends[1-reverse],dir=Math.sign(end[axis]-start[axis]);
    const yaw=Math.atan2(start.x-end.x,start.z-end.z);
    const run=(shut,sprint)=>{
      g.hospital.closed={...closed,[d.id]:shut};
      Object.assign(p,start,{yaw});
      if(!hospitalClear(p.x,p.z,ROOF,g))return false;
      for(let i=0;i<110;i++){
        const prev=p[axis];
        step(g,{[slot]:{yaw,pitch:0,forward:1,right:0,run:sprint}},.025);
        assert(p.floor===ROOF&&!p.transit&&!g.result&&Math.abs(p[lateral]-d[lateral])<1e-5,d.id);
        assert(hospitalClear(p.x,p.z,ROOF,g),d.id);
        if(dir*(p[axis]-end[axis])>=-.04)return !shut;
        if(Math.abs(p[axis]-prev)<1e-6)break;
      }
      const left=dir*(d[axis]-p[axis]);
      return shut&&left>=.315-1e-6&&left<.51;
    };
    const walk=run(false,false),sprint=run(false,true),stop=run(true,true);
    const blocked=!sight(...ends,g);
    const approach=at(reverse?.67:-.67);
    Object.assign(p,approach);
    const opened=hospitalClear(p.x,p.z,ROOF,g)&&toggleHospitalDoor(g,p,d.id);
    const visible=opened&&sight(...ends,g);
    Object.assign(other,at(0));
    const locked=opened&&hospitalDoorAction(g,p,d.id)?.kind==="locked"&&!toggleHospitalDoor(g,p,d.id);
    Object.assign(other,hospitalPlans[B].rooms[0].spawn);
    const close=opened&&toggleHospitalDoor(g,p,d.id);
    tests.push({actor:slot?"hunter":"human",from:reverse?"inside":"outside",walk,sprint,stop,blocked,opened,visible,locked,close});
  }
  const pass=tests.every(t=>Object.values(t).every(Boolean));
  stats[kind]++;if(!pass)stats.fail++;
  console.log(JSON.stringify({id:d.id,kind,x:+d.x.toFixed(3),z:+d.z.toFixed(3),ends,pass,tests}));
}
console.error(stats);
if(baseline)assert.deepEqual(stats,{front:9,rear:6,side:0,fail:6});
else assert.equal(stats.fail,0);
