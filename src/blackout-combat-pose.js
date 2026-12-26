// Blackout's dive follows the host's attack clock, including late hits.
// Offsets are local to the chest. Nothing translates the collision root.
import * as T from "three";
import { GHOST_ATTACKS } from "./ghost-combat.js";

const {windup,strike,recovery}=GHOST_ATTACKS.blackout;
const {lerp,smoothstep,clamp}=T.MathUtils;
const down=new T.Vector3(0,-1,0);
const ease=x=>smoothstep(x,0,1);

// Chest [drop, advance, pitch, twist, roll], then clavicle, shoulder,
// elbow, wrist and knuckles of the stabbing arm. At contact the shoulder
// travels with the diving torso, the elbow extends and the nails align.
const raised={
  body:[-.024,-.064,-.13,-.53,-.12],collar:[0,-.18,-.22],
  arm:[-1.28,.08,-.65],forearm:[-1.44,.12,.21],hand:[.65,2.37,-1.12],curl:-.14
};
const contact={
  body:[.245,.245,.54,.15,.046],collar:[0,.25,.09],
  arm:[-1.50,-.08,-.14],forearm:[-.40,-.04,-.04],hand:[.07,2.36,.06],curl:.47
};
const through={
  body:[.286,.285,.61,.26,.094],collar:[0,.31,.11],
  arm:[-1.53,-.17,-.13],forearm:[-.28,-.07,-.05],hand:[.03,2.24,.08],curl:.38
};
const overrun={
  body:[.329,.19,.76,.52,.18],collar:[0,.22,.10],
  arm:[-1.15,-.14,-.16],forearm:[-.25,-.03,-.08],hand:[.14,1.85,.09],curl:-.06
};
const recoil={
  body:[.018,-.09,-.18,-.14,-.08],collar:[0,.08,-.11],
  arm:[-.47,.09,-.76],forearm:[-1.26,-.10,.27],hand:[.52,.72,.02],curl:.09
};
const inspect={
  body:[.027,.039,.18,-.12,.029],collar:[0,.13,0],
  arm:[-.48,.13,-.44],forearm:[-1.67,.39,.53],hand:[.53,.27,.39],curl:.13
};

function joints(j,a,b,t,w){
  const e=j.rotation;
  e.set(lerp(e.x,lerp(a[0],b[0],t),w),lerp(e.y,lerp(a[1],b[1],t),w),lerp(e.z,lerp(a[2],b[2],t),w));
}

function pose(r,from,to,t,w=1){
  const [blade,free]=r.arms,spine=r.spine;
  const pitch=lerp(from.body[2],to.body[2],t),twist=lerp(from.body[3],to.body[3],t);
  spine.position.y-=lerp(from.body[0],to.body[0],t)*w;
  spine.position.z+=lerp(from.body[1],to.body[1],t)*w;
  spine.rotation.set(lerp(spine.rotation.x,pitch,w),lerp(spine.rotation.y,twist,w),
    lerp(spine.rotation.z,lerp(from.body[4],to.body[4],t),w));
  r.neck.rotation.x-=pitch*w*.36;
  r.head.rotation.x+=w*(.18-.39*pitch);
  r.head.rotation.y-=twist*w*.76;
  joints(blade.clavicle,from.collar,to.collar,t,w);
  joints(blade.shoulder,from.arm,to.arm,t,w);
  joints(blade.elbow,from.forearm,to.forearm,t,w);
  joints(blade.wrist,from.hand,to.hand,t,w);
  blade.fingers.rotation.x=lerp(blade.fingers.rotation.x,lerp(from.curl,to.curl,t),w);
  // The far arm balances the raised hand and streams back on the dive.
  free.shoulder.rotation.x=lerp(free.shoulder.rotation.x,.16+pitch*.76,w);
  free.shoulder.rotation.z=lerp(free.shoulder.rotation.z,.66+twist*.41,w);
  free.elbow.rotation.x=lerp(free.elbow.rotation.x,-.48+.19*pitch,w);
  free.fingers.rotation.x=lerp(free.fingers.rotation.x,.31,w);
}

