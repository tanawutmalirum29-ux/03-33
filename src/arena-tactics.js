import {botDefensiveBeam} from "./bot-defense-budget.js";
import {cursedDollsFor} from "./cursed-doll.js";
// Shared survivor policy. The caller supplies only the current visible
// opponent. Movement, charges, collision and damage still run in game.step.
import {boost,guardCanStun,GUARD_DASH} from "./abilities.js";
import {magicianReady,magicianInvisible} from "./magician.js";
import {noviceBotReady,noviceSlow} from "./novice-field.js";
import {clear,distance,sight} from "./floor.js";
import {goldProtected} from "./ghost-perks.js";
import {hunters} from "./hunters.js";
import {samePhotoDimension} from "./world-dimension.js";
import {wardCount,usableLight,remainingLightStuns} from "./inventory.js";
import {attackRules,ATTACK_WALK_FACTOR} from "./ghost-combat.js";
import {HUMAN_WALK,HUMAN_SNEAK,BASE_SPEED} from "./movement-speeds.js";
import {survivorLevel} from "./bot-level.js";
import {isCloaked,dashProtected,DASH} from "./ghost-powers.js";

function lane(game,p,yaw,length){
  for(let d=.12;d<length+.12;d+=.12){
    if(!clear(p.x-Math.sin(yaw)*d,p.z-Math.cos(yaw)*d,p.floor,true,true,game))return d-.12;
  }
  return length;
}

// Rely on an observable commitment. Reuse the chosen turn for that swing
// while the lane stays open, instead of swapping left and right every frame.
const decisions=new WeakMap(),magicianDepartures=new WeakMap();
export function evadeTactic(game,p){
  const plan=decisions.get(p);
  return plan?.until>game.team.time?plan.text:null;
}
function commit(game,p,action,input,text,close=false){
  decisions.set(p,{action,input,text,close,at:game.team.time,until:game.team.time+.45});
  return input;
}
// The caller already filtered for visibility. A committed attack on our
// lane can be more urgent than a closer hunter who is just walking.
function threatens(p,h){
  const dash=h.dash?.phase!=="impact"&&h.dash||h.shadowRush;
  const swing=h.attack?.phase==="windup"&&h.attack;
  const action=dash||swing;
  if(!action)return false;
  const dx=p.x-h.x,dz=p.z-h.z,s=Math.sin(action.yaw),c=Math.cos(action.yaw);
  const front=dx*s+dz*c,side=Math.abs(dx*c-dz*s);
  if(front<=0)return false;
  if(dash)return side<1.65;
  const r=attackRules(h);
  return distance(p,h)<r.reach+.8&&side<=front*Math.tan(r.angle*Math.PI/360);
}
export function compareThreats(game,p,a,b){
  const stunned=Number(!!(a.stun||a.frozen))-Number(!!(b.stun||b.frozen));
  if(stunned)return stunned;
  if(survivorLevel(game).rank>=2){
    const attack=Number(threatens(p,b))-Number(threatens(p,a));
    if(attack)return attack;
  }
  return distance(a,p)-distance(b,p);
}
function otherThreat(game,p,g){
  if(survivorLevel(game).rank<2)return null;
  return hunters(game).find(h=>h!==g&&h.active&&h.hearts!==0&&!h.stun&&!h.frozen&&!h.delay&&!isCloaked(h)
    &&samePhotoDimension(h,p)&&distance(h,p)<7&&sight(p,h,game));
}
function strafe(game,p,g,rush){
  if(rush.phase==="windup"&&DASH.windup-rush.remaining+1e-8<survivorLevel(game).reaction)return null;
  const a=rush.yaw,dx=p.x-g.x,dz=p.z-g.z;
  if(dx*Math.sin(a)+dz*Math.cos(a)<=0||Math.abs(dx*Math.cos(a)-dz*Math.sin(a))>=1.65)return null;
  const other=otherThreat(game,p,g);
  const score=sign=>{
    const yaw=a-sign*Math.PI/2,d=lane(game,p,yaw,2);
    if(d<.65)return -Infinity;
    const space=other?Math.hypot(p.x-Math.sin(yaw)*d-other.x,p.z-Math.cos(yaw)*d-other.z):0;
    return d+Math.min(3,space)*.5;
  };
  const left=score(-1),right=score(1);
  if(!Number.isFinite(Math.max(left,right)))return null;
  const input={yaw:a,pitch:0,forward:0,right:right>left?1:-1,skill:p.job==="runner"&&!p.recharge};
  return commit(game,p,rush,input,g.dash?"หลบออกข้างแนวพุ่ง":"เปลี่ยนเลนหนีแนวพุ่งเงา");
}

