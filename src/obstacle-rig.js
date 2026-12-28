// Targets are in metres in the actor's +Z-facing frame. Neither a camera
// transform nor a floor offset belongs in a limb solve.
import * as T from "three";

const {clamp,smoothstep}=T.MathUtils;
export const pulse=(u,a,b,c,d)=>smoothstep(u,a,b)*(1-smoothstep(u,c,d));
const vec=()=>new T.Vector3(),quat=()=>new T.Quaternion();
const origin=vec(),direction=vec(),pole=vec(),x=vec(),y=vec(),z=vec();
const parent=quat(),inverse=quat(),target=quat(),end=quat(),rotation=new T.Euler(),basis=new T.Matrix4();
const hinge=new T.Vector3(1,0,0);

export function turn(joint,weight,rx,ry=0,rz=0){
 if(!joint||weight<=0)return;
 target.setFromEuler(rotation.set(rx,ry,rz,"YXZ"));
 joint.quaternion.slerp(target,weight);
}

// Both families of rigs use -Y bones. A positive knee bends away from
// the toe, a negative elbow folds towards the palm. Work in the plane
// selected by the pole, keeping the links rigid even outside reach.
function solve(r,upper,lower,a,b,tx,ty,tz,weight,arm){
 const root=r.root||r.motion.parent;
 origin.copy(upper.position);
 parent.identity();
 for(let n=upper.parent;n!==root;n=n.parent){
  origin.applyQuaternion(n.quaternion).add(n.position);
  parent.premultiply(n.quaternion);
 }
 direction.set(tx,ty,tz).sub(origin);
 const distance=clamp(direction.length(),Math.abs(a-b)+.002,a+b-.001);
 if(direction.lengthSq()<1e-9)return;
 direction.normalize();
 pole.addScaledVector(direction,-pole.dot(direction));
 if(pole.lengthSq()<1e-6)pole.set(1,0,0).addScaledVector(direction,-direction.x);
 pole.normalize();
 const along=(a*a-b*b+distance*distance)/(2*distance);
 y.copy(direction).multiplyScalar(-along).addScaledVector(pole,-Math.sqrt(Math.max(0,a*a-along*along))).normalize();
 x.crossVectors(y,direction).normalize();
 if(!arm)x.negate();
 z.crossVectors(x,y);
 target.setFromRotationMatrix(basis.makeBasis(x,y,z)).premultiply(inverse.copy(parent).invert());
 upper.quaternion.slerp(target,weight);
 const angle=Math.acos(clamp((distance*distance-a*a-b*b)/(2*a*b),-1,1));
 lower.quaternion.slerp(target.setFromAxisAngle(hinge,arm?-angle:angle),weight);
 parent.multiply(upper.quaternion).multiply(lower.quaternion);
}

function orient(node,weight,pitch,yaw,roll){
 end.setFromEuler(rotation.set(pitch,yaw,roll,"YXZ")).premultiply(parent.invert());
 node.quaternion.slerp(end,weight);
}

export function reach(r,arm,weight,tx,ty,tz,pitch,yaw=0,roll=0){
 if(weight<=0)return;
 const upper=arm.upper||arm.shoulder,wrist=arm.wrist||arm.weapon;
 // Evelyn's detachable arm includes a rigid sleeve before the elbow.
 const length=-arm.elbow.position.y-(arm.socket?.position.y||0);
 pole.set(arm.side*.84,-.86,-.62);
 solve(r,upper,arm.elbow,length,-wrist.position.y,tx,ty,tz,weight,true);
 if(arm.wrist)orient(arm.wrist,weight,pitch,yaw,roll);
}

// The fork is part of Lilith's forearm. Target its tines rather than
// inventing a wrist joint or detaching the prop during a stab.
export function forkStrike(r,arm,weight,tx,ty,tz){
 pole.set(.74,.42,-.55);
 solve(r,arm.shoulder,arm.elbow,.186,-arm.weapon.position.y+.217,tx,ty,tz,weight,true);
}

export function soleHeight(r,leg){
 return r.limbs?(r.p.sole-r.p.ankle)*r.p.unit:
  leg.sole??leg.ankleHeight??(r.type==="cursedDoll"?.066:r.type==="shadow"?.083:0);
}

export function stepFoot(r,leg,weight,tx,ty,tz,pitch,flare=0){
 const hip=leg.thigh||leg.hip,ankle=leg.ankle||leg.foot,side=Math.sign(hip.position.x);
 pole.set(side*.17+flare,.25,1);
 solve(r,hip,leg.knee,-leg.knee.position.y,-ankle.position.y,tx,ty,tz,weight,false);
 orient(ankle,weight,pitch,side*.07+flare*.45,-flare*.24);
}

export function spinePose(r,weight,lean,twist,bank,look,tilt){
 turn(r.spine,weight,lean,twist,bank);
 turn(r.neck,weight,-lean*.35,-twist*.32,-bank*.22);
 // Vesper's face is attached to the animated collar after the coat is posed.
 turn(r.head,weight,(r.neck?-lean*.39:0)+look,-twist*.52,tilt-bank*.43);
}

export function swing(arm,weight,pitch,bend,spread,twist=0){
 const upper=arm.upper||arm.shoulder;
 turn(arm.clavicle,weight,0,arm.side*twist*.28,arm.side*spread*.12);
 turn(upper,weight,pitch,arm.side*twist,arm.side*spread);
 turn(arm.elbow,weight,bend);
}
