import { distance, sight } from "./floor.js";
import { nextTurn } from "./dorm-path.js";
import { plans, sites } from "./dorm-plan.js";
import { available, neededZone, objectives, pinCode, target } from "./dorm-quests.js";
import { atWork, workOwner } from "./dorm-play.js";
import { blockingDoor, doorApproach } from "./room-door.js";
import { ghostCanSee } from "./hearing.js";
import { ghostProfile } from "./hunt-tuning.js";
import { rescueAction } from "./rescue.js";
import { isCloaked } from "./ghost-powers.js";
import { usableLight, wardCount } from "./inventory.js";

// The bot remembers only symbols it actually saw. It submits the same
// per-revision button packet as a touch player and never calls complete().
const memory=new WeakMap();
function solve(game,p,dt){
  const v=p.work;
  let m=memory.get(p);
  if(m?.session!==v.session){
    m={session:v.session,wait:.48,seen:{},echo:[]};
    memory.set(p,m);
  }
  if(v.type==="pairs")v.buttons.forEach((s,i)=>{if(s!=="?")m.seen[i]=s;});
  if(v.pulse>=0&&v.pulse!==m.last)m.echo.push(v.pulse);
  m.last=v.pulse;
  if(v.busy||(m.wait-=dt)>0)return;
  if(v.type==="timing"&&Math.abs(v.needle-v.goal)>6)return;
  m.wait=.52;
  const free=i=>!v.marks.includes(i);
  const button=(()=>{
    switch(v.type){
      case "match":return v.buttons.findIndex(s=>v.readout.endsWith(s));
      case "register":return v.buttons.findIndex((s,i)=>free(i)&&s.startsWith("312"));
      case "frames":return v.buttons.findIndex(s=>s.startsWith(["03:29","03:30","03:31","03:33"][v.count]));
      case "splice":return v.buttons.findIndex(s=>s.includes(["ล่ามโซ่","ปลุกเด็ก","รอที่ดาว","กลับมาแล้ว"][v.count]));
      case "keypad":return v.count===3?11:v.buttons.indexOf(pinCode(game)[v.count]);
      case "echo":return m.echo[v.count]??3;
      case "pins":return v.pins.findIndex((n,i)=>n!==v.goal[i]);
      case "circuit":{
        if(!v.turns)return neededZone(game);
        const next=v.turns.findIndex((t,i)=>t!==v.goal[i]);
        return next===-1?3:next;
      }
      case "pairs":{
        const revealed=v.buttons.findIndex((s,i)=>free(i)&&s!=="?");
        const pair=v.buttons.findIndex((s,i)=>free(i)&&i!==revealed&&m.seen[i]&&
          (revealed<0?v.buttons.some((_,j)=>free(j)&&i!==j&&m.seen[j]===m.seen[i]):m.seen[i]===m.seen[revealed]));
        return pair>=0?pair:v.buttons.findIndex((s,i)=>free(i)&&!m.seen[i]);
      }
      case "balance":return v.pressure===v.goal?2:v.pressure>v.goal?0:1;
      case "timing":return 0;
      case "tune":return v.strength===100?4:v.strength<80?3:2;
    }
  })();
  return {session:v.session,step:v.step,button};
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function direction(game,p,goal,dt,speed){
  const input={yaw:p.yaw-(p.type?Math.PI:0),pitch:0,right:0,forward:0};
  if(!goal)return input;
  let at=nextTurn(game,p,goal);
  if(!at)return input;
  const d=blockingDoor(game,p,{...at,floor:p.floor},.23);
  if(d&&!p.type){
    at=doorApproach(p,d);
    if(gap(p,at)<.18)return {...input,use:true,yaw:Math.atan2(p.x-d.x,p.z-d.z)};
  }
  return {...input,yaw:Math.atan2(p.x-at.x,p.z-at.z),forward:Math.min(1,gap(p,at)/Math.max(.001,dt*speed))};
}
const assignments=new WeakMap();
export function dormSurvivor(game,p,dt){
  const g=game.ghost;
  const idle={yaw:p.yaw,pitch:0,forward:0,right:0};
  const danger=g.active&&!g.stun&&!g.delay&&!isCloaked(g)&&distance(g,p)<5.2&&sight(p,g,game);
  if(danger&&!p.shield&&!g.frozen){
    const yaw=Math.atan2(p.x-g.x,p.z-g.z);
    if(wardCount(p))return {...idle,ward:true,yaw};
    if(usableLight(p)&&!g.beamRest)return {...idle,light:true,yaw};
    if(!p.recharge&&p.job!=="blind")return {...idle,skill:true,yaw};
  }
  if(p.work)return {...idle,work:solve(game,p,dt)};
  if(rescueAction(game,p))return {...idle,use:true};
  const casualty=Object.values(game.players).find(q=>q.downed&&!q.downed.helper&&distance(p,q)<12);
  if(casualty)return {...direction(game,p,casualty,dt,4.7),run:true};
  const options=objectives(game).filter(k=>available(game,k)&&!workOwner(game,k));
  let id=assignments.get(p);
  if(!options.includes(id)){
    const other=Object.values(game.players).filter(q=>q!==p&&!q.eliminated&&!q.downed);
    id=options.find(k=>!other.some(q=>assignments.get(q)===k))||options[0];
    assignments.set(p,id);
  }
  if(!id)return idle;
  const at=target(game,id);
  if(atWork(game,p,id))return {...idle,yaw:Math.atan2(p.x-at.x,p.z-at.z),use:true};
  return {...direction(game,p,at.stand,dt,4.7),run:true};
}
const patrol=[{x:-8,z:-9.8},{x:8,z:-9.8},{x:-8,z:9.8},{x:8,z:9.8}];
export function dormHunt(game,team,dt,speed){
  const g=game.ghost,sensed=team.find(([,p])=>ghostCanSee(g,p,game));
  if(sensed){
    const [slot,p]=sensed;
    g.trail={x:p.x,z:p.z,floor:p.floor,v2:true,slot,score:1,ttl:ghostProfile(g).memory};
    g.roam=null;
  }else if(g.trail&&((g.trail.ttl-=dt)<=0||distance(g,g.trail)<.24))g.trail=null;
  if(!g.trail){
    g.roamClock+=dt;
    if(!g.roam||distance(g,g.roam)<.24||g.roamClock>25){
      g.roamSeed=(Math.imul(g.roamSeed,1664525)+1013904223)>>>0;
      const floor=g.roamClock>25?g.floor%4+1:g.floor;
      if(floor!==g.floor)g.roamClock=0;
      const options=[...patrol,...plans[floor].rooms.filter(r=>r.id!==312||game.dorm.done.includes("unlock"))];
      const destination=options[g.roamSeed%options.length];
      const {x,z}=sites[destination.id]?.stand??destination;
      g.roam={x,z,floor,v2:true};
    }
  }
  const aim=g.trail||g.roam;
  return direction(game,g,aim,dt,speed);
}
