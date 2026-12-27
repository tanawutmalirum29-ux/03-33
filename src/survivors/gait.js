import * as T from "three";

const {clamp,lerp,smoothstep}=T.MathUtils;
const {sin,cos,PI}=Math;
const delta=new T.Vector3(),inverse=new T.Quaternion(),footQ=new T.Quaternion();
const angles=new T.Euler();
const profiles={
  novice:[1.58,2.30,.40],runner:[1.73,2.52,.57],medic:[1.61,2.30,.46],
  blind:[1.49,2.15,.34],guard:[1.69,2.44,.51],electrician:[1.70,2.43,.49],journalist:[1.60,2.31,.46],psychologist:[1.59,2.31,.44]
};

// Phase is measured in complete strides. Opposite feet are half a stride
// apart. Stance is linear in distance; the returning heel lifts before the
// knee swings forward. A run has a flight interval, sneaking double support.
export function sampleStep(phase,length,duty,run,sneak){
  const u=phase%1,half=length*duty*.5;
  const contact=u<duty, t=contact?u/duty:(u-duty)/(1-duty);
  const heel=.14*(1-sneak)*(.92-.48*run),toe=.28+.44*run-.17*sneak;
  if(contact){
    return {contact,along:half-length*u,lift:0,
      roll:toe*smoothstep(t,.72,1)-heel*(1-smoothstep(t,0,.2))};
  }
  const arc=sin(PI*t);
  const kick=sin(2*PI*t)*arc;
  return {contact,along:half*(2*smoothstep(t,0,1)-1)-(.045+.18*run)*kick,
    lift:arc*(.065+.125*run-.03*sneak)+kick*(.012+.07*run),
    roll:toe-(toe+heel)*smoothstep(t,.24,1)+(.11+.39*run)*Math.max(0,kick)};
}

// Rotate about Z first in the parent frame to choose the knee plane, then
// solve its sagittal two-link triangle. Roll is restored in root space.
function solve(r,l){
  const {p,pelvis}=r,a=p.thigh,b=p.shin;
  inverse.copy(pelvis.quaternion).invert();
  delta.copy(l.target).sub(pelvis.position).applyQuaternion(inverse).sub(l.thigh.position);
  const d=clamp(delta.length(),Math.abs(a-b)+.001,a+b-.001);
  const bend=Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1));
  const pitch=Math.atan2(-delta.z,Math.hypot(delta.x,delta.y))-Math.atan2(b*sin(bend),a+b*cos(bend));
  l.thigh.rotation.set(pitch,0,Math.atan2(delta.x,-delta.y),"ZXY");
  l.knee.rotation.x=bend;
  footQ.setFromEuler(angles.set(l.roll,l.side*.06,0,"YXZ"));
  l.ankle.quaternion.copy(pelvis.quaternion).multiply(l.thigh.quaternion).multiply(l.knee.quaternion).invert().multiply(footQ);
}

export function gait(r,m,state,dt,t){
  const {job,p,limbs,pelvis}=r;
  const speed=clamp(Number(state.moving)||0,0,9);
  const ease=dt?1-Math.exp(-dt*13):1;
  m.weight=lerp(m.weight,clamp(speed/.55,0,1),ease);
  m.run=lerp(m.run,state.running&&!state.crouch?smoothstep(speed,1.25,4.45):0,ease);
  const {weight,run,sneak,down,low,fall,rescue,work}=m;
  let heading=0;
  if(Math.hypot(state.motionX,state.motionZ)>.02){
    heading=Math.atan2(state.motionX,state.motionZ)-r.root.rotation.y;
  }
  if(speed>.02){
    const diff=heading-m.heading;
    m.heading+=Math.atan2(sin(diff),cos(diff))*(weight<.25?1:ease);
  }
  const dx=sin(m.heading),dz=cos(m.heading);
  const [walk,fast,pump]=profiles[job];
  let length=lerp(lerp(.85,walk,clamp(speed/2.9,0,1)),fast,run);
  length=lerp(length,1.04,sneak);
  length=lerp(length,.68,down);
  // A side-step needs a narrower stance excursion to keep shins apart.
  length*=1-.36*Math.abs(dx);
  m.stride=length;
  const duty=lerp(lerp(.53,.34,run),.63,sneak);
  m.phase=(m.phase+dt*speed/length)%1;
  const cycle=m.phase*2*PI;
  const sway=sin(cycle)*weight,twist=cos(cycle)*weight;
  m.pump=pump*weight*(.63+.52*run-.32*sneak);
  const aid=m.firstAid;
  const squat=Math.max(.29*sneak,.22*low,.035*work,.31*rescue,.32*fall,aid?.role==="patient"?.48*rescue:aid?.role==="medic"?.52*rescue:aid?.role==="self"?.42*rescue:0);
  const height=r.hipY-.009-squat-.03*m.hurt+.0027*sin(t*2.6+p.hips*21)
    -weight*(.031+.018*run)+(.013+.021*run)*weight*sin(cycle*2-1.35);
  pelvis.position.set(-.022*sway,lerp(height,p.thigh+.071+.008*sway,down),-.115*sneak-.054*low-.04*fall);
  pelvis.rotation.set(0,.112*twist*dz,.044*sway*(1-down));
  let limit=pelvis.position.y;
  for(const [i,l] of limbs.entries()){
    const step=sampleStep(m.phase+i*.5,length,duty,run,sneak);
    l.step=step;
    const s=l.side,along=step.along*weight;
    const roll=step.roll*weight*dz;
    l.roll=lerp(roll,1.13,down);
    const ankle=(p.sole-p.ankle)*p.unit;
    const rise=ankle*cos(l.roll)+(l.roll>0?(job==="novice"?.143:.172):(job==="novice"?-.055:-.074))*sin(l.roll);
    const spread=lerp(1,.75,weight)+.29*sneak;
    const x=s*p.hips*spread+dx*along;
    // The passing foot steps around the stance foot instead of crossing it.
    const pass=Math.abs(dx)*weight*(step.contact?-.069:.097);
    l.target??=new T.Vector3();
    l.target.set(s*Math.max(.036,s*x),rise+weight*step.lift,
      lerp(dz*along+pass+s*(.08*fall+.085*rescue)+(aid?.role==="medic"&&s<0?-.22*rescue:0),-.36+s*twist*.095,down));
    delta.copy(l.thigh.position).applyQuaternion(pelvis.quaternion);
    const lateral=l.target.x-pelvis.position.x-delta.x,reach=l.target.z-pelvis.position.z-delta.z;
    limit=Math.min(limit,l.target.y-delta.y+Math.sqrt(Math.max(0,(p.thigh+p.shin-.002)**2-lateral*lateral-reach*reach)));
  }
  pelvis.position.y=limit;
  for(const l of limbs)solve(r,l);
}