// Reach from the live clavicle socket. Work in chest space so turning,
// leaning and moving the whole character never change the claw contact.
function reach(r,w,protect,stroke=0,side=0){
  if(w<=0)return;
  const [held,free]=r.arms;
  const s=r.blackoutIK??=Object.fromEntries(
    ["contact","target","axis","pole","elbow","upper","lower","hand","origin"].map(k=>[k,new T.Vector3()]));
  const q=r.recoveryQuats??=Object.fromEntries(
    ["upper","lower","hand","inv","world"].map(k=>[k,new T.Quaternion()]));

  if(protect){
    // Target the hood rim in its own moving frame. The hand always
    // shields the eyes, even with the head turned away from the light.
    s.target.set(.115,-.082,.239).applyQuaternion(r.head.quaternion).add(r.head.position)
      .applyQuaternion(r.neck.quaternion).add(r.neck.position);
    s.contact.set(-.102,.041,.245).applyQuaternion(r.head.quaternion).add(r.head.position)
      .applyQuaternion(r.neck.quaternion).add(r.neck.position);
  }else{
    // Follow one pair of curved fingers per stroke, from knuckle to nail.
    r.recoveryIK=s;
    s.contact.set(side*(.017+.012*stroke),-.027-.177*stroke,.004+.085*stroke*stroke);
    held.fingers.localToWorld(s.contact);
    r.spine.worldToLocal(s.contact);
    s.target.copy(s.contact).add(s.origin.set(.182,.030,.056));
  }
  s.origin.copy(free.shoulder.position).applyQuaternion(free.clavicle.quaternion).add(free.clavicle.position);
  s.axis.subVectors(s.target,s.origin);
  const a=-free.elbow.position.y,b=-free.wrist.position.y;
  const d=clamp(s.axis.length(),Math.abs(a-b)+.008,a+b-.008);
  s.axis.normalize();s.target.copy(s.origin).addScaledVector(s.axis,d);
  const along=(a*a-b*b+d*d)/(2*d),bend=Math.sqrt(Math.max(0,a*a-along*along));
  s.pole.set(.70,-.65,.20).addScaledVector(s.axis,-s.pole.dot(s.axis)).normalize();
  s.elbow.copy(s.origin).addScaledVector(s.axis,along).addScaledVector(s.pole,bend);
  s.upper.subVectors(s.elbow,s.origin).normalize();
  s.lower.subVectors(s.target,s.elbow).normalize();
  q.upper.setFromUnitVectors(down,s.upper);
  q.inv.copy(q.upper).invert();
  q.lower.setFromUnitVectors(down,s.lower.applyQuaternion(q.inv));
  q.world.copy(q.upper).multiply(q.lower);
  s.hand.subVectors(s.contact,s.target).normalize();
  q.hand.setFromUnitVectors(down,s.hand.applyQuaternion(q.inv.copy(q.world).invert()));
  if(protect)q.hand.multiply(q.inv.setFromAxisAngle(down,2.65));
  free.shoulder.quaternion.slerp(q.upper.premultiply(q.inv.copy(free.clavicle.quaternion).invert()),w);
  free.elbow.quaternion.slerp(q.lower,w);
  free.wrist.quaternion.slerp(q.hand,w);
  free.fingers.rotation.x=lerp(free.fingers.rotation.x,protect?.27:.08+.16*stroke,w);
}

// Stain only the attacking fingers, never a shared material. The cleaning
// frontier moves along the individual phalanges as the other hand passes.
function stain(r,clean){
  if(clean===2&&!r.clawStain)return;
  if(!r.clawStain){
    const {position,tint}=r.arms[0].fingers.children.find(o=>o.isMesh).geometry.attributes;
    const front=new Float32Array(position.count),coverage=new Float32Array(position.count);
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=-position.getY(i),z=position.getZ(i);
      front[i]=(x>0?1:0)+.08+.84*clamp((y-.027)/.177,0,1);
      coverage[i]=smoothstep(y,.01,.072)*(.68+.30*Math.sin(x*450+z*117+y*190));
    }
    r.clawStain={tint,base:tint.array.slice(),front,coverage};
  }
  const s=r.clawStain;
  if(s.clean===clean)return;
  s.clean=clean;
  for(let i=0;i<s.tint.count;i++){
    const k=3*i,w=s.coverage[i]*smoothstep(s.front[i]-clean,-.07,.07);
    s.tint.setXYZ(i,lerp(s.base[k],.54,w),lerp(s.base[k+1],.036,w),lerp(s.base[k+2],.049,w));
  }
  s.tint.needsUpdate=true;
}