// Estimate the margin outside the locked arc at first contact and through
// follow-through. A hunter can still walk towards a visible target. At arm's
// length, crossing behind can beat backing straight away from a faster foe.
function evadeSwing(game,p,g){
  const a=g.attack;
  if(!a||a.fromDash||a.phase!=="windup"||distance(g,p)>attackRules(g).reach+.8)return null;
  const old=decisions.get(p);
  // Only a true arm's-length duel benefits from repeated near-contact
  // prediction. A running survivor on a longer escape route retains the
  // original committed turn unless its lane becomes blocked.
  const close=old?.action===a?old.close:distance(g,p)<=1.5&&p.job==="magician";
  if(old?.action===a&&lane(game,p,old.input.yaw,.24)>=.24&&(!close||survivorLevel(game).rank<3||game.team.time-old.at<.1))return old.input;
  const r=attackRules(g),s=Math.sin(a.yaw),c=Math.cos(a.yaw),half=r.angle*Math.PI/360;
  const level=survivorLevel(game);
  if(r.windup-a.remaining+1e-8<level.reaction)return null;
  const other=otherThreat(game,p,g);
  const sprint=p.job==="runner"&&!p.recharge;
  const speed=HUMAN_WALK*boost(sprint?{...p,power:1}:p),pace=BASE_SPEED*boost(g)*noviceSlow(game,g)*ATTACK_WALK_FACTOR;
  const span=a.remaining+r.strike;
  let best=null;
  const offsets=[Math.PI,1.57,-1.57,1,-1,0,.55,-.55,2.25,-2.25];
  const count=[3,6,8,10][level.rank];
  for(let i=0;i<count;i++){
    const offset=offsets[i];
    const yaw=a.yaw+offset,ux=-Math.sin(yaw),uz=-Math.cos(yaw);
    const room=lane(game,p,yaw,speed*span+.35);
    if(room<.23)continue;
    let x=g.x,z=g.z,margin=Infinity;
    for(let t=0;t<span-1e-8;){
      const dt=Math.min(.05,span-t,t<a.remaining?a.remaining-t:Infinity);
      t+=dt;
      const advance=Math.min(room,t*speed);
      let dx=p.x+ux*advance-x,dz=p.z+uz*advance-z;
      const d=Math.hypot(dx,dz),along=dx*s+dz*c;
      if(!magicianInvisible(p)&&d>.95&&d<=r.reach+.8&&along>=d*Math.cos(half)){
        const step=Math.min(pace*dt,d);
        x+=step*dx/d;z+=step*dz/d;
        dx*=1-step/d;dz*=1-step/d;
      }
      if(t>=a.remaining-1e-8){
        const edge=Math.abs(dx*c-dz*s)*Math.cos(half)-(dx*s+dz*c)*Math.sin(half);
        margin=Math.min(margin,Math.max(edge,Math.hypot(dx,dz)-r.reach));
      }
    }
    const end=Math.min(room,speed*span);
    const extra=other?Math.min(0,Math.hypot(p.x+ux*end-other.x,p.z+uz*end-other.z)-attackRules(other).reach-.5):0;
    const continuity=close&&old?.action===a&&Math.cos(yaw-old.input.yaw)>.95?.12:0;
    const score=margin+extra+room*.07+continuity;
    if(!best||score>best.score)best={yaw,score};
  }
  if(!best)return null;
  return commit(game,p,a,{yaw:best.yaw,pitch:0,forward:1,right:0,skill:sprint},
    Math.cos(best.yaw-a.yaw)>.3?"วิ่งสวนออกหลังวงฟาด":"หักหลบออกจากวงฟาด",close);
}

