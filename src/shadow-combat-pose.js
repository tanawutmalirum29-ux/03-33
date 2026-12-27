import * as T from "three";
import {GHOST_ATTACKS,HIT_RECOVERY_SECONDS} from "./ghost-combat.js";

const {windup,strike,recovery}=GHOST_ATTACKS.shadow;
const {lerp,smoothstep,clamp}=T.MathUtils;
const down=new T.Vector3(0,-1,0);
const ease=x=>smoothstep(x,0,1);

// Chest pitch, yaw, roll. Striking shoulder pitch, yaw, spread, elbow,
// wrist and finger flexion. Finally the balancing arm's pitch and spread.
const load=[-.12,.72,.11, -1.72,.62,.67,-1.41,.52,-.52, -.92,-.38];
const impact=[.37,-.26,-.075, -1.78,-.06,.03,-.21,.09,-.18, .79,-.44];
const rake=[.46,-.74,-.16, -1.34,-.48,.04,-.23,.08,-.49, .65,-.79];
const overrun=[.64,-.98,-.21, -.76,-.88,.06,-.45,.35,-.7, .43,-1.05];
const rebound=[-.22,.24,.14, -.77,.5,.44,-1.38,.49,-.59, -.42,-.5];
const examine=[.12,.1,.05, -.51,.06,.23,-1.88,.38,-.14, -.43,-.25];
const release=[.05,.36,-.05, -.29,.29,.71,-.84,.48,-.4, -.29,-.18];

const windupTime=(a,state)=>a.remaining==null?(state.windup||0)/windup:1-a.remaining/windup;
const recoveryTime=a=>a.duration||(a.outcome==="hit"?HIT_RECOVERY_SECONDS:recovery);

// Step into a standing swing, stay over the front boot longer on a miss.
// A moving swing keeps its live footfalls instead of resetting the gait.
export function shadowLunge(state){
 const a=state.attack;
 if(!a||state.stun||state.active===false)return 0;
 if(a.phase==="windup")return smoothstep(windupTime(a,state),.35,1);
 if(a.phase==="strike")return 1;
 if(a.phase!=="recovery"||a.outcome==="interrupted")return 0;
 const elapsed=recoveryTime(a)-a.remaining;
 return 1-smoothstep(elapsed,.15,a.outcome==="miss"?.89:.56);
}

function swing(r,a,b,t,w=1){
 const [free,hit]=r.arms;
 const value=(i,base)=>lerp(base,lerp(a[i],b[i],t),w);
 const body=r.spine.rotation;
 body.set(value(0,body.x),value(1,body.y),value(2,body.z));
 const arm=hit.shoulder.rotation;
 arm.set(value(3,arm.x),value(4,arm.y),value(5,arm.z));
 hit.elbow.rotation.x=value(6,hit.elbow.rotation.x);
 hit.wrist.rotation.x=value(7,hit.wrist.rotation.x);
 hit.wrist.rotation.y=lerp(hit.wrist.rotation.y,-2.24,w);
 hit.fingers.rotation.x=value(8,hit.fingers.rotation.x);
 const counter=free.shoulder.rotation;
 counter.x=value(9,counter.x);counter.z=value(10,counter.z);
 free.elbow.rotation.x=lerp(free.elbow.rotation.x,-.52,w);
}

export function initShadowCombat(r){
 const {position,tint}=r.arms[1].fingers.children[0].geometry.attributes;
 const front=new Float32Array(tint.count);
 for(let i=0;i<tint.count;i++)front[i]=clamp(-position.getY(i)*8+.044*Math.sin(position.getX(i)*287),0,1);
 r.blood={tint,base:tint.array.slice(),front,clean:1};
 r.wipe={axis:new T.Vector3(),pole:new T.Vector3(),elbow:new T.Vector3(),target:new T.Vector3(),
  upper:new T.Quaternion(),lower:new T.Quaternion(),palm:new T.Quaternion(),inv:new T.Quaternion()};
}

