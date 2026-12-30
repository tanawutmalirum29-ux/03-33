// Fair Velcross controller: decisions are host-private and derived solely
// from current physical sight, authored geometry and measured visible motion.
// No client destination injection, hidden target chase, extra movement, aim
// correction after committing a swing, or altered damage/collision rules.
import {hunterLevel} from "./bot-level.js";
import {ghostCanSee} from "./hearing.js";
import {attackRules,attackYaw,meleeBarrierBlocked} from "./ghost-combat.js";
import {motionForecast} from "./bot-pursuit.js";
import {sight} from "./floor.js";
import {dimensionPoint,samePhotoDimension} from "./world-dimension.js";
import {VELCROSS,riftCanPress,riftPreview,riftSegmentLegal,pressVelcross,velcrossDashing} from "./velcross-rift.js";
const minds=new WeakMap();
const EPS=1e-8;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clock=game=>game.team?.time??0;
const visible=(game,g,p)=>p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.echoDowned&&!p.shield&&!p.hidden&&!p.transit&&p.floor===g.floor&&samePhotoDimension(g,p)&&ghostCanSee(g,p,game);
const point=(g,x=g.x,z=g.z)=>dimensionPoint(g,{x,z,floor:g.floor,v2:g.v2});
const get=g=>{if(!minds.has(g))minds.set(g,{});return minds.get(g);};
const timing=rank=>({tap:[.20,.125,.075,.025][rank],swing:[.025,.025,.025,0][rank]});
const aimPitch=d=>-Math.atan(1.57/d);
function pathAt(g,a,b,distance){
 let p=point(g);
 for(const q of [a,b].filter(Boolean)){
   const length=gap(p,q);
   if(length>EPS&&distance<length)return {...p,x:p.x+(q.x-p.x)*distance/length,z:p.z+(q.z-p.z)*distance/length};
   distance-=length;p={...q};
 }
 return distance<=EPS?p:null;
}
function possible(game,g,target,a,b,speed,lead,delay=0,startDelay=0){
 const rules=attackRules(g),at=pathAt(g,a,b,speed*(rules.windup+startDelay));
 if(!at||!riftSegmentLegal(game,at,b))return null;
 const forecast=motionForecast(game,target,(rules.windup+delay+startDelay)*lead);
 const dist=gap(at,forecast);
 if(dist>rules.reach-.12||!sight(at,forecast,game)||meleeBarrierBlocked(game,at,forecast))return null;
 // One aim at the real predicted contact, locked by beginAttack afterward.
 const yaw=dist<.05?attackYaw(g,target):attackYaw(at,forecast);
 return {yaw,dist};
}
function targetChoice(game,g,team){
 const rules=attackRules(g);
 return team.filter(([,p])=>visible(game,g,p)&&gap(g,p)>rules.reach+.5)
  .sort((a,b)=>gap(g,a[1])-gap(g,b[1]))[0]??null;
}
function choosePair(game,g,p,level,speed,existingA=null){
 if(!(speed>0))return null;
 const wait=timing(level.rank).tap*(existingA?1:2);
 const guess=motionForecast(game,p,(attackRules(g).windup+wait)*level.lead);
 const direct=attackYaw(g,p),forecast=attackYaw(g,guess);
 const options=level.rank>=2?[forecast,direct,forecast-.16,forecast+.16]:[direct,forecast];
 const bearings=options.filter((v,i)=>options.findIndex(q=>Math.abs(q-v)<.025)===i);
 const reachList=level.rank>=2?[8,7.6,7.2,6.8]:[8,7.5];
 for(const yaw of bearings){
   const a=existingA??riftPreview(game,g,yaw,aimPitch(.8));
   if(!a||gap(g,a)>VELCROSS.near+EPS)continue;
   for(const length of reachList){
     const pitch=length===8?0:aimPitch(length),b=riftPreview(game,g,yaw,pitch);
     if(!b||gap(a,b)<1||!riftSegmentLegal(game,a,b))continue;
     if(gap(g,a)+gap(a,b)<speed*(attackRules(g).windup+timing(level.rank).swing+.025))continue;
     const shot=possible(game,g,p,a,b,speed,level.lead,wait,timing(level.rank).swing);
     if(!shot)continue;
     return {a,b,yaw,pitch};
   }
 }
 return null;
}
// Returns true only to consume a legitimate bot placement/launch or short
// reaction interval. An unavailable route falls back to ordinary chase AI.
export function botVelcrossPrep(game,g,team,speed=VELCROSS.speed){
 if(g.slot!==null||!riftCanPress(game,g))return false;
 const m=get(g),now=clock(game),level=hunterLevel(game,g),timers=timing(level.rank);
 const observed=targetChoice(game,g,team);
 if(!observed){delete m.plan;delete m.sighting;return false;}
 const [id,p]=observed;
 if(m.plan?.id!==id)delete m.plan;
 if(m.sighting?.id!==id||now-m.sighting.last>.11)m.sighting={id,since:now,last:now};
 m.sighting.last=now;
 if(now-m.sighting.since+EPS<level.reaction)return false;
 const r=g.velcrossRift;
 if(r&&(gap(g,r.a)>VELCROSS.near+EPS||r.a.floor!==g.floor)){delete m.plan;return false;}
 if(m.plan&&now+EPS<m.next)return true;
 if(!m.plan&&now+EPS<(m.probeAt??0))return false;
 m.probeAt=now+.15;
 if(r?.b){
   if(!riftSegmentLegal(game,r.a,r.b)||!possible(game,g,p,r.a,r.b,speed,level.lead,0,timers.swing))return false;
   if(pressVelcross(game,g)){m.dashSeq=g.velcrossSeq;m.dashAt=now;g.pitch=0;delete m.plan;return true;}
   return false;
 }
 const plan=choosePair(game,g,p,level,speed,r?.a);
 if(!plan){delete m.plan;return false;}
 g.yaw=plan.yaw;g.pitch=r?plan.pitch:aimPitch(.8);
 if(!pressVelcross(game,g))return false;
 m.plan={id};m.next=now+timers.tap;return true;
}
export function botVelcrossDashIntent(game,g,team,speed=VELCROSS.speed){
 if(g.slot!==null||!velcrossDashing(g)||g.velcrossDash.attackUsed||g.attack)return null;
 const m=get(g),now=clock(game),level=hunterLevel(game,g);
 if(m.dashSeq!==g.velcrossSeq){m.dashSeq=g.velcrossSeq;m.dashAt=now;}
 if(now-m.dashAt+EPS<timing(level.rank).swing)return null;
 const d=g.velcrossDash,a=d.leg===0?d.a:null;
 const at=pathAt(g,a,d.b,speed*attackRules(g).windup);
 if(!at)return null;
 const shots=team.filter(([,p])=>visible(game,g,p)).map(([,p])=>possible(game,g,p,a,d.b,speed,level.lead)).filter(Boolean).sort((a,b)=>a.dist-b.dist);
 return shots[0]?{attack:true,yaw:shots[0].yaw}:null;
}
