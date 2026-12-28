import fs from 'node:fs';
import {hospitalPlan,hospitalOutline,hospitalPlans,levelName,levelCode,cores,shafts,hospitalEscapeGates,pad} from '../../../src/hospital-plan.js';
import {hospitalProfiles,identity} from '../../../src/map-scope.js';
import {osmanCameras} from '../../../src/osman-cameras.js';
const dir=new URL('./',import.meta.url),data=JSON.parse(fs.readFileSync(new URL('placements.json',dir)));
const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const el=(tag,a={},c='')=>'<'+tag+Object.entries(a).map(([k,v])=>' '+k+'="'+esc(v)+'"').join('')+'>'+esc(c)+'</'+tag+'>';
const styles='<style>text{font-family:"Noto Sans Thai","DejaVu Sans",sans-serif}.code{font-size:10px;fill:#d8e7ee;text-anchor:middle}.name{font-size:8px;fill:#b7c7d0;text-anchor:middle}</style>';
for(const profile of Object.keys(hospitalProfiles)){
 const pf=hospitalProfiles[profile],d=identity(pf),floors=pf.floors,g={hospital:d};g.photoCameras=osmanCameras(g);
 const W=floors.length===1?850:1600,H=floors.length<=2?820:1490,parts=[],e=(tag,a,c='')=>parts.push(el(tag,a,c));
 e('rect',{width:W,height:H,fill:'#081827'});
 e('text',{x:34,y:52,fill:'#eff9ff','font-size':31,'font-weight':700},'03:33  |  โรงพยาบาลร้าง · จุดจู๊ค');
 e('text',{x:34,y:86,fill:'#aac7d6','font-size':17},profile.toUpperCase()+' · ผังจากซอร์สเกมจริง / จุดเสนอ ยังไม่เปิดใช้');
 e('circle',{cx:44,cy:118,r:8,fill:'#45dbe9'});e('text',{x:61,y:124,fill:'#eff9ff','font-size':17},'HW ช่องปีน');
 e('rect',{x:245,y:110,width:17,height:17,rx:3,fill:'#f8ba55'});e('text',{x:271,y:124,fill:'#fff5df','font-size':17},'HP ไม้กระดาน');
 e('circle',{cx:475,cy:118,r:7,fill:'#cf97ee'});e('text',{x:490,y:124,fill:'#ddcaeb','font-size':17},'กล้องออสมัน');
 e('text',{x:690,y:124,fill:'#add0df','font-size':14},'↑ เหนือ −Z');
 for(let i=0;i<floors.length;i++){
  const f=floors[i],ox=25+(i%2)*790,oy=150+Math.floor(i/2)*670,scale=4.4,X=x=>380+x*scale,Z=z=>324+z*scale;
  parts.push('<g transform="translate('+ox+' '+oy+')">');
  e('rect',{width:760,height:640,rx:16,fill:'#102535',stroke:'#365564','stroke-width':1.5});
  e('text',{x:18,y:33,fill:'#eaf5fa','font-size':23,'font-weight':700},levelName(f));
  const plan=hospitalPlan(d,f);
  e('polygon',{points:hospitalOutline(d,f).map(([x,z])=>X(x)+','+Z(z)).join(' '),fill:'#19373d',stroke:'#638489','stroke-width':1});
  const rect=(q,fill,extra={})=>e('rect',{x:X(q.x-q.w/2),y:Z(q.z-q.d/2),width:q.w*scale,height:q.d*scale,fill,...extra});
  for(const r of plan.rooms)rect(r, r.style==='bed'?'#25394a':r.style==='power'?'#3c3630':'#253e42',{stroke:'#2d484f','stroke-width':.35});
  for(const r of plan.sealed??[]){rect(r,'#492c36',{stroke:'#93545e','stroke-width':.5});e('path',{d:'M'+X(r.x-r.w/2)+' '+Z(r.z-r.d/2)+'L'+X(r.x+r.w/2)+' '+Z(r.z+r.d/2)+'M'+X(r.x-r.w/2)+' '+Z(r.z+r.d/2)+'L'+X(r.x+r.w/2)+' '+Z(r.z-r.d/2),stroke:'#c17176','stroke-width':.8,fill:'none'})}
  for(const q of plan.props){if(['stairwell','lift'].includes(q.kind))continue;rect(q,['car','ambulance','bed','unit','tank','mast','station'].includes(q.kind)?'#4f6667':'#344a4e',{opacity:.70,rx:.8})}
  for(const q of plan.walls){
   const a=q.cos!=null?Math.atan2(q.sin,q.cos)*180/Math.PI:0;
   rect(q,q.shutter?'#bd786f':q.window?'#7295ad':'#adc3cc',{...(a?{transform:'rotate('+a+' '+X(q.x)+' '+Z(q.z)+')'}:{})});
  }
  if(profile!=='compact')for(const c of cores){rect({x:c.x,z:c.z+c.dir*3.5,w:5.6,d:7},'#182c37',{stroke:'#7da9af'});e('text',{x:X(c.x),y:Z(c.z+c.dir*3.5)+3,fill:'#e0e8ef','font-size':11,'text-anchor':'middle'},c.id)}
  for(const q of plan.rooms){e('text',{x:X(q.x),y:Z(q.z)-1,class:'code'},q.code.split('-').at(-1));if(q.w>=7)e('text',{x:X(q.x),y:Z(q.z)+9,class:'name'},q.name)}
  for(const q of hospitalEscapeGates.filter(q=>q.floor===f&&pf.routes.includes(q.route)))rect(q,'#84f0b8',{stroke:'#84f0b8','stroke-width':1.5});
  if(f===13){e('circle',{cx:X(pad.x),cy:Z(pad.z),r:24,fill:'none',stroke:'#84f0b8','stroke-width':2});e('text',{x:X(pad.x),y:Z(pad.z)+4,fill:'#84f0b8','font-size':16,'text-anchor':'middle'},'H')}
  for(const q of g.photoCameras.filter(q=>q.floor===f))e('circle',{cx:X(q.x),cy:Z(q.z),r:4,fill:'#cf97ee',stroke:'#57365f','stroke-width':1});
  const labels=[];
  for(const q of [...data.windows,...data.pallets].filter(q=>q.floor===f&&q.profiles.includes(profile))){
   const x=X(q.x),y=Z(q.z),isW=q.id.startsWith('HW'),color=isW?'#45dbe9':'#f8ba55',r=isW?1.25:q.width;
   const dx=q.axis==='x'?r*scale/2:0,dy=q.axis==='z'?r*scale/2:0;
   e('line',{x1:x-dx,y1:y-dy,x2:x+dx,y2:y+dy,stroke:color,'stroke-width':4.2,'stroke-linecap':'round'});
   const shifts=[[0,-19],[25,15],[-25,15],[35,-19],[-35,-19],[0,25],[36,24],[-36,24]];
   let pos=q.id==='HP04'?[x-30,y+23]:q.id==='HW07'?[x+24,y-23]:shifts.map(([a,b])=>[x+a,y+b]).find(([lx,ly])=>labels.every(([u,v])=>Math.abs(lx-u)>36||Math.abs(ly-v)>20))??[x,y-25];
   const [lx,ly]=pos;labels.push(pos);
   e('line',{x1:x,y1:y,x2:lx,y2:ly,stroke:color,'stroke-width':1});
   e('rect',{x:lx-18,y:ly-10,width:36,height:20,rx:4,fill:color,stroke:'#0e2533','stroke-width':.8});
   e('text',{x:lx,y:ly+4,fill:'#102535','font-size':11.5,'font-weight':700,'text-anchor':'middle'},q.id);
  }
  const n=data.windows.filter(q=>q.floor===f&&q.profiles.includes(profile)).length,m=data.pallets.filter(q=>q.floor===f&&q.profiles.includes(profile)).length;
  e('text',{x:20,y:621,fill:'#c6dce7','font-size':16},'จุดปีน '+n+' | ไม้พับ '+m+' • 1 ม. = 4.4 px');
  parts.push('</g>');
 }
 e('text',{x:34,y:H-10,fill:'#aac7d6','font-size':14},'รหัสห้องบนผังตรงกับ hospital-plan.js · ไม่เจาะผนังนอก/ราว/เขตปิด');
 fs.writeFileSync(new URL('map-'+profile+'.svg',dir),'<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">'+styles+parts.join('')+'</svg>');
}
