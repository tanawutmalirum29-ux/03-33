import fs from 'node:fs';
import {hospitalPlan,hospitalClear,hospitalStairAt,hospitalOutline} from '../../../src/hospital-plan.js';
import {hospitalProfiles,identity} from '../../../src/map-scope.js';
import {osmanCameras} from '../../../src/osman-cameras.js';
const dir=new URL('./',import.meta.url),p=JSON.parse(fs.readFileSync(new URL('placements.json',dir)));
const report={disclaimer:'Approximate half-metre same-floor static-grid connectivity with all proposed pallets represented by Roman thickness 0.22 as a conservative barrier proxy. Doors/devices excluded; no proposed window links, no real gameplay nav or collision change.',checks:[]};
const step=.5;
for(const [profile,pf] of Object.entries(hospitalProfiles))for(const floor of pf.floors){
 const active=p.pallets.filter(q=>q.floor===floor&&q.profiles.includes(profile));
 const ws=p.windows.filter(q=>q.floor===floor&&q.profiles.includes(profile));
 const d={...identity(pf),closed:{},exitOpenings:{}},game={hospital:d,staticGrid:true};game.photoCameras=osmanCameras(game);
 const outline=hospitalOutline(d,floor),minX=Math.floor(Math.min(...outline.map(q=>q[0]))/step)*step,minZ=Math.floor(Math.min(...outline.map(q=>q[1]))/step)*step,maxX=Math.ceil(Math.max(...outline.map(q=>q[0]))/step)*step,maxZ=Math.ceil(Math.max(...outline.map(q=>q[1]))/step)*step;
 const nx=Math.round((maxX-minX)/step)+1,nz=Math.round((maxZ-minZ)/step)+1,len=nx*nz;
 const pos=i=>[minX+(i%nx)*step,minZ+Math.floor(i/nx)*step];
 function build(boards){
  const g={...game,romanWalls:boards.map(q=>({id:q.id,floor:q.floor,ax:q.x-(q.axis==='x'?q.width/2+.10:0),az:q.z-(q.axis==='z'?q.width/2+.10:0),bx:q.x+(q.axis==='x'?q.width/2+.10:0),bz:q.z+(q.axis==='z'?q.width/2+.10:0)}))};
  const free=new Uint8Array(len),labels=new Int32Array(len),sizes=[0],queue=new Int32Array(len);
  for(let i=0;i<len;i++){const [x,z]=pos(i);free[i]=Number(!hospitalStairAt({x,z,floor})&&hospitalClear(x,z,floor,g))}
  let c=0;
  for(let i=0;i<len;i++)if(free[i]&&!labels[i]){
   c++;let h=0,t=0;queue[t++]=i;labels[i]=c;
   while(h<t){const j=queue[h++],col=j%nx,row=Math.floor(j/nx);for(const [k,ok] of [[j-1,col>0],[j+1,col<nx-1],[j-nx,row>0],[j+nx,row<nz-1]])if(ok&&free[k]&&!labels[k]){const [x,z]=pos(j),[u,v]=pos(k);if(!hospitalClear((x+u)/2,(z+v)/2,floor,g))continue;labels[k]=c;queue[t++]=k;}}
   sizes[c]=t;
  }
  const nearest=(x,z)=>{let best=0,dist=Infinity;for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){const i=Math.round((x-minX)/step)+u,j=Math.round((z-minZ)/step)+v;if(i<0||j<0||i>=nx||j>=nz)continue;const k=j*nx+i,dd=Math.hypot(minX+i*step-x,minZ+j*step-z);if(labels[k]&&dd<dist){best=labels[k];dist=dd}}return dist<=.71?best:0};
  return {nearest,sizes,largest:Math.max(...sizes)};
 }
 const before=build([]),after=build(active);
 const checks=[];
 for(const q of [...ws,...active]){const dx=q.axis==='z'?1:0,dz=q.axis==='x'?1:0;
  const pair=g=>[-.85,.85].map(v=>g.nearest(q.x+v*dx,q.z+v*dz));
  const a=pair(before),b=pair(after);
  checks.push({id:q.id,beforeConnected:a[0]>0&&a[0]===a[1],afterConnected:b[0]>0&&b[0]===b[1],padsFoundBefore:a.every(Boolean),padsFoundAfter:b.every(Boolean)});
 }
 const stations=hospitalPlan(d,floor).rooms.map(r=>({code:r.code,before:before.nearest(r.entry.x,r.entry.z),after:after.nearest(r.entry.x,r.entry.z)}));
 const groups=new Map();for(const s of stations)if(s.before){const set=groups.get(s.before)??new Set();if(s.after)set.add(s.after);else set.add(-1);groups.set(s.before,set)}
 const splits=[...groups.entries()].filter(([k,v])=>v.size>1||v.has(-1)).map(([k,v])=>({beforeGroup:k,afterGroups:[...v]}));
 report.checks.push({profile,floor,beforeLargest:before.largest,afterLargest:after.largest,checks,stationEntrySplits:splits});
 console.log(profile,floor,checks.filter(x=>!x.afterConnected).map(x=>x.id), 'stationSplits',splits.length);
}
fs.writeFileSync(new URL('route-audit.json',dir),JSON.stringify(report,null,2)+'\n');
