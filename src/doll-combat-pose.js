// Procedural visual choreography for the haunted doll, using the real
// existing hand-mounted prop, real mouth and exact host attack time.
// No hitbox, damage, reach or recovery timing is modified.
import * as T from "three";
import {GHOST_ATTACKS} from "./ghost-combat.js";
const {windup,strike,recovery}=GHOST_ATTACKS.doll;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const v=()=>new T.Vector3(),q=()=>new T.Quaternion(),down=new T.Vector3(0,-1,0);
const needleLocalTip=new T.Vector3(0,-.232,0);
function scratch(r){return r.dollCombat??={
 target:v(),direction:v(),palm:v(),origin:v(),axis:v(),elbow:v(),pole:v(),upper:v(),lower:v(),goal:v(),x:v(),y:v(),z:v(),
 tip:v(),wristOffset:v(),mouth:v(),headDirection:v(),headPalm:v(),
 upperQ:q(),lowerQ:q(),wristQ:q(),absoluteQ:q(),inv:q(),worldQ:q(),headQ:q(),carryQ:q(),matrix:new T.Matrix4(),phase:"idle"
};}
function orient(d,dir,palm){
 d.y.copy(dir).normalize().multiplyScalar(-1);d.z.copy(palm).addScaledVector(d.y,-palm.dot(d.y));
 if(d.z.lengthSq()<1e-6)d.z.set(1,0,0).addScaledVector(d.y,-d.y.x);
 d.z.normalize();d.x.crossVectors(d.y,d.z).normalize();d.z.crossVectors(d.x,d.y);
 // Basis describes the actual prop, not the diagonally curled hand.
 return d.absoluteQ.setFromRotationMatrix(d.matrix.makeBasis(d.x,d.y,d.z));
}
function arm(r,d,weight){
 if(weight<=.001)return;
 const a=r.arms[0],upper=-a.elbow.position.y,lower=-a.wrist.position.y;
 d.origin.copy(a.shoulder.position);d.axis.subVectors(d.target,d.origin);
 const len=clamp(d.axis.length(),Math.abs(upper-lower)+.008,upper+lower-.008);
 d.axis.normalize();d.goal.copy(d.origin).addScaledVector(d.axis,len);
 const along=(upper*upper-lower*lower+len*len)/(2*len),height=Math.sqrt(Math.max(0,upper*upper-along*along));
 d.pole.set(-.75,-.38,.20).addScaledVector(d.axis,-d.pole.dot(d.axis)).normalize();
 d.elbow.copy(d.origin).addScaledVector(d.axis,along).addScaledVector(d.pole,height);
 d.upper.subVectors(d.elbow,d.origin).normalize();d.lower.subVectors(d.goal,d.elbow).normalize();
 d.upperQ.setFromUnitVectors(down,d.upper);d.inv.copy(d.upperQ).invert();
 d.lowerQ.setFromUnitVectors(down,d.lower.applyQuaternion(d.inv));
 // Blend the prop orientation in spine space, then remove the actual
 // blended arm rotations. Blending wrist-local quaternions directly
 // can flip the diagonal grip as the elbow passes a half-turn.
 d.carryQ.copy(a.shoulder.quaternion).multiply(a.elbow.quaternion).multiply(a.wrist.quaternion).multiply(r.syringe.quaternion);
 orient(d,d.direction,d.palm);
 d.carryQ.slerp(d.absoluteQ,weight);
 a.shoulder.quaternion.slerp(d.upperQ,weight);a.elbow.quaternion.slerp(d.lowerQ,weight);
 d.worldQ.copy(a.shoulder.quaternion).multiply(a.elbow.quaternion);
 d.wristQ.copy(d.worldQ).invert().multiply(d.carryQ).multiply(d.inv.copy(r.syringe.quaternion).invert());
 a.wrist.quaternion.copy(d.wristQ);
 // Four fingers never change their grip on the mounted barrel.
 a.fingers.rotation.x=-.03;
}
// Wrist targets relative to the new belt pivot, preserving the low stab.
const ready=[-.24,-.251,.17,0,.24,.97,0,.97,-.24];
const load=[-.245,-.369,.105,.02,-.33,.94,0,.94,.34];
const impact=[-.09,-.171,.405,.03,.39,.92,0,.92,-.39];
const follow=[-.045,-.091,.32,.04,.63,.77,0,.77,-.63];
const gather=[-.19,-.206,.23,.04,.88,.43,0,.43,-.88];
function between(d,a,b,t){
 const f=ease(t);d.target.set(mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f));
 d.direction.set(mix(a[3],b[3],f),mix(a[4],b[4],f),mix(a[5],b[5],f)).normalize();
 d.palm.set(mix(a[6],b[6],f),mix(a[7],b[7],f),mix(a[8],b[8],f)).normalize();
}
function thrust(d,phase,age){
 if(phase==="windup"){
  const u=clamp(age/windup);
  if(u<.60){const f=u/.60;between(d,ready,load,f);
   return {weight:ease(u/.38),lean:mix(.06,.19,ease(f)),twist:-.12*ease(f),head:.13*ease(f),stage:"load",free:.6*ease(f)};}
  const f=(u-.60)/.4;between(d,load,impact,f);
  return {weight:1,lean:mix(.19,.04,ease(f)),twist:mix(-.12,.07,ease(f)),head:mix(.13,-.06,ease(f)),stage:"thrust",free:.60};
 }
 const u=clamp(age/strike);between(d,impact,follow,u);
 return {weight:1,lean:mix(.04,.11,ease(u)),twist:mix(.07,.14,ease(u)),head:mix(-.06,.04,ease(u)),stage:"follow",free:.6*(1-ease(u))};
}
// Pose needle relative to the head. The axis points up toward the tongue
// from below/in front, leaving the tip outside the ceramic face. Solve
// the desired wrist by subtracting the rigid actual prop's tip offset.
function mouthTarget(r,d,extend,side,stroke){
 r.spine.updateWorldMatrix(true,true);
 const h=r.head,tipZ=.044+.005*extend;
 d.mouth.set(r.tongue.position.x+side*.008,r.tongue.position.y-.003+.005*stroke,r.tongue.position.z+tipZ);
 h.localToWorld(d.mouth);r.spine.worldToLocal(d.mouth);
 h.getWorldQuaternion(d.headQ);r.spine.getWorldQuaternion(d.inv);d.headQ.premultiply(d.inv.invert());
 d.headDirection.set(.10,.94,-.32).applyQuaternion(d.headQ).normalize();
 d.headPalm.set(.12,.25,1).applyQuaternion(d.headQ).normalize();
 orient(d,d.headDirection,d.headPalm);
 d.absoluteQ.multiply(d.inv.copy(r.syringe.quaternion).invert());
 d.wristOffset.copy(needleLocalTip).applyQuaternion(r.syringe.quaternion).add(r.syringe.position).applyQuaternion(d.absoluteQ);
 d.tip.copy(d.mouth).sub(d.wristOffset);
}
function lickPose(r,d,elapsed,duration,contactAge){
 const u=clamp(elapsed/duration),fend=Math.max(0,strike-contactAge);
 if(elapsed<fend)return {...thrust(d,"strike",contactAge+elapsed),blood:1,stage:"follow"};
 if(u<.19){const f=clamp((elapsed-fend)/(duration*.19-fend));between(d,follow,gather,f);
  return {weight:1,lean:.11+.03*ease(f),twist:mix(.14,-.08,ease(f)),head:.07+.10*ease(f),free:.5*ease(f),blood:1,stage:"gather"};}
 // A very deliberate lift, two short tongue strokes and a final tilted
 // look. The needle remains held and the tongue retracts between strokes.
 if(u<.34){
   between(d,gather,gather,0);
   const lift=ease((u-.19)/.15);
   return {weight:1,mouth:lift,extend:0,side:-1,stroke:0,lean:.08,twist:-.08,head:.18,free:.48,blood:1,stage:"raise"};
 }
 if(u<.76){
   between(d,gather,gather,0);
   const c=clamp((u-.34)/.36)*2,index=Math.min(1,Math.floor(c)),p=c-index;
   const extend=p<.30?ease(p/.30):p<.62?1:1-ease((p-.62)/.38);
   const slide=ease(clamp((p-.24)/.48)),clean=clamp(index+slide,0,2)/2;
   return {weight:1,mouth:1,extend,side:index===0?-1:1,stroke:slide,lean:.08,twist:-.08,head:.18+.055*extend,free:.48,blood:1-clean,stage:u<.70?"lick":"inspect"};
 }
 const f=clamp((u-.76)/.24);between(d,gather,ready,ease(f));
 return {weight:1-ease((f-.40)/.60),mouth:1-ease(f/.70),extend:0,side:1,stroke:1,lean:.08*(1-ease(f)),twist:-.08*(1-ease(f)),head:.18*(1-ease(f)),free:.48*(1-ease(f)),blood:0,stage:"lower"};
}
function needleStain(r,amount){
 if(!r.needleStain&&!(amount>0))return;
 const s=r.needleStain??=(()=>{
  const g=r.syringe.children.find(o=>o.isMesh).geometry,tint=g.attributes.tint,pos=g.attributes.position,base=new Float32Array(tint.array),indices=[];
  for(let i=0;i<pos.count;i++)if(pos.getY(i)<-.085)indices.push({i:i*3,weight:clamp((-pos.getY(i)-.085)/.12)*.86});
  return {tint,base,indices,last:0,color:new T.Color(0x782232).convertLinearToSRGB()};
 })();
 amount=clamp(amount);if(Math.abs(amount-s.last)<.005&&amount!==0||s.last===amount)return;
 s.last=amount;for(const {i,weight} of s.indices){const f=amount*weight;
 s.tint.array[i]=mix(s.base[i],s.color.r,f);s.tint.array[i+1]=mix(s.base[i+1],s.color.g,f);s.tint.array[i+2]=mix(s.base[i+2],s.color.b,f);}
 s.tint.needsUpdate=true;
}
export function dollCombatPose(r,state){
 const d=scratch(r),a=state.attack;let p=null;
 r.tongue.visible=false;r.tongue.scale.z=.01;d.phase="idle";
 if(!state.stun&&!state.frozen&&state.active!==false){
   if(a?.phase==="windup")p=thrust(d,"windup",clamp(windup-(a.remaining??windup),0,windup));
   else if(a?.phase==="strike")p=thrust(d,"strike",clamp(strike-(a.remaining??strike),0,strike));
   else if(a?.phase==="recovery"&&a.outcome&&a.outcome!=="interrupted"){
     const duration=a.duration||recovery,elapsed=clamp(duration-a.remaining,0,duration),contact=clamp(a.strikeElapsed||0,0,strike);
     if(a.outcome==="hit")p=lickPose(r,d,elapsed,duration,contact);
     else {
       const end=a.outcome==="blocked"?Math.max(0,strike-contact):0;
       if(elapsed<end)p=thrust(d,"strike",contact+elapsed);
       else{
        const f=clamp((elapsed-end)/.24),e=Math.sin(Math.PI*elapsed/duration),jerk=Math.sin(elapsed/duration*4*Math.PI)*e;
        between(d,follow,ready,f);p={weight:1-ease(f),lean:.11*(1-ease(f)),twist:.14*(1-ease(f)),head:.04,free:0,stage:"miss"};
        r.head.rotation.y+=.30*jerk;r.head.rotation.z+=.16*jerk;r.spine.rotation.x-=.09*e*smoothMiss(f);
       }
     }
   }
 }
 if(!p){needleStain(r,0);return;}
 d.phase=p.stage;
 const w=p.weight;
 r.spine.rotation.x=mix(r.spine.rotation.x,p.lean,w);r.spine.rotation.y=mix(r.spine.rotation.y,p.twist,w);
 r.head.rotation.x+=p.head*w;r.head.rotation.y-=p.twist*.65*w;
 // The idle porcelain doll tilt remains; add a tiny deliberate hinge
 // motion while she inspects the needle, not random camera shaking.
 if(p.mouth){
   const m=p.mouth; r.head.rotation.y-=.18*m;r.head.rotation.z+=.12*m;r.neck.rotation.x+=.08*m;
   r.tongue.visible=(p.extend||0)>.04;r.tongue.scale.z=Math.max(.01,p.extend||0);
   mouthTarget(r,d,p.extend||0,p.side||0,p.stroke||0);
   d.target.lerp(d.tip,m);d.direction.lerp(d.headDirection,m).normalize();d.palm.lerp(d.headPalm,m).normalize();
 }
 arm(r,d,w);
 const free=r.arms[1],counter=p.free*w;
 free.shoulder.rotation.x-=.45*counter;free.shoulder.rotation.z+=.36*counter;
 free.elbow.rotation.x-=.65*counter;free.wrist.rotation.x+=.16*counter;
 free.fingers.rotation.x+=.12*counter;
 needleStain(r,p.blood||0);
}
function smoothMiss(x){return ease(x);}
