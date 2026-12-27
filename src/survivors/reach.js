import * as T from "three";

const target=new T.Vector3(),pole=new T.Vector3(),offset=new T.Vector3();
const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),basis=new T.Matrix4();
const frame=new T.Quaternion(),upper=new T.Quaternion(),hinge=new T.Quaternion(),hand=new T.Quaternion();
const axis=new T.Vector3(1,0,0);
const {clamp,lerp}=T.MathUtils;

// Wrist and hand directions are in actor space. Work down from the
// clavicle so a rotated parent, the camera and world scale have no effect.
// Keep elbow flexion about its own X axis and preserve both bone lengths.
export function reachHand(r,l,wrist,fingers,palm,weight,grip){
  if(weight<=0)return;
  const {p,pelvis,spine}=r,a=p.upperArm,b=p.foreArm;
  frame.copy(pelvis.quaternion).multiply(spine.quaternion);
  target.copy(wrist).sub(pelvis.position)
    .sub(offset.copy(spine.position).applyQuaternion(pelvis.quaternion))
    .sub(offset.copy(l.shoulder.position).applyQuaternion(frame));
  frame.multiply(l.shoulder.quaternion).invert();
  target.applyQuaternion(frame).sub(l.upper.position);
  const min=Math.sqrt(a*a+b*b+2*a*b*Math.cos(2.38));
  const d=clamp(target.length(),min,a+b-.001);
  target.normalize();
  if(!target.lengthSq())target.set(0,0,1);
  pole.set(l.side*.62,-1,-.12).applyQuaternion(frame);
  pole.addScaledVector(target,-pole.dot(target)).normalize();
  if(pole.lengthSq()<.1)pole.set(l.side,0,0).addScaledVector(target,-target.x*l.side).normalize();
  const along=(d*d+a*a-b*b)/(2*d);
  y.copy(target).multiplyScalar(-along).addScaledVector(pole,-Math.sqrt(Math.max(0,a*a-along*along))).normalize();
  x.crossVectors(y,target).normalize();
  z.crossVectors(x,y);
  upper.setFromRotationMatrix(basis.makeBasis(x,y,z));
  hinge.setFromAxisAngle(axis,-Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1)));

  // Fingers point down local Y and the palm is the positive Z face.
  y.copy(fingers).negate().normalize();
  x.crossVectors(y,palm).normalize();
  z.crossVectors(x,y);
  hand.setFromRotationMatrix(basis.makeBasis(x,y,z)).premultiply(frame);
  l.upper.quaternion.slerp(upper,weight);
  l.elbow.quaternion.slerp(hinge,weight);
  l.wrist.quaternion.slerp(hand.premultiply(upper.multiply(hinge).invert()),weight);
  if(!l.can){
    l.fingers.rotation.x=lerp(l.fingers.rotation.x,-grip,weight);
    l.thumb.rotation.z=lerp(l.thumb.rotation.z,-l.side*grip*.31,weight);
  }
}

const localWrist=new T.Vector3(),direction=new T.Vector3(),normal=new T.Vector3();
const chest=new T.Quaternion();
// Points authored relative to the shoulders follow the chest even when
// the character turns or climbs stairs. Directions rotate without offset.
export function reachFromChest(r,l,x,y,z,forward,face,weight,grip){
  const {pelvis,spine,p}=r;
  chest.copy(pelvis.quaternion).multiply(spine.quaternion);
  localWrist.set(x,y+(p.waist-p.shoulder)*p.unit,z).applyQuaternion(chest)
    .add(offset.copy(spine.position).applyQuaternion(pelvis.quaternion)).add(pelvis.position);
  reachHand(r,l,localWrist,direction.fromArray(forward).applyQuaternion(chest),
    normal.fromArray(face).applyQuaternion(chest),weight,grip);
}