function stagger(r,remaining){
  const t=r.blackoutGlide.stunAge,hold=smoothstep(remaining,0,.37);
  const recoil=smoothstep(t,0,.10)*(1-smoothstep(t,.10,.37))*hold;
  const sag=smoothstep(t,.11,.46)*hold,guard=smoothstep(t,.025,.29)*hold;
  const shake=.064*Math.sin(t*19)*Math.exp(-t*1.8)+.045*Math.sin(t*5);
  const [low,high]=r.arms;
  r.spine.position.y-=.19*sag;
  r.spine.position.z-=.13*recoil;
  r.spine.rotation.x+=-.49*recoil+.46*sag;
  r.spine.rotation.z+=.15*recoil+(.16+shake)*sag;
  r.head.rotation.x+=-.28*recoil+.22*sag;
  r.head.rotation.y+=(.33+shake)*guard;
  r.head.rotation.z-=.19*guard;
  // Shield the eyes, then let the other arm go slack.
  high.clavicle.rotation.y-=.28*guard;
  reach(r,guard,true);
  low.shoulder.rotation.z-=.54*recoil;
  low.shoulder.rotation.x-=(.30+shake)*sag;
  low.wrist.rotation.x+=.57*sag;
  if(r.glowGain)r.glowGain.value*=1-.55*sag;
}

function recover(r,attack){
  const duration=attack.duration||recovery,elapsed=clamp(duration-attack.remaining,0,duration);
  const age=attack.outcome==="miss"?strike:clamp(attack.strikeElapsed||0,0,strike);
  const follow=strike-age;
  if(elapsed<follow){
    pose(r,contact,through,ease((age+elapsed)/strike));
    return 0;
  }
  const u=(elapsed-follow)/(duration-follow);
  if(attack.outcome!=="hit"){
    const blocked=attack.outcome==="blocked";
    pose(r,through,blocked?recoil:overrun,ease(u/.19),1-smoothstep(u,.19,.54));
    const look=Math.sin(u*Math.PI*3)*Math.sin(u*Math.PI);
    r.head.rotation.y+=.63*look;
    r.spine.rotation.y+=.19*look;
    r.arms[1].shoulder.rotation.z+=.34*Math.sin(u*Math.PI);
    return 2;
  }
  // Withdraw, turn the stained claws toward the hood, wipe twice, then
  // flick them clean. The same sequence fits both host recovery lengths.
  const v=elapsed/duration,release=smoothstep(v,.81,1);
  pose(r,through,inspect,ease(u/.155),1-release);
  const cycle=clamp((v-.235)/.225,0,2),pass=cycle>=1?1:0,f=cycle-pass;
  const stroke=f<.71?ease(f/.71):1-ease((f-.71)/.29);
  const press=smoothstep(v,.145,.22)*(1-smoothstep(v,.755,.845));
  r.head.rotation.x+=press*(.24+.11*stroke);
  r.head.rotation.y-=.16*press;
  r.arms[0].wrist.rotation.z+=.16*stroke+.32*Math.sin(release*Math.PI*2)*(1-release);
  r.arms[0].elbow.rotation.x-=.19*stroke;
  reach(r,press,false,stroke,2*smoothstep(cycle,.88,1.06)-1);
  return pass+ease(f/.71);
}

export function blackoutCombatPose(r,state){
  const a=state.attack;
  r.spine.position.copy(r.spineBind);
  r.recoveryIK=null;
  let clean=2;
  if(state.stun)stagger(r,state.stun);
  else if(state.active!==false){
    if(a?.phase==="windup"){
      const u=a.remaining==null?(state.windup||0)/windup:1-a.remaining/windup;
      pose(r,raised,contact,smoothstep(u,.54,1),ease(u/.54));
    }else if(a?.phase==="strike"){
      pose(r,contact,through,ease(1-(a.remaining??strike)/strike));
    }else if(a?.phase==="recovery"&&a.outcome&&a.outcome!=="interrupted"){
      const progress=recover(r,a);
      if(a.outcome==="hit")clean=progress;
    }
  }
  for(const arm of r.arms){
    arm.thumb.rotation.set(.31*arm.fingers.rotation.x,-arm.side*.18*arm.fingers.rotation.x,
      arm.side*(.05-.39*arm.fingers.rotation.x));
  }
  stain(r,clean);
}
