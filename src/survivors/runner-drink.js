import * as T from "three";
import { rim } from "./runner-gear.js";

const {smoothstep}=T.MathUtils;
const mouth=new T.Vector3(),offset=new T.Vector3(),aim=new T.Vector3(),pole=new T.Vector3();
const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),basis=new T.Matrix4();
const head=new T.Quaternion(),upper=new T.Quaternion(),wrist=new T.Quaternion();
const rotation=new T.Quaternion(),xAxis=new T.Vector3(1,0,0),zAxis=new T.Vector3(0,0,1);

// The host sends one short skill action. Its progress, not the duration
// of the speed buff, drives both the live pose and the exported clip.
export function drinkWeight(state){
  if(state.action!=="skill"||state.downed||state.rescuing||state.repairing||state.camera)return 0;
  const u=state.actionProgress??.5;
  return smoothstep(u,0,.39)*(1-smoothstep(u,.64,1));
}

// Solve in clavicle space. Pitch and turning move the target with the
// lips, while the can, curled fingers and thumb stay rigid in the hand.
export function drink(r,l,weight){
  const {p,neck}=r,k=p.unit;
  head.copy(r.head.quaternion).premultiply(neck.quaternion);
  mouth.set(0,(p.chin-p.lip)*k,31.45*k).applyQuaternion(head);
  mouth.add(offset.copy(r.head.position).applyQuaternion(neck.quaternion)).add(neck.position);
  head.premultiply(upper.copy(l.shoulder.quaternion).invert());
  mouth.sub(l.shoulder.position).applyQuaternion(upper).sub(l.upper.position);

  // Tilt the base up and out from the nose as she tips her head back.
  x.set(-.25,-.655,.716).normalize();
  y.crossVectors(z.set(.94,-.29,.1),x).normalize();
  z.crossVectors(x,y);
  wrist.setFromRotationMatrix(basis.makeBasis(x,y,z)).premultiply(head);
  wrist.multiply(rotation.setFromAxisAngle(zAxis,Math.PI/2-l.can.rotation.z));
  offset.fromArray(rim).multiplyScalar(k).applyQuaternion(l.can.quaternion).add(l.can.position);
  aim.copy(mouth).sub(offset.applyQuaternion(wrist));

  // Project an outward elbow guide onto the plane normal to the reach.
  // The angle at the hinge comes from the two fixed bone lengths.
  const a=p.upperArm,b=p.foreArm,d=T.MathUtils.clamp(aim.length(),Math.abs(a-b)+.001,a+b-.001);
  const along=(d*d+a*a-b*b)/(2*d);
  aim.normalize();
  pole.set(-1.12,-1.54,.78);
  pole.addScaledVector(aim,-pole.dot(aim)).normalize();
  y.copy(aim).multiplyScalar(-along).addScaledVector(pole,-Math.sqrt(a*a-along*along)).normalize();
  x.crossVectors(y,aim).normalize();
  z.crossVectors(x,y);
  upper.setFromRotationMatrix(basis.makeBasis(x,y,z));
  const bend=-Math.acos((d*d-a*a-b*b)/(2*a*b));
  // Fold at the elbow first, keeping the can close on the way up and down.
  const lead=weight*(1-weight);
  l.upper.quaternion.slerp(upper,weight-.31*lead);
  l.elbow.rotation.x=T.MathUtils.lerp(l.elbow.rotation.x,bend,weight+.51*lead);
  upper.multiply(rotation.setFromAxisAngle(xAxis,bend));
  l.wrist.quaternion.slerp(wrist.premultiply(upper.invert()),weight);
}
