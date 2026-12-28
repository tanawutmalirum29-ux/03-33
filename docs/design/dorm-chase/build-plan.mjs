import fs from 'node:fs';
import { plans } from '../../../src/dorm-plan.js';
import { dormPlan } from '../../../src/dorm-scope.js';
import { dormProfiles,identity } from '../../../src/map-scope.js';
import { drawDormFloor } from '../../../src/dorm-map-art.js';
const dir=new URL('./',import.meta.url), data=JSON.parse(fs.readFileSync(new URL('placements.json',dir)));
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const element=(tag,attrs={},content='')=>'<'+tag+Object.entries(attrs).map(([k,v])=>' '+k+'="'+esc(v)+'"').join('')+'>'+content+'</'+tag+'>';
const W=1020;
for(const profile of ['full','compact','standard']){
 const floors=dormProfiles[profile].floors, d=identity(dormProfiles[profile]), H=floors.length===2?785:1360;
 const parts=[];
 const e=(tag,attrs,c='')=>parts.push(element(tag,attrs,esc(c)));
 e('rect',{width:W,height:H,fill:'#081827'});
 e('text',{x:34,y:54,fill:'#f3f8fb','font-size':29,'font-weight':700},'03:33  |  หอพักต้องห้าม · จุดจู๊ค');
 e('text',{x:34,y:87,fill:'#94b8c8','font-size':17},'ผังข้อเสนอ '+profile.toUpperCase()+' · พิกัดจากเกมจริง • ไม่ได้เปิดใช้ในเกม');
 e('circle',{cx:48,cy:120,r:9,fill:'#40dbea'}); e('text',{x:65,y:126,fill:'#e0f7fb','font-size':17},'W หน้าต่าง/ผนังพังให้ปีน');
 e('rect',{x:367,y:112,width:18,height:18,rx:3,fill:'#f8b64a'});e('text',{x:394,y:126,fill:'#fff1cb','font-size':17},'P ไม้กระดานพับ');
 e('text',{x:685,y:126,fill:'#b5cbd7','font-size':15},'↑ เหนือ = −Z');
 for(let i=0;i<floors.length;i++){
  const f=floors[i],col=i%2,row=Math.floor(i/2),ox=25+col*500,oy=160+row*575,scale=7.05, X=x=>250+x*scale,Z=z=>290+z*scale;
  parts.push('<g transform="translate('+ox+' '+oy+')">');
  e('rect',{x:0,y:0,width:480,height:550,rx:15,fill:'#102536',stroke:'#2c4759','stroke-width':1.5});
  e('text',{x:18,y:37,fill:'#e1f0f7','font-size':22,'font-weight':700},f===4?'ดาดฟ้า':'ชั้น '+f);
  const plan=dormPlan(d,f);drawDormFloor(e,plan,f,{X,Z,scale});
  for(const item of [...data.windows,...data.pallets].filter(v=>v.floor===f&&v.profiles.includes(profile))){
   const x=X(item.x),y=Z(item.z),w=item.id.startsWith('W'),c=w?'#40dbea':'#f8b64a';
   const r=w?1.25:item.width,dx=item.axis==='x'?scale*r/2:0,dy=item.axis==='z'?scale*r/2:0;
   e('line',{x1:x-dx,y1:y-dy,x2:x+dx,y2:y+dy,stroke:c,'stroke-width':5,'stroke-linecap':'round'});
   const side=item.x<0?-1:1, lx=x+side*29,ly=y+(item.id==="W09"?20:-14);
   e('path',{d:'M'+x+' '+y+'L'+lx+' '+ly,stroke:c,'stroke-width':1.2,fill:'none'});
   e('rect',{x:lx-17,y:ly-12,width:34,height:23,rx:5,fill:c,stroke:'#102536','stroke-width':1});
   e('text',{x:lx,y:ly+5,'text-anchor':'middle','font-size':14,'font-weight':700,fill:'#0a2130'},item.id);
  }
  if(f===3&&(profile==='full')){
    const x=X(data.existingBreach.x),y=Z(data.existingBreach.z);
    e('circle',{cx:x,cy:y,r:5,fill:'#9ee7aa',stroke:'#0d2530','stroke-width':1.3});e('text',{x:x-11,y:y+13,fill:'#b8edb4','font-size':11,'text-anchor':'end'},'304–305 เดิม');
  }
  const nw=data.windows.filter(v=>v.floor===f&&v.profiles.includes(profile)).length,np=data.pallets.filter(v=>v.floor===f&&v.profiles.includes(profile)).length;
  e('text',{x:18,y:527,fill:'#c3d9e6','font-size':16},'จุดปีน '+nw+'  |  ไม้พับ '+np+'  •  สเกล 1 ม. = 7.05 px');
  parts.push('</g>');
 }
 e('text',{x:34,y:H-24,fill:'#a5bbc9','font-size':14},'ผนังและเลขห้องอ้างอิง src/dorm-plan.js + dorm-scope.js · W/P เป็นจุดเสนอ');
 const style='<style>text{font-family:"Noto Sans Thai","DejaVu Sans",sans-serif}.dormLabel{text-anchor:middle;font-size:9px;fill:#d8e6e9}.roomNumber{font-size:10px;font-weight:700}.stairLetter{fill:#d0edeb;font-weight:700}.roomName{font-size:8px}.planWing{fill:#94b4c1;font-size:11px}.gateName{fill:#b6eac8;font-size:8px}</style>';
 fs.writeFileSync(new URL('map-'+profile+'.svg',dir),'<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">'+style+parts.join('')+'</svg>');
}
