// Pursuit observations are local to each hunter. No input packets, map-wide
// player lookup or projected destinations are copied into round state.
import {hunterLevel,recordBotSwingOutcome} from "./bot-level.js";
import {distance,sight} from "./floor.js";
import {ghostCanSee} from "./hearing.js";
import {attackRules,attackYaw,meleeBarrierBlocked,canTrackSwing,ATTACK_WALK_FACTOR} from "./ghost-combat.js";
import {shadowStep} from "./shadow-zone.js";
import {dimensionPoint,samePhotoDimension} from "./world-dimension.js";

const minds=new WeakMap();
function mind(g){
 if(!minds.has(g))minds.set(g,{});
 return minds.get(g);
}
const clock=game=>game.team?.time??0;
const point=p=>dimensionPoint(p,{x:p.x,z:p.z,floor:p.floor,v2:p.v2});
const live=p=>!!(p.job||p.echo===true);
function velocity(p){
 // Measured displacement includes strafing and backpedalling. Don't lead
 // using a teleport, a facing direction or an old velocity at a clue.
 if(p.echo===true)return {x:0,z:0,speed:0}; // Osman echo stores shutter pose, not live movement
 const x=p.motionX,z=p.motionZ,speed=Math.hypot(x,z);
 return live(p)&&Number.isFinite(speed)&&speed<=10?{x,z,speed}:{x:0,z:0,speed:0};
}
const activeAnimation=new Set(["clue","panel","bell","case","radio","water","key","escape","toggle"]);
// Attack and steering share a visible-only rank. A fixed bonus for the
// observed target and audible last impact keeps a group from distracting the
// ghost by crossing its path every frame, but close vulnerable foes matter.
export function selectPursuitTarget(game,team,{min=0,max=Infinity,filter=()=>true}={}){
  const g=game.ghost;
  return team.filter(pair=>{
    const p=pair[1];
    const d=distance(g,p);
    return !p.eliminated&&!p.escaped&&!p.downed&&!p.echoDowned&&!p.shield&&ghostCanSee(g,p,game)&&d>=min&&d<=max&&filter(pair);
  }).map(pair=>{
    const [slot,p]=pair,d=distance(g,p);
    const recentlyHeard=g.noises?.some(e=>!e.botAnonymous&&String(e.slot)===String(slot)&&e.ttl>0&&e.level>.45);
    const working=activeAnimation.has(p.animation?.kind);
    const {lead}=hunterLevel(game,g);
    const priority=lead*((p.lives===1||p.echo===true&&p.echoHearts===1?2:0)+(p.rescuing!=null||p.exitPose?2:0));
    const cover=meleeBarrierBlocked(game,g,p)?3*lead:0;
    const score=10-d-cover+priority+(working?1.7:0)+(recentlyHeard ? .8 : 0)+(g.trail&&String(g.trail.slot)===String(slot)?1.1:0)
      +(p.lives===1 ? .55 : 0);
    return {pair,score};
  }).sort((a,b)=>b.score-a.score||String(a.pair[0]).localeCompare(String(b.pair[0])))[0]?.pair;
}

// Golden is an ordinary perk press. A real hunter sees the lit lamp and
// attack animation, not the other player's battery, stun quota or inventory.
// Keep the established reactive strategy (no speculative approach activation).
export function botWantsVisibleGolden(game,g,team){
 const rank=hunterLevel(game,g).rank;
 return team.some(([,p])=>ghostCanSee(g,p,game)&&(
  p.light||
  rank>=2&&(p.guardDash||p.animation?.kind==="pallet"&&distance(g,p)<3.5)
 ));
}

function observe(game,g,[slot,p]){
 const m=mind(g),now=clock(game),last=m.seen;
 const v=velocity(p),age=last?now-last.at:Infinity;
 let change=0;
 if(last?.slot===slot&&age>=0&&age<.35){
  // A recent reversal or abrupt stop reduces how far ahead we commit.
  // Stable movement gradually restores confidence, independently per bot.
  const difference=Math.hypot(v.x-last.v.x,v.z-last.v.z);
  change=Math.max(last.change*Math.exp(-age/.4),Math.min(1,difference/4));
 }
 m.seen={slot,pos:point(p),v,change,at:now};
 return change;
}

export function shadowBotTarget(game,g,team){
 const target=selectPursuitTarget(game,team);
 if(target){
  observe(game,g,target);
  return target[1];
 }
 // A disappearing runner leaves a point, never a live reference to follow.
 const last=minds.get(g)?.seen;
 if(!g.shadowActive||!last||clock(game)-last.at>.9||!samePhotoDimension(last.pos,g)||last.pos.floor!==g.floor)return null;
 return distance(g,last.pos)>.4?last.pos:null;
}

export function pursuitNote(game,g,text){
 const m=mind(g);
 m.note=text;m.until=clock(game)+.7;
}
export function pursuitTactic(game,g){
 const m=minds.get(g);
 return m?.until>clock(game)?m.note:null;
}

// Clip the forecast against the current map, including closed doors, stairs
// and dropped boards. A corner ends the prediction until the next sighting.
export function motionForecast(game,p,seconds){
 const v=velocity(p);
 if(v.speed<.05||seconds<=0)return point(p);
 const steps=Math.ceil(v.speed*seconds/.12);
 let q=point(p);
 for(let i=1;i<=steps;i++){
  const t=seconds*i/steps,next=shadowStep(game,q,p.x+v.x*t,p.z+v.z*t);
  if(!next||next.floor!==p.floor)break;
  q=dimensionPoint(p,next);
 }
 return q;
}
export function pursuitLead(game,g,target,seconds){
 const change=minds.get(g)?.seen?.change??0;
 return motionForecast(game,target,seconds*hunterLevel(game,g).lead*(1-.65*change));
}