// Both hands meet in chest space. The stained palm faces up, fingers
// pointing across the body. The other palm slides from knuckles to tips.
function wipeHand(arm,ik,stroke,w){
 const {axis,pole,elbow,target,upper,lower,palm,inv}=ik;
 const s=arm.side,a=-arm.elbow.position.y,b=-arm.wrist.position.y;
 target.set(s>0?.135:-.032-.119*stroke,s>0?.248:.286,.302);
 axis.subVectors(target,arm.shoulder.position);
 const d=clamp(axis.length(),.01,a+b-.001);
 axis.normalize();
 pole.set(s*.6,-1,-.45).addScaledVector(axis,-pole.dot(axis)).normalize();
 const along=(a*a-b*b+d*d)/(2*d);
 elbow.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
 upper.setFromUnitVectors(down,pole.copy(elbow).normalize());
 lower.setFromUnitVectors(down,axis.multiplyScalar(d).sub(elbow).normalize());
 // Local +Z is the palm normal and -Y the finger direction.
 palm.set(-.5*s,-.5,-.5*s,.5);
 arm.shoulder.quaternion.slerp(upper,w);
 arm.elbow.quaternion.slerp(upper.invert().multiply(lower),w);
 arm.wrist.quaternion.slerp(inv.copy(lower).invert().multiply(palm),w);
 arm.fingers.rotation.x=lerp(arm.fingers.rotation.x,0,w);
}

function stain({blood},clean){
 if(clean===blood.clean)return;
 blood.clean=clean;
 const {tint,front,base}=blood;
 for(let i=0;i<tint.count;i++){
  const x=front[i],amount=smoothstep(x,.03,.43)*(1-smoothstep(clean,x-.1,x));
  const k=i*3;
  tint.setXYZ(i,lerp(base[k],.61,amount),lerp(base[k+1],.034,amount),lerp(base[k+2],.064,amount));
 }
 tint.needsUpdate=true;
}

function follow(r,attack){
 const hit=attack.outcome==="hit",blocked=attack.outcome==="blocked";
 const duration=recoveryTime(attack);
 const elapsed=clamp(duration-attack.remaining,0,duration);
 const age=hit||blocked?clamp(attack.strikeElapsed||0,0,strike):strike;
 // A late contact resumes at the exact point already seen in the swing.
 const finish=strike-age;
 if(elapsed<finish){
  swing(r,impact,rake,ease((age+elapsed)/strike));
  return hit?0:1;
 }
 const u=(elapsed-finish)/(duration-finish);
 if(!hit){
  swing(r,rake,blocked?rebound:overrun,smoothstep(u,0,.18),1-smoothstep(u,.2,1));
  r.head.rotation.y+=Math.sin(u*Math.PI*2)*.31;
  r.arms[1].wrist.rotation.z+=.33*Math.sin(u*Math.PI);
  return 1;
 }
 const flick=smoothstep(u,.72,.88);
 if(u<.22)swing(r,rake,examine,ease(u/.22));
 else swing(r,examine,release,flick,1-smoothstep(u,.88,1));
 const press=smoothstep(u,.19,.32)*(1-smoothstep(u,.68,.8));
 const stroke=smoothstep(u,.37,.65);
 r.head.rotation.x+=.42*press;
 r.head.rotation.y+=press*(.16-.32*stroke);
 if(press>0)for(const arm of r.arms)wipeHand(arm,r.wipe,stroke,press);
 r.arms[1].wrist.rotation.x-=.92*Math.sin(flick*Math.PI);
 return stroke;
}

export function shadowCombatPose(r,state){
 let clean=1;
 const a=state.attack;
 if(state.stun){
  const t=r.stunAge,hold=smoothstep(state.stun,0,.34);
  const flinch=smoothstep(t,0,.09)*(1-smoothstep(t,.1,.36))*hold;
  const sag=smoothstep(t,.08,.38)*hold,guard=smoothstep(t,0,.17)*hold;
  const tremor=Math.sin(t*26)*Math.exp(-t*1.7)*.098;
  r.spine.rotation.x+=.49*flinch+.6*sag;
  r.spine.rotation.z+=.22*flinch+(.12+tremor)*sag;
  r.head.rotation.x+=.24*sag-.17*flinch;
  r.head.rotation.z-=guard*(.18+tremor);
  const [high,low]=r.arms;
  high.shoulder.rotation.set(-.88*guard,.53*guard,-.16-.32*flinch);
  high.elbow.rotation.x-=2.03*guard;
  high.wrist.rotation.z+=.51*guard;
  low.shoulder.rotation.z+=.7*flinch;
  low.wrist.rotation.x+=.6*sag;
 }else if(state.active!==false&&a){
  if(a.phase==="windup"){
   const u=windupTime(a,state);
   swing(r,load,impact,smoothstep(u,.58,1),smoothstep(u,0,.55));
  }else if(a.phase==="strike"){
   swing(r,impact,rake,ease(1-(a.remaining??strike)/strike));
  }else if(a.phase==="recovery"&&a.outcome&&a.outcome!=="interrupted"){
   clean=follow(r,a);
  }
 }
 stain(r,clean);
}