// A close hunter without a committed swing still presents a visible threat.
// Choose an open short escape lane rather than waiting for the long-path
// navigator to pick a remote room. Never predict a hidden hunter or invent
// an attack state. A real windup immediately takes precedence.
function closeSpacing(game,p,g,yaw){
  if(g.attack||g.dash||g.shadowRush||g.shadowActive||(game.hospital?survivorLevel(game).rank<2:survivorLevel(game).rank<3||p.job!=="magician"))return null;
  const d=distance(g,p);
  if(d>(game.hospital?2.1:1.5))return null;
  const speed=HUMAN_WALK*boost(p),other=otherThreat(game,p,g);
  let best=null;
  for(const offset of [Math.PI,Math.PI-.6,Math.PI+.6,Math.PI/2,-Math.PI/2,0]){
    const a=yaw+offset,room=lane(game,p,a,Math.min(1.5,speed*.35));
    if(room<.25)continue;
    const q={...p,x:p.x-Math.sin(a)*room,z:p.z-Math.cos(a)*room};
    const separation=distance(g,q)-d;
    const clearSight=sight(g,q,game);
    const otherRisk=other?Math.min(0,distance(other,q)-attackRules(other).reach-.3):0;
    const value=separation+room*.15+(clearSight?0:.55)+otherRisk;
    if(!best||value>best.value)best={a,value};
  }
  if(!best||best.value<.12)return null;
  return commit(game,p,g,{yaw:best.a,pitch:0,forward:1,right:0,skill:p.job==="runner"&&!p.recharge},"เว้นระยะก่อนผีง้างฟาด");
}
// Take the immediate free lane away from the visible pursuer before
// asking a long-range objective router. Safe lateral/cover options are
// scored on actual local collision, not unknown future hunter inputs.
export function shortEscapeInput(game,p,g){
 const level=survivorLevel(game),d=distance(p,g);
 if(!game.dorm||level.rank<2||!Number.isFinite(d)||d<2.5||d>5.6||p.shield||g.attack?.phase==="windup"||g.dash||g.shadowRush||g.shadowActive||isCloaked(g)||!sight(p,g,game))return null;
 const yaw=Math.atan2(p.x-g.x,p.z-g.z),away=yaw+Math.PI;
 const other=otherThreat(game,p,g);
 const speed=HUMAN_WALK*boost(p),reach=Math.min(2.6,speed*.65);
 let best=null;
 for(const offset of [0,.42,-.42,.84,-.84,1.25,-1.25,1.57,-1.57]){
  const a=away+offset,room=lane(game,p,a,reach);
  if(room<.55)continue;
  const q={...p,x:p.x-Math.sin(a)*room,z:p.z-Math.cos(a)*room};
  const margin=distance(q,g)-d;
  if(margin<.12)continue;
  const cover=!sight(q,g,game);
  const risk=other?Math.min(0,distance(other,q)-4):0;
  const score=margin+room*.16+(cover?.8:0)+risk;
  if(!best||score>best.score)best={a,score,cover,margin};
 }
 if(!best)return null;
 const charge=g.secondary?p.partnerCharge:p.beamCharge;
 const light=!best.cover&&d>=3.2&&botDefensiveBeam(game,p,g);
 const keepLight=light&&(d>=3.8||(charge||0)>1.2);
 const offset=best.a-yaw;
 return {yaw:keepLight?yaw:best.a,pitch:0,forward:keepLight?Math.cos(offset):1,right:keepLight?-Math.sin(offset):0,light:keepLight,skill:p.job==="runner"&&!p.recharge};
}
// Read the same visible countdown shown on Lilith's prop. The location
// becomes a near-future threat only while the prop actually warns; never
// consult a hidden doll or its owner's private proximity signal.
export function avoidVisibleDollSwap(game,p,input){
 if(!input||survivorLevel(game).rank!==3||game.partner||Object.keys(game.players).length!==4||
    game.hospital?.profileId!=="standard"||game.ghost?.type!=="cursedDoll"||
    p.shield||p.hidden||p.downed||p.transit||p.vault||p.guardDash||p.firstAidPose||
    input.ward||typeof input.use==="string"&&input.use.startsWith("vault:")||input.photoProtect)return input;
 if(hunters(game).some(h=>h.active&&!h.stun&&!h.frozen&&!h.delay&&!isCloaked(h)&&samePhotoDimension(h,p)&&distance(p,h)<5.4&&sight(p,h,game)))return input;
 const d=cursedDollsFor(game,p).filter(d=>d.swapRemaining>0&&d.floor===p.floor&&distance(p,d)<=5).sort((a,b)=>distance(p,a)-distance(p,b))[0];
 if(!d)return input;
 const gap=distance(p,d),speed=HUMAN_WALK*boost(p),look=Math.min(.75,d.swapRemaining+.15),reach=speed*look;
 // Do not abandon an already safe trajectory or a remote work action.
 const f=input.forward||0,r=input.right||0,y=input.yaw??p.yaw,n=Math.max(1,Math.hypot(f,r));
 const dx=(-Math.sin(y)*f+Math.cos(y)*r)*reach/n,dz=(-Math.cos(y)*f-Math.sin(y)*r)*reach/n;
 const target={...p,x:p.x+dx,z:p.z+dz};
 if(gap>3&&distance(target,d)>=gap-.2)return input;
 if(gap>2.5&&Math.hypot(f,r)<.08)return input;
 if(distance(target,d)>gap+.6&&lane(game,p,Math.atan2(-dx,-dz),Math.hypot(dx,dz))>=Math.hypot(dx,dz)-.1)return input;
 const away=Math.atan2(d.x-p.x,d.z-p.z);
 let best;
 for(const offset of [0,.42,-.42,.84,-.84,1.25,-1.25]){
  const a=away+offset,room=lane(game,p,a,reach);
  if(room<.55)continue;
  const q={...p,x:p.x-Math.sin(a)*room,z:p.z-Math.cos(a)*room};
  const separation=distance(q,d)-gap;
  if(separation<.35)continue;
  const value=separation+(!sight(q,d,game)?.55:0)+.10*room;
  if(!best||value>best.value)best={a,value};
 }
 if(!best)return input;
 return {yaw:best.a,pitch:0,forward:1,right:0,light:false,skill:p.job==="runner"&&!p.recharge};
}

