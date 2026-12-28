import fs from 'node:fs';
import {hospitalPlans,hospitalPlan,hospitalClear,hospitalStairAt,hospitalEscapeGates,pad} from '../../../src/hospital-plan.js';
import {hospitalProfiles,identity} from '../../../src/map-scope.js';
import {osmanCameras} from '../../../src/osman-cameras.js';
const dir=new URL('./',import.meta.url),p=JSON.parse(fs.readFileSync(new URL('placements.json',dir)));
const gs={};for(const [id,profile] of Object.entries(hospitalProfiles)){const h={...identity(profile),closed:{},exitOpenings:{}},g={hospital:h};g.photoCameras=osmanCameras(g);gs[id]=g}
const report={base:p.base_commit,disclaimer:'Static source samples with current camera placements, dynamic doors/devices both defaults and closed flags. Not a built obstruction, timing or playtest.',windows:[],pallets:[]};
const roomAt=(p,x,z)=>p.rooms.find(r=>Math.abs(r.x-x)<r.w/2-.02&&Math.abs(r.z-z)<r.d/2-.02);
for(const kind of ['windows','pallets'])for(const item of p[kind]){
 const checks=[];
 for(const profile of item.profiles){
  const g=gs[profile],{floor,x,z,axis}=item,plan=hospitalPlan(g.hospital,floor);
  if(!plan)throw Error(item.id+' closed floor');
  const dx=axis==='z'?1:0,dz=axis==='x'?1:0;
  const closed=Object.fromEntries([...plan.doors,...plan.devices].map(q=>[q.id,true]));
  const modes=[g,{...g,hospital:{...g.hospital,closed}}];
  const padClear=modes.every(world=>[-.85,.85].every(v=>[-.18,0,.18].every(t=>[-.07,.07].every(r=>{
   const a=x+dx*(v+r)+dz*t,b=z+dz*(v+r)+dx*t;
   return !hospitalStairAt({floor,x:a,z:b})&&hospitalClear(a,b,floor,world)
  }))));
  const center=hospitalClear(x,z,floor,g);
  let sourceWall,roomMatch,supports;
  if(kind==='windows'){
   sourceWall=plan.walls.some(w=>!w.edge&&!w.shutter&&!w.cover&&!w.window&&w.cos==null&&(axis==='x'?Math.abs(w.z-z)<.005&&Math.abs(w.x-x)+.625<=w.w/2+.002&&w.w>w.d:Math.abs(w.x-x)<.005&&Math.abs(w.z-z)+.625<=w.d/2+.002&&w.d>w.w));
   const A=roomAt(plan,x-dx*.85,z-dz*.85),B=roomAt(plan,x+dx*.85,z+dz*.85);
   roomMatch=(A?.code??null)===item.roomA&&(B?.code??null)===item.roomB;
  }else{
   supports=[-1,1].every(s=>!hospitalClear(x+s*dz*(item.width/2+.12),z+s*dx*(item.width/2+.12),floor,g));
  }
  const safety=!plan.ports.some(q=>Math.hypot(q.x-x,q.z-z)<3.2)&&!plan.doors.some(q=>Math.hypot(q.x-x,q.z-z)<2.3)&&!plan.devices.some(q=>Math.hypot(q.x-x,q.z-z)<1.9)&&!plan.rooms.some(r=>Math.hypot(r.station.x-x,r.station.z-z)<2.0)&&!plan.spots.some(q=>['hide','vent','glass'].includes(q.kind)&&Math.hypot(q.x-x,q.z-z)<1.9)&&!g.photoCameras.some(q=>q.floor===floor&&Math.hypot(q.x-x,q.z-z)<2.8)&&!hospitalEscapeGates.some(q=>q.floor===floor&&Math.hypot(q.x-x,q.z-z)<5)&&!(floor===13&&Math.hypot(pad.x-x,pad.z-z)<8);
  const pass=padClear&&safety&&(kind==='windows'?!center&&sourceWall&&roomMatch:center&&supports);
  checks.push({profile,padClear,center,sourceWall,roomMatch,supports,safety,pass});
  if(!pass)console.log('FAIL',item.id,checks.at(-1));
 }
 report[kind].push({id:item.id,floor:item.floor,checks});
}
for(const kind of ['windows','pallets']){const c=report[kind].flatMap(i=>i.checks);console.log(kind,c.filter(x=>x.pass).length,'/',c.length)}
fs.writeFileSync(new URL('geometry-audit.json',dir),JSON.stringify(report,null,2)+'\n');
if([...report.windows,...report.pallets].some(i=>i.checks.some(q=>!q.pass)))process.exitCode=1;
