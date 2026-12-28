import fs from 'node:fs';
import {dormPlan} from '../../../src/dorm-scope.js';
import {dormClear} from '../../../src/dorm-path.js';
import {dormProfiles,identity} from '../../../src/map-scope.js';
import {osmanCameras} from '../../../src/osman-cameras.js';
import {plans} from '../../../src/dorm-plan.js';
const dir=new URL('./',import.meta.url);
const p=JSON.parse(fs.readFileSync(new URL('placements.json',dir)));
const report={base:p.base_commit,disclaimer:"Static geometry samples in source, with proposed bed shifts applied only in this process. Not runtime animation/collider/nav validation.",windows:[],pallets:[]};
for(const w of p.windows)if(w.bedMove){
 const v=w.bedMove,b=plans[w.floor].props.find(q=>q.room===v.room&&q.kind===v.kind);
 if(!b||Math.abs(b.z-v.fromZ)>1e-6)throw Error(w.id+': source bed changed');
 const n={...b,z:v.toZ};
 const boxes=[...plans[w.floor].walls,...plans[w.floor].props.filter(q=>q!==b&&!q.walkable)];
 if(boxes.some(q=>Math.abs(q.x-n.x)<(q.w+n.w)/2&&Math.abs(q.z-n.z)<(q.d+n.d)/2))throw Error(w.id+': shifted bed overlaps static footprint');
 b.z=v.toZ;
}
for(const [kind,items] of [['windows',p.windows],['pallets',p.pallets]])for(const item of items){
 const checks=[];
 for(const profile of item.profiles){
  const {x,z,floor,axis}=item, d={...identity(dormProfiles[profile]),done:[],cartZ:0},game={dorm:d};
  game.photoCameras=osmanCameras(game);
  const dx=axis==='z'?1:0,dz=axis==='x'?1:0;
  const clear=(v,t)=>dormClear(game,x+dx*v+dz*t,z+dz*v+dx*t,floor,.30);
  const pads=[-.73,.73].every(v=>[-.15,0,.15].every(t=>clear(v,t)));
  const center=clear(0,0),plan=dormPlan(d,floor);
  const wall=kind==='windows'?plan.walls.some(q=>q.kind==='wall'&&(axis==='z'?Math.abs(q.x-x)<.001&&Math.abs(q.z-z)+.625<=q.d/2+.001:Math.abs(q.z-z)<.001&&Math.abs(q.x-x)+.625<=q.w/2+.001)):undefined;
  const supports=kind==='pallets'?[-item.width/2-.12,item.width/2+.12].every(t=>!clear(0,t)):undefined;
  const pass=pads&&(kind==='windows'?!center&&wall:center&&supports);
  checks.push({profile,pads,center,wall,supports,pass});
  if(!pass)throw Error(JSON.stringify({id:item.id,profile,pads,center,wall,supports}));
 }
 report[kind].push({id:item.id,floor:item.floor,checks});
}
for(const kind of ['windows','pallets'])console.log(kind,report[kind].flatMap(x=>x.checks).length,'checks passed');
fs.writeFileSync(new URL('geometry-audit.json',dir),JSON.stringify(report,null,2)+'\n');
