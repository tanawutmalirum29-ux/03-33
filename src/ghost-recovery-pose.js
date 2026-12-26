// Render-only follow-through. The host supplies outcome, duration and remaining;
// no camera displacement, new hitboxes, or animation-dependent combat timing.
import * as T from "three";
import { attackRules } from "./ghost-combat.js";
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
const down=new T.Vector3(0,-1,0);
export function recoveryPose(r,state){
 const a=state.attack;
 if(a?.phase!=="recovery"||state.stun||state.frozen||!a.outcome||a.outcome==="interrupted")return null;
 const u=clamp(1-a.remaining/(a.duration||attackRules(state).recovery));
 const envelope=Math.sin(Math.PI*u);
 if(a.outcome==="hit"){
   const lift=smooth(u/.19)*smooth((1-u)/.22);
   const stroke=.5-.5*Math.cos(2*Math.PI*clamp((u-.20)/.56)*2);
   const held=r.arms[0],free=r.arms[1];
   // Present the actual carried item at the chest instead of pretending
   // a separate prop exists. The other hand will reach that object in IK.
   const pose=r.type==="warden"?[-.89,.05,.28,-.78,.12]:
     r.type==="doll"?[-.72,-.06,.44,-1.17,.15]:[-.93,.03,.36,-.86,.22];
   const lerp=(a,b)=>a+(b-a)*lift;
   held.shoulder.rotation.set(lerp(held.shoulder.rotation.x,pose[0]),lerp(held.shoulder.rotation.y,pose[1]),lerp(held.shoulder.rotation.z,pose[2]));
   held.elbow.rotation.x=lerp(held.elbow.rotation.x,pose[3]);
   held.wrist.rotation.x=lerp(held.wrist.rotation.x,pose[4]);
   held.wrist.rotation.y=lerp(held.wrist.rotation.y,r.type==="blackout"?-.42:.64);
   r.spine.rotation.x+=.10*lift;
   r.head.rotation.x+=.23*lift;
   r.head.rotation.y-=.16*lift;
   return {lift,stroke,held,free};
 }
 // A failed swing is a physical recoil and searching glance, not a dizzy
 // camera. Each rig responds with a different stiffness and silhouette.
 const jerk=r.type==="doll"?1.28:r.type==="blackout"?.75:1;
 const look=Math.sin(u*3*Math.PI)*envelope;
 r.spine.rotation.x-=.16*envelope*jerk;
 r.spine.rotation.y+=.12*look;
 r.head.rotation.y+=.46*look*jerk;
 r.head.rotation.z+=.10*look;
 for(const arm of r.arms){
   arm.shoulder.rotation.x+=.18*envelope;
   arm.shoulder.rotation.z+=arm.side*.16*envelope;
   arm.elbow.rotation.x-=.26*envelope;
   arm.wrist.rotation.x+=.20*look;
 }
 return null;
}
// Reusable joint-space vectors/quaternions; solve two-bone reach toward
// the real prop, preserve every segment length and finger hinge. This
// runs only during the wipe, not during walking or ordinary idle frames.
function ik(r){
 return r.recoveryIK??=(Object.fromEntries(["contact","target","axis","pole","elbow","upper","lower","hand","origin"].map(k=>[k,new T.Vector3()])));
}
function qs(r){return r.recoveryQuats??={upper:new T.Quaternion(),lower:new T.Quaternion(),hand:new T.Quaternion(),inv:new T.Quaternion(),world:new T.Quaternion()};}
export function wipeContact(r,pose){
 if(!pose?.lift||pose.lift<.001)return;
 const {lift,stroke,held,free}=pose,s=ik(r),q=qs(r);
 // Key chain remains gravitationally aligned; syringe remains socketed
 // in the holding palm. Blackout brushes the actual opposite claws.
 const prop=r.keys||r.syringe||held.fingers;
 r.spine.updateWorldMatrix(true,true);
 if(r.keys)s.contact.set(.022,-.035-.09*stroke,.035);
 else if(r.syringe)s.contact.set(.045,-.015+.17*stroke,.008);
 else s.contact.set(.04,-.045-.12*stroke,.045);
 prop.localToWorld(s.contact);r.spine.worldToLocal(s.contact);
 // Finger tips travel along the surface with the wrist held just off it.
 const handLen=r.type==="warden"?.17:r.type==="doll"?.13:.20;
 s.target.copy(s.contact).add(s.origin.set(handLen*.91,.03,handLen*.28));
 s.origin.copy(free.shoulder.position);
 s.axis.subVectors(s.target,s.origin);
 const upper=Math.abs(free.elbow.position.y),lower=Math.abs(free.wrist.position.y);
 const d=clamp(s.axis.length(),Math.abs(upper-lower)+.008,upper+lower-.008);
 s.axis.normalize();s.target.copy(s.origin).addScaledVector(s.axis,d);
 const along=(upper*upper-lower*lower+d*d)/(2*d);
 const bend=Math.sqrt(Math.max(0,upper*upper-along*along));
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
 // Raising/settling is eased; during the middle the reach is exact.
 free.shoulder.quaternion.slerp(q.upper,lift);
 free.elbow.quaternion.slerp(q.lower,lift);
 free.wrist.quaternion.slerp(q.hand,lift);
 free.fingers.rotation.x=.08+.16*stroke*lift;
}
