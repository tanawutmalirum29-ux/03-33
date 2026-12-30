// One local, north-up floor map. The world/journal already provide the
// geometry and quest targets; no additional network position is requested.
import {drawChaseMarks} from "./chase-marks.js";
import {wingInk} from "./dorm-map-art.js";
import { isCompact } from "./map-scope.js";
import { hospitalPlan,hospitalLevelsFor,hospitalOutline, levels as hospitalLevels, levelName as hospitalLevelName, cores, F1 } from "./hospital-plan.js";
import { hospitalQuestOverview,hospitalEscapePlans } from "./hospital.js";
import {dormPlan,dormLevelsFor} from "./dorm-scope.js";
import { flights, levelName, stairFoot } from "./dorm-plan.js";
import { recommendationObjectives, available, target,dormRoutes } from "./dorm-quests.js";
import { walls, roomsOn, desk, panel, radio, exit, bells, locationLabel } from "./floor.js";
import { stairs } from "./stairs.js";
import { valves } from "./story.js";
import { CONTROL_ROOM } from "./cameras.js";
import { hunterAllyPoint } from "./hunters.js";
import { questMarkers } from "./quest-completion.js";
import { wave, revealed, echoLocation } from "./echo.js";
import { listenPulse } from "./listen-perk.js";
import {teamHitRevealFor} from "./team-hit-reveal.js";
import {samePhotoDimension} from "./world-dimension.js";
import {exitProgress} from "./exit-ui.js";

const finiteAt=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const validFloor=(game,f)=> (game.hospital?hospitalLevelsFor(game.hospital):game.dorm?dormLevelsFor(game.dorm):[2,3]).includes(f);
const roomPoint=number=>{const r=desk(number);return r?{x:r.wing+r.side*4.5,z:r.z,floor:Math.floor(number/100),room:number}:null;};
const floorTitle=f=>hospitalLevels.includes(f)?hospitalLevelName(f):levelName(f);