// Running at the current position trails a crossing runner indefinitely.
// Aim for a reachable cut-off, backing off when a player changes direction.
// Only the real sighting is ever copied to g.trail by the navigator.
export function interceptPoint(game,g,target,pace){
 const p=target[1],d=distance(g,p);
 if(g.floor!==p.floor||!ghostCanSee(g,p,game))return null;
 const change=observe(game,g,target),v=velocity(p);
 if(v.speed<.5||d<=attackRules(g).reach||!(pace>0))return null;
 const horizon=Math.min(.65,(d-1)/pace);
 const at=pursuitLead(game,g,p,horizon);
 if(distance(at,p)<.12||!sight(g,at,game)||meleeBarrierBlocked(game,g,at))return null;
 if(change>.45)pursuitNote(game,g,"ลดระยะดักเมื่อเป้าหมายหักกลับ");
 else if(Math.cos(attackYaw(g,at)-attackYaw(g,p))<.99)pursuitNote(game,g,"วิ่งตัดแนวหนีที่มองเห็น");
 return at;
}

// Lead only before the host locks the swing. Keep the current target
// inside the arc too, in case the survivor feints or stops.
export function swingBearing(game,g,target){
 const p=target[1],r=attackRules(g),direct=attackYaw(g,p);
 observe(game,g,target);
 const at=pursuitLead(game,g,p,r.windup);
 if(!sight(g,at,game)||meleeBarrierBlocked(game,g,at)||distance(g,at)<.2)return direct;
 const delta=attackYaw(g,at)-direct,angle=Math.atan2(Math.sin(delta),Math.cos(delta));
 const limit=r.angle*Math.PI/360*.8;
 return direct+Math.min(limit,Math.max(-limit,angle));
}

// Evaluate the future strike, not just current reach. During reform the
// hunter stands still. Only the ordinary walk during windup can close a gap.
export function shadowStrike(game,g,p,reform,pace){
 if(!live(p)||!ghostCanSee(g,p,game)||meleeBarrierBlocked(game,g,p))return null;
 const r=attackRules(g);
 if(distance(g,p)>r.reach)return null;
 const lead=hunterLevel(game,g).lead;
 // Shorten a forecast for a visibly reversing ordinary-speed target.
 // A fast target still needs the conservative full escape horizon.
 const adaptive=hunterLevel(game,g).rank===3&&velocity(p).speed<=4.05;
 const start=adaptive?pursuitLead(game,g,p,reform):motionForecast(game,p,reform*lead);
 const contact=adaptive?pursuitLead(game,g,p,reform+r.windup):motionForecast(game,p,(reform+r.windup)*lead);
 if(!sight(g,contact,game)||meleeBarrierBlocked(game,g,contact))return null;
 const yaw=attackYaw(g,contact);
 const canFollow=canTrackSwing(g,start,yaw,r)&&sight(g,start,game);
 const follow=canFollow?pace*ATTACK_WALK_FACTOR*r.windup:0;
 const change=minds.get(g)?.seen?.change??0;
 const margin=Math.min(.16,velocity(p).speed*.04)+change*.28;
 if(distance(g,contact)+margin>r.reach+follow)return null;
 return {attack:true,yaw};
}

// A survivor can run through the inside of a long windup. Watch actual
// approach over several frames before giving ground. After a miss, recognise
// the same move sooner for a short time, only against that visible runner.
export function counterStep(game,g,team){
 const a=g.attack;
 if(a?.phase!=="windup"||a.fromDash)return null;
 const m=mind(g),r=attackRules(g),now=clock(game);
 const s=Math.sin(a.yaw),c=Math.cos(a.yaw);
 for(const [slot,p] of team){
  if(distance(g,p)>r.reach||!ghostCanSee(g,p,game)||meleeBarrierBlocked(game,g,p))continue;
  const front=(p.x-g.x)*s+(p.z-g.z)*c,side=(p.x-g.x)*c-(p.z-g.z)*s;
  const v=velocity(p),closing=-(v.x*s+v.z*c);
  if(front<0||Math.abs(side)>front*Math.tan(r.angle*Math.PI/360)||closing<1.5||front-closing*a.remaining>.75)continue;
  if(m.cut?.attack!==a||m.cut.slot!==slot||now-m.cut.at>.08)m.cut={attack:a,slot,start:now};
  m.cut.at=now;
  const repeat=m.learned?.slot===slot&&now<m.learned.until;
  const delay=hunterLevel(game,g).reaction;
  if(now-m.cut.start<delay+(repeat ? .05 : .15)||!repeat&&front<.56)return null;
  // A backwards step uses the ordinary movement integrator and the same
  // committed yaw. No rotation, speed bonus or cancellation is requested.
  const right=Math.max(-.7,Math.min(.7,-side));
  pursuitNote(game,g,repeat?"จำจังหวะวิ่งสวน ถอยคุมระยะฟาด":"ถอยรับคนวิ่งสวนตอนง้างฟาด");
  return {yaw:a.yaw-Math.PI,forward:-1,right,crouch:false};
 }
 return null;
}
export function rememberSwing(game,g,attack){
 recordBotSwingOutcome(game,g);
 const m=minds.get(g);
 if(m?.cut?.attack!==attack)return;
 if(g.attack?.outcome==="miss"&&clock(game)-m.cut.at<.45)
   m.learned={slot:m.cut.slot,until:clock(game)+hunterLevel(game,g).memory};
 m.cut=null;
}