// A strike is still live after the windup. Reuse the previous dodge only
// if the actually selected ordinary movement would enter the visible live
// attack envelope and the earlier direction safely stays out. Otherwise
// allow the current route, rather than blindly maintaining a dodge.
// This is limited to the dorm: the paired hospital full match regressed
// under this policy, so its original navigation remains intact.
export function safeStrikeFollowthrough(game,p,input,dt){
 if(!game.dorm||survivorLevel(game).rank!==3||!input||p.shield||p.hidden||p.guardDash||p.exitPose||p.rescuing!=null||input.use||input.ward||input.drop||input.work||input.photoProtect)return input;
 const old=decisions.get(p);
 if(!old?.action||old.action.phase!=="strike"||old.action.fromDash)return input;
 const g=hunters(game).find(h=>h.attack===old.action&&samePhotoDimension(h,p)&&h.active&&!h.stun&&!h.frozen&&!isCloaked(h)&&distance(p,h)<attackRules(h).reach+.6&&sight(p,h,game));
 if(!g)return input;
 const a=g.attack,r=attackRules(g),s=Math.sin(a.yaw),c=Math.cos(a.yaw),half=r.angle*Math.PI/360;
 const advance=(cmd)=>{
   const f=cmd.forward||0,b=cmd.right||0,y=cmd.yaw??p.yaw,n=Math.max(1,Math.hypot(f,b)),speed=(cmd.crouch?HUMAN_SNEAK:HUMAN_WALK)*boost(p);
   const t=Math.min(dt,a.remaining),dx=(-Math.sin(y)*f+Math.cos(y)*b)*speed*t/n,dz=(-Math.cos(y)*f-Math.sin(y)*b)*speed*t/n;
   const x=p.x+dx,z=p.z+dz;
   const at=clear(x,z,p.floor,true,true,game)?{...p,x,z}:p;
   if(!sight(g,at,game))return Infinity;
   const px=at.x-g.x,pz=at.z-g.z;
   const edge=Math.abs(px*c-pz*s)*Math.cos(half)-(px*s+pz*c)*Math.sin(half);
   return Math.max(edge,Math.hypot(px,pz)-r.reach);
 };
 const wanted=advance(input),previous=advance(old.input);
 // No chance to improve an unsafe command by retaining another unsafe
 // command. Wait until an actual unsafe step threatens a completed dodge.
 if(wanted<=.025&&previous>wanted+.035&&previous>0)return {...old.input,skill:false};
 return input;
}
export function specialistDefense(game,p,g){
  const d=distance(p,g),yaw=Math.atan2(p.x-g.x,p.z-g.z);
  const input={yaw,pitch:0,forward:0,right:0};
  if(p.shield||p.downed||p.hidden||g.stun||g.frozen||isCloaked(g))return null;
  if(p.guardDash)return {...input,yaw:p.guardDash.yaw};
  // Spend a limited charge only when it will actually catch the hunter.
  if(noviceBotReady(game,p))return {...input,skill:true,forward:lane(game,p,yaw+Math.PI,.6)>=.6?-1:0};
  if(p.job==="guard"&&guardCanStun(game,{...p,yaw})&&lane(game,p,yaw,d)>=d-GUARD_DASH.contact)
    return {...input,skill:true};
  // Send the decoy down the escape lane and cut away from its heading.
  if(magicianReady(game,p)&&!p.work&&!p.exitPose){
    const away=yaw+Math.PI;
    if(survivorLevel(game).rank===3&&d>=1.5&&d<=2.4&&!g.dash&&!g.shadowRush){
      // Let the decoy lead sideways while the real magician leaves the
      // immediate melee envelope. Both use normal movement and collision.
      const paths=[away,away+.65,away-.65,away+1.15,away-1.15].map(a=>{
        const room=lane(game,p,a,1.65);
        const q={...p,x:p.x-Math.sin(a)*room,z:p.z-Math.cos(a)*room};
        return {a,room,value:distance(g,q)-d+.2*room};
      }).filter(q=>q.room>=.8).sort((a,b)=>b.value-a.value);
      const escape=paths[0];
      if(escape){
        const right=lane(game,p,escape.a-Math.PI/2,1.4)>lane(game,p,escape.a+Math.PI/2,1.4)?-1:1;
        const heading=escape.a+right*Math.PI/2;
        magicianDepartures.set(p,{yaw:escape.a,until:game.team.time+.5});
        return {...input,yaw:heading,skill:true,right};
      }
    }
    const heading=[away,away+1.2,away-1.2].map(a=>({a,clear:lane(game,p,a,2.4)}))
      .sort((a,b)=>b.clear-a.clear)[0].a;
    const right=lane(game,p,heading-Math.PI/2,1)>lane(game,p,heading+Math.PI/2,1)?1:-1;
    return {...input,yaw:heading,skill:true,right};
  }
  // Don't surrender an immediate, legal stop to a speculative dodge.
  const canStop=d<survivorLevel(game).ward&&wardCount(p)&&!g.stunRest&&!dashProtected(g)&&!goldProtected(g)&&!magicianInvisible(p);
  if((g.dash&&g.dash.phase!=="impact")||(g.shadowRush&&!canStop)){
    const dodge=strafe(game,p,g,g.dash||g.shadowRush);
    if(dodge)return dodge;
  }
  if(magicianInvisible(p)&&survivorLevel(game).rank===3){
    const plan=magicianDepartures.get(p);
    if(plan&&plan.until>game.team.time&&!threatens(p,g)&&lane(game,p,plan.yaw,.35)>=.35)
      return {...input,yaw:plan.yaw,forward:1};
  }
  if(!canStop){
    const evade=evadeSwing(game,p,g);
    if(evade)return evade;
    const spacing=closeSpacing(game,p,g,yaw);if(spacing)return spacing;
  }
  // Leave the decoy to draw pursuit. Sprint out of a protected hunter's
  // reach instead of revealing the real body with a flashlight.
  if(magicianInvisible(p)||dashProtected(g)||goldProtected(g))return {flee:true};
  return null;
}