// Explicitly allow only data the existing role can see in the full journal
// or during a time-limited cane/listen effect. No enemy/bot actor traversal
// is used to generate ordinary markers.
export function liveMapData(game,viewer,task,viewerSlot=null){
 if(!game||!finiteAt(viewer)||!validFloor(game,viewer.floor)||viewer.eliminated||viewer.hearts===0||game.result)return null;
 const floor=viewer.floor,ghost=!!viewer.type&&!viewer.job;
 const map={floor,ghost,quest:[],drops:[],rescues:[],echoes:[],pulse:null,crossFloor:[],own:{x:viewer.x,z:viewer.z}};
 const push=(dest,at,meta={})=>{
   if(finiteAt(at)&&at.floor===floor)dest.push({x:at.x,z:at.z,floor,...meta});
 };
 if(ghost){
   map.ally=hunterAllyPoint(game,viewer);
   for(const q of questMarkers(game,viewer))push(map.quest,q,{kind:q.inactive?"inactivity":q.failed?"failure":"completion"});
 }else if(game.hospital){
   const tasks=hospitalQuestOverview(game).filter(t=>["open","working"].includes(t.status)||t.type==="exit"&&t.status==="done"&&exitProgress(game,t.route).open);
   for(const q of tasks){
     const route=q.type==="exit",p=route?exitProgress(game,q.route):null;
     push(map.quest,q,{kind:route?"exit":"quest",selected:q.id===task?.id,id:q.id,...(route?{exitOpen:p.open,exitPercent:p.percent}:null)});
   }
   // Open exits remain visible after their preparation is complete and
   // the task is no longer offered as a quest.
   for(const [i,plan] of hospitalEscapePlans(game.hospital).entries()){
     const p=exitProgress(game,i);
     if(p.open&&!tasks.some(q=>q.type==="exit"&&Number(q.route)===i))
       push(map.quest,plan.exit,{kind:"exit",selected:false,id:"hospital:route:"+i+":open",exitOpen:true,exitPercent:100});
   }
   const selected=tasks.find(t=>t.id===task?.id);
   if(selected&&selected.floor!==floor){
     for(const q of cores)push(map.quest,{x:q.x,z:q.z,floor},{kind:"stairs",selected:true,up:selected.floor>floor});
   }
 }else if(game.dorm){
   const routes=dormRoutes(game);
   const ids=new Set([...recommendationObjectives(game),...["frontKey","fireKey","rearKey"].filter(k=>available(game,k))]);
   if(task?.id&&(available(game,task.id)||viewer.work?.id===task.id))ids.add(task.id);
   for(const id of routes){const p=exitProgress(game,id);if(p.open||p.elapsed>0)ids.add(id);}
   for(const id of ids){
     const at=target(game,id);if(!at)continue;
     const q=at.kind==="lock"||at.id==="312-lock"?at.stand??at:at;
     const route=routes.includes(id),p=route?exitProgress(game,id):null;
     push(map.quest,q,{kind:route?"exit":"quest",selected:id===task?.id,id,room:typeof at.id==="number"?at.id:null,...(route?{exitOpen:p.open,exitPercent:p.percent}:null)});
   }
   if(task?.target?.floor&&task.target.floor!==floor&&ids.has(task.id)){
     const up=task.target.floor>floor;
     for(const s of flights)if(s.id!=="C"||game.dorm.done.includes("fireKey"))
       push(map.quest,stairFoot(s,floor,up),{kind:"stairs",selected:true,up});
   }
 }else if(task){
   const id=task.target,mark=(p,meta={})=>push(map.quest,p,{kind:"quest",selected:true,...meta});
   const markStairs=()=>{for(const s of stairs)if(s.id!=="fire"||game.stage!=="search")mark({...s,floor},{kind:"stairs",up:floor===2});};
   const onCorrectFloor=(p,meta={})=>p?.floor===floor?mark(p,meta):p&&markStairs();
   if(typeof id==="number")onCorrectFloor(roomPoint(id),{room:id});
   else if(id==="fuses"){
     // A fuse search intentionally reveals only its wing, NOT the hidden
     // exact drawer / room. Match the journal's candidate-room guidance.
     const pendingWings=new Set((game.fuses||[]).filter(f=>!f.taken&&Math.floor(f.room/100)===floor).map(f=>desk(f.room)?.wing));
     for(const r of roomsOn(floor))if(r.number!==CONTROL_ROOM&&pendingWings.has(r.wing))mark(roomPoint(r.number),{selected:false,search:true});
   }else if(id==="bells"){
     for(const number of bells)if(game.order.indexOf(number)>=game.rung)mark(roomPoint(number),{selected:false,room:number});
   }else if(id==="evidence"){
     for(const [i,n] of (game.evidenceRooms||[]).entries())if(!game.found[i])mark(roomPoint(n),{room:n});
   }else if(id==="valves"){
     for(const [i,n] of valves.entries())if(!game.water[i])mark(roomPoint(n),{room:n});
   }else if(id==="stairs")markStairs();
   else if(id==="panel"||id==="radio"||id==="exit"){
     const actual=({panel,radio,exit}[id]);
     const targetFloor=id==="exit"?exit.floor:id==="panel"?(game.stage==="pump"?2:3):(["fax","evidence"].includes(game.stage)?2:3);
     onCorrectFloor({...actual,floor:targetFloor});
   }
 }
 if(!ghost){
   const slot=viewerSlot??Object.keys(game.players||{}).find(id=>game.players[id]===viewer);
   const marks=Array.isArray(game.teamHitReveal)?game.teamHitReveal:teamHitRevealFor(game,slot==null?null:Number(slot));
   const active=marks.filter(r=>r.rescueRemaining>1e-9&&samePhotoDimension(viewer,r.actor));
   const shown=new Set();
   const markRescue=(q,owner)=>{
     if(shown.has(owner)||String(owner)===String(slot))return;
     shown.add(owner);push(map.rescues,q,{kind:"rescue"});
     if(q.floor!==floor&&validFloor(game,q.floor))map.crossFloor.push({floor:q.floor,kind:"rescue",place:q.room||locationLabel({...q,v2:!!game.dorm},game)});
   };
   for(const r of active){
     if(r.kind==="survivor")markRescue(r.actor,r.slot);
     else{
       push(map.echoes,r.actor,{kind:"rescueHunter",alpha:1});
       if(r.actor.floor!==floor&&validFloor(game,r.actor.floor))map.crossFloor.push({floor:r.actor.floor,kind:"rescueHunter",place:locationLabel(r.actor,game)});
     }
   }
   for(const q of Object.values(game.team?.pings||{}))if(q.kind==="rescue"&&q.expires>game.team.time&&game.players[q.owner]?.downed&&samePhotoDimension(viewer,q))markRescue(q,q.owner);
   for(const d of game.drops||[])if(d.item&&!["light","ward"].includes(d.item.type))push(map.drops,d,{kind:"drop",selected:task?.target==="drop"});
 }
 // A hidden player may consult the static plan, but not use a live
 // special scan while hiding (same rule as the prior radar).
 if(!viewer.hidden){
   const pulse=ghost?listenPulse(viewer):wave(viewer,viewer);
   if(pulse&&pulse.floor===floor)map.pulse={x:pulse.x,z:pulse.z,radius:pulse.radius,remaining:pulse.remaining};
   const cross=(at,kind)=>{
     if(!finiteAt(at)||at.floor===floor||!validFloor(game,at.floor))return;
     const title=locationLabel({...at,v2:!!game.dorm},game);
     map.crossFloor.push({floor:at.floor,kind,place:title});
   };
   if(ghost&&pulse){
     for(const q of viewer.listenMarks||[])if(q.ttl>0){
       push(map.echoes,q,{kind:"listen",alpha:Math.min(1,q.ttl*2)});
       cross(q,"listen");
     }
   }else if(!ghost){
     // echoLocation is the existing time-limited, authorized location.
     // Avoid showing inactive or eliminated hunters through stale state.
     const signal=game.ghost?.active&&game.ghost.hearts!==0?echoLocation(game,viewer):null;
     if(signal){push(map.echoes,signal,{kind:"cane",alpha:1});cross(signal,"cane");}
     if(pulse&&!game.dorm&&!game.hospital)
       for(const ally of Object.values(game.players||{}))if(ally!==viewer&&!ally.eliminated&&!ally.hidden&&ally.floor===floor&&revealed(game,viewer,ally))
         push(map.echoes,ally,{kind:"ally",alpha:1});
   }
 }
 return map;
}

const W=340,H=270;
export function floorProjection(game,floor){
 const bounds=isCompact(game.hospital)?[-70,31,-25,60]:game.hospital?(floor===F1?[-70,70,-60,60]:[-61,61,-41,41]):game.dorm?(floor===1?[-30,30,-24,24]:[-23.4,28.2,-16.4,16.4]):[-7.6,21.8,-24.3,6.7];
 const [xmin,xmax,zmin,zmax]=bounds,s=Math.min((W-18)/(xmax-xmin),(H-17)/(zmax-zmin));
 return {scale:s,X:x=>W/2+(x-(xmin+xmax)/2)*s,Y:z=>H/2+(z-(zmin+zmax)/2)*s};
}
function basePlan(c,game,floor){
 const {scale,X,Y}=floorProjection(game,floor);
 const rect=(q,color,min=0)=>{
  c.fillStyle=color;
  const w=Math.max(min,q.w*scale),h=Math.max(min,q.d*scale);
  c.fillRect(X(q.x)-w/2,Y(q.z)-h/2,w,h);
 };
 c.clearRect(0,0,W,H);c.fillStyle="#081515";c.fillRect(0,0,W,H);
 if(game.hospital){
   const plan=hospitalPlan(game.hospital,floor),shape=hospitalOutline(game.hospital,floor);
   c.beginPath();shape.forEach(([x,z],i)=>i?c.lineTo(X(x),Y(z)):c.moveTo(X(x),Y(z)));c.closePath();c.fillStyle="#263a39";c.fill();
   for(const r of plan.rooms)rect(r,"#1a2e2d");
   for(const w of plan.walls){
     if(w.edge&&isCompact(game.hospital))continue;
     if(!w.angle){rect(w,"#879b94",1);continue;}
     c.save();c.translate(X(w.x),Y(w.z));c.rotate(-w.angle);
     c.fillStyle="#879b94";c.fillRect(-w.w*scale/2,-.5,w.w*scale,Math.max(1,w.d*scale));c.restore();
   }
   for(const q of plan.props)if(q.kind==="stairwell"||q.kind==="lift")rect(q,"#5e756c",2);
   c.textAlign="center";c.textBaseline="middle";c.font="8px sans-serif";c.fillStyle="#a6b7b0";
   for(const r of plan.rooms)if(r.w>8&&r.d>6)c.fillText(String(r.code).split("-").at(-1),X(r.x),Y(r.z));
 }else if(game.dorm){
   const plan=dormPlan(game.dorm,floor);
   if(floor===1)rect({x:0,z:0,w:60,d:48},"#172426");
   rect({x:0,z:0,w:46,d:32},"#243a39");
   if(floor>1&&!plan.closed)rect({x:25.4,z:9.5,w:4.8,d:12},"#243a39");
   rect({x:0,z:0,w:12,d:16},floor===1?"#2f4436":"#081515");
   for(const r of plan.rooms)rect(r,r.id===312?"#523333":"#1a2e2d");
   for(const r of plan.closed??[])rect(r,"#4b3331");
   for(const s of flights)if(!plan.closed||s.id!=="C"){
    rect({x:s.x,z:s.z-3.5,w:s.w,d:7},"#173131",2);
    c.textAlign="center";c.textBaseline="middle";c.font="bold 9px sans-serif";
    c.fillStyle=wingInk(s.id);c.fillText(s.id,X(s.x),Y(s.z-3.5));
   }
   for(const w of plan.walls)rect(w,w.lockedRoom||w.closedFlight?"#c67860":w.kind==="rail"||w.kind==="banister"?"#687b76":"#879b94",1.7);
   for(const q of plan.shortcuts??[]){
    rect(q,"#0a1d1c");
    const x=X(q.x),y=Y(q.z),r=q.w*scale/2-1;
    c.strokeStyle=wingInk(q.wing);c.lineWidth=1.65;c.beginPath();
    c.moveTo(x-r,y);c.lineTo(x+r,y);
    for(const k of [-1,1]){
     c.moveTo(x+k*(r-2.5),y-2.5);c.lineTo(x+k*r,y);c.lineTo(x+k*(r-2.5),y+2.5);
    }
    c.stroke();
   }
   // Small numeric room labels are static. They help on wider iPad/desktop
   // without covering quest diamonds or putting the whole journal on screen.
   c.textAlign="center";c.textBaseline="middle";c.font="10px sans-serif";c.fillStyle="#a6b7b0";
   for(const r of plan.rooms)if(typeof r.id==="number")c.fillText(String(r.id),X(r.x),Y(r.z));
 }else{
   rect({x:7.1,z:-9,w:28.4,d:28},"#223534");
   for(const r of roomsOn(floor))rect({x:r.wing+r.side*4.5,z:r.z,w:5.2,d:7},"#1b2c2c");
   for(const w of walls)rect(w,"#879b94",1.7);
   for(const s of stairs)rect({x:s.x,z:s.z+s.dir*2.7,w:3.6,d:5.4},"#4d625b",2);
   c.textAlign="center";c.textBaseline="middle";c.font="11px sans-serif";c.fillStyle="#a6b7b0";
   for(const r of roomsOn(floor))c.fillText(String(r.number),X(r.wing+r.side*4.5),Y(r.z));
 }
 c.font="bold 13px sans-serif";c.textAlign="right";c.textBaseline="top";c.fillStyle="#cadbd0";c.fillText("↑ N",W-7,5);
}
function drawDiamond(c,x,y,r,color){
 c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();
 c.fillStyle=color;c.fill();c.strokeStyle="#101a19";c.lineWidth=2;c.stroke();
}
function drawDynamic(c,game,map,yaw){
 const {scale,X,Y}=floorProjection(game,map.floor);
 if(game.hospital||game.dorm)drawChaseMarks(game.hospital??game.dorm,map.floor,game.pallets,{scale,X,Y},
   (x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);});
 if(game.hospital){
   c.fillStyle="#de8563";
   for(const d of hospitalPlan(game.hospital,map.floor).doors)if(game.hospital.closed[d.id]){
     const w=Math.max(1.4,d.w*scale),h=Math.max(1.4,d.d*scale);
     c.fillRect(X(d.x)-w/2,Y(d.z)-h/2,w,h);
   }
 }
 if(map.pulse){
   c.beginPath();c.arc(X(map.pulse.x),Y(map.pulse.z),Math.max(1,map.pulse.radius*scale),0,Math.PI*2);
   c.lineWidth=3;c.strokeStyle="#83f1d9";c.stroke();
 }
 for(const q of map.quest){
   const x=X(q.x),y=Y(q.z);
   if(q.search){
     c.fillStyle="#ae864e55";c.fillRect(x-9,y-9,18,18);c.strokeStyle="#ddb668";c.lineWidth=2;c.strokeRect(x-9,y-9,18,18);
     continue;
   }
   if(q.kind==="stairs"){
     c.fillStyle="#ffd482";c.strokeStyle="#152120";c.lineWidth=3;c.font="bold 20px sans-serif";c.textAlign="center";c.textBaseline="middle";
     c.strokeText(q.up?"↑":"↓",x,y);c.fillText(q.up?"↑":"↓",x,y);
     continue;
   }
   if(q.kind==="exit"){
     drawDiamond(c,x,y,q.selected?10:8,q.exitOpen?"#85f0b3":"#fc9a61");
     c.fillStyle="#071a14";c.font="bold 9px sans-serif";c.textAlign="center";c.textBaseline="middle";
     c.fillText(q.exitOpen?"✓":"↗",x,y);
     // Open or partially operated exit remains distinct even without
     // relying on color; the icon and % reflect public host state.
     if(!q.exitOpen&&q.exitPercent>0){
       c.fillStyle="#fff2d2";c.strokeStyle="#071a14";c.lineWidth=2;c.font="bold 9px sans-serif";
       c.strokeText(q.exitPercent+"%",x,y+13);c.fillText(q.exitPercent+"%",x,y+13);
     }
   }else if(q.kind==="inactivity"){
     drawDiamond(c,x,y,10,"#b8a1ec");c.fillStyle="#18132c";c.font="bold 11px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText("!",x,y);
   }else if(q.kind==="failure"){
     drawDiamond(c,x,y,9,"#ec2956");
     c.fillStyle="#fff";c.font="bold 12px sans-serif";c.textAlign="center";c.textBaseline="middle";
     c.fillText("!",x,y);
   }else drawDiamond(c,x,y,q.selected?9:6,q.kind==="completion"?"#ff8c60":"#ffce75");
   if(q.selected){
     c.beginPath();c.arc(x,y,13,0,Math.PI*2);c.strokeStyle="#ffdf92";c.lineWidth=2;c.stroke();
   }
 }
 for(const q of map.rescues||[]){
   const x=X(q.x),y=Y(q.z);c.beginPath();c.arc(x,y,9,0,Math.PI*2);c.fillStyle="#fb6855";c.fill();c.strokeStyle="#fff2d2";c.lineWidth=2;c.stroke();
   c.fillStyle="#fff";c.font="bold 14px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText("+",x,y);
 }
 for(const q of map.drops)drawDiamond(c,X(q.x),Y(q.z),q.selected?8:5,"#68d8f4");
 for(const q of map.echoes){
   c.save();c.globalAlpha=q.alpha;
   c.beginPath();c.arc(X(q.x),Y(q.z),q.kind==="ally"?5:10,0,Math.PI*2);
   c.fillStyle=q.kind==="ally"?"#b6ded2":q.kind==="listen"?"#a6e6f7":"#ff6556";c.fill();
   if(q.kind!=="ally"){c.strokeStyle="#112020";c.lineWidth=3;c.stroke();}
   if(q.kind==="rescueHunter"){c.fillStyle="#fff";c.font="bold 12px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText("!",X(q.x),Y(q.z));}
   c.restore();
 }
 if(map.ally){
   const x=X(map.ally.x),y=Y(map.ally.z);
   c.beginPath();c.arc(x,y,11,0,Math.PI*2);c.fillStyle="#61efdb";c.fill();
   c.strokeStyle="#062625";c.lineWidth=3;c.stroke();
   c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fillStyle="#062625";c.fill();
 }
 c.save();c.translate(X(map.own.x),Y(map.own.z));c.rotate(-yaw);
 c.beginPath();c.moveTo(0,-12);c.lineTo(8,8);c.lineTo(0,4);c.lineTo(-8,8);c.closePath();
 c.fillStyle="#eafff7";c.fill();c.strokeStyle="#081515";c.lineWidth=2;c.stroke();c.restore();
}
function crossFloorLabel(entries){
 const floors=new Map();
 for(const q of entries){
   const key=q.kind+":"+q.floor,entry=floors.get(key)||{...q,places:new Set(),count:0};
   entry.places.add(q.place);entry.count++;floors.set(key,entry);
 }
 return [...floors.values()].map(q=>(q.kind==="cane"||q.kind==="rescueHunter"?"พบผี ":q.kind==="rescue"?"ช่วยเพื่อน ":"เสียง ")+floorTitle(q.floor)+" · "+
   [...q.places].join(", ")+(q.count>q.places.size?" ×"+q.count:"")).join(" / ");
}
export function createLiveMinimap(panel,canvas,heading,cross){
 const bases=new Map(),c=canvas.getContext("2d");
 let last=0,prior="",shown=false;
 function hide(){panel.hidden=true;shown=false;prior="";}
 function update(game,viewer,task,yaw,allowed=true,now=performance.now(),viewerSlot=null){
   if(!allowed||!game||!finiteAt(viewer)||viewer.eliminated||viewer.hearts===0||game.result){hide();return;}
   const key=[game.hospital?.profileId,game.dorm?.profileId,!!game.hospital,!!game.dorm,viewer.floor,viewer.type&&!!hunterAllyPoint(game,viewer),task?.id??task?.target,game.stage,viewer.hidden].join(":");
   if(shown&&key===prior&&now-last<50)return;
   const map=liveMapData(game,viewer,task,viewerSlot);if(!map){hide();return;}
   prior=key;last=now;shown=true;panel.hidden=false;
   const baseKey=(game.hospital?"hospital:"+(game.hospital.profileId??"full")+":":game.dorm?"v2:"+(game.dorm.profileId??"full")+":":"short:")+map.floor;
   if(!bases.has(baseKey)){
     const base=document.createElement("canvas");base.width=W;base.height=H;basePlan(base.getContext("2d"),game,map.floor);bases.set(baseKey,base);
   }
   c.clearRect(0,0,W,H);c.drawImage(bases.get(baseKey),0,0);drawDynamic(c,game,map,yaw);
   const count=map.quest.filter(q=>q.kind!=="stairs").length;
   const title=floorTitle(map.floor)+(count&&!map.ghost?" · จุด "+count:"");
   if(heading.textContent!==title)heading.textContent=title;
   const legend=heading.parentElement.querySelector("span");
   if(legend){const text=map.ally?"◉ เพื่อน":map.ghost?"◆ สำเร็จ":map.quest.some(q=>q.kind==="exit")?"◆ งาน · ✓ หนี":"◆ งาน";const display=text+(map.rescues?.length?" · ✚ ช่วย":"");if(legend.textContent!==display)legend.textContent=display;legend.style.color=map.ally?"#61efdb":"";}
   canvas.setAttribute("aria-label","แผนที่ "+title+" · ลูกศรคือตัวคุณ"+(map.ally?" · วงสีฟ้าคือเพื่อนผู้ล่า":""));
   const extra=crossFloorLabel(map.crossFloor);cross.hidden=!extra;
   if(cross.textContent!==extra)cross.textContent=extra;cross.title=extra;
 }
 return {hide,update};
}
