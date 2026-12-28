import * as T from "three";
import {reachHand} from "./reach.js";

const {clamp,lerp,smoothstep}=T.MathUtils;
const {sin,cos,PI}=Math;
const wrist=new T.Vector3(),fingers=new T.Vector3(),palm=new T.Vector3();
const wristDown=new T.Vector3(-.66,-.36,-.67);
const ankle=new T.Vector3();
const toeLength={novice:.13,journalist:.157,psychologist:.157,guard:.183,medic:.178,blind:.175,runner:.171,electrician:.176};
export const kneeHeight=job=>job==="electrician"?.119:job==="guard"?.104:.084;

// The medic and patient face each other. Give the two rigs a shared
// working distance without moving either player's root or collision body.
const gap=.98;
export function treatmentPair(p,peer){
  if(!peer)return null;
  const dx=peer.x-p.x,dz=peer.z-p.z,distance=Math.hypot(dx,dz);
  if(!Number.isFinite(distance))return null;
  // Co-located players still need opposing orientations.
  return {distance,yaw:distance>.001?Math.atan2(dx,dz):p.firstAidPose.role==="patient"?PI:0};
}

export function prepareTreatment(m,state,dt){
  const blocked=state.downed||state.hidden||state.shelter||state.questPose||state.boardingDuck;
  const pose=blocked?null:state.firstAidPose;
  const previous=m.treatment;
  if(!pose&&!previous)return;
  const phase=dt?clamp((previous?.phase||0)+dt*(pose?2.1:-2.8),0,1):Number(!!pose);
  const weight=smoothstep(phase,0,1);
  if(blocked||!phase){m.treatment=null;return;}
  if(!pose){previous.phase=phase;previous.weight=weight;return;}

  // Only the host clock advances the strokes. A challenge holds the
  // dressing still, a miss briefly pulls the working hand back.
  const t=pose.progress||0,patient=pose.role==="patient",self=pose.role==="self";
  const same=previous&&previous.role===pose.role&&previous.item===pose.item&&previous.target===pose.target;
  const following=same&&dt&&!pose.penalty&&!pose.challenge&&t>=previous.time&&t-previous.time<.4;
  const time=following?lerp(previous.time,t,1-Math.exp(-dt*22)):t;
  const flinch=sin(PI*clamp((pose.penalty||0)/1.5,0,1));
  const change=smoothstep(time,24.9,27.65)*(1-smoothstep(time,28.25,31));
  const fetch=Math.max(1-smoothstep(time,4.5,7.3),change);
  const wrap=smoothstep(time,28,31),finish=smoothstep(time,54,59);
  const stroke=lerp(sin(time*4.3),sin(time*3.1),wrap)*(1-finish);
  const turn=cos(time*3.1)*wrap*(1-finish);
  const distance=Number.isFinite(state.aidDistance)?state.aidDistance:gap;
  const offset=self?0:(distance-gap)*.5;
  const level=self?0:clamp((state.aidHeight||0)*.5,-.14,.14);
  m.treatment={phase,weight,role:pose.role,item:pose.item,target:pose.target,patient,self,time,
    offset,level,fetch,flinch,stroke,turn,finish,wrap};
}

// Rear knee rests just above the floor, with toes tucked under. Solve
// backwards from that point to the ankle using this character's shin.
export function kneel(r,l,aid){
  const {weight,patient,self,offset}=aid,{p}=r;
  const w=aid.kneel??weight;
  const rear=patient?l.side>0:l.side<0;
  const roll=rear?1.04:0;
  const foot=(p.sole-p.ankle)*p.unit*cos(roll)+(toeLength[r.job]??.17)*sin(roll);
  const knee=kneeHeight(r.job);
  const behind=.134-Math.sqrt(Math.max(0,p.shin**2-(foot-knee)**2));
  l.target.lerp(ankle.set(l.side*(p.hips+(rear?.025:patient?.09:.06)),
    foot,offset+(rear?behind:self?.23:.26)),w);
  l.target.z+=offset*(weight-w);
  l.roll=lerp(l.roll,roll,w);
  if(rear&&w<1)l.target.y=Math.max(l.target.y,(p.sole-p.ankle)*p.unit*cos(l.roll)+(toeLength[r.job]??.17)*sin(l.roll));
}

export function treatmentBody(r,m){
  const {spine,neck,head}=r;
  const {patient,self,weight:w,time,stroke,turn,finish,fetch,flinch,level}=m.treatment;
  const breath=sin(time*2.2);
  const lean=patient?.27+.024*stroke-.08*finish-.13*flinch:
    (self?.37:.49)+.03*stroke+.024*turn+.72*fetch-.15*flinch;
  spine.rotation.x=lerp(spine.rotation.x,lean-level*.55+.012*breath,w);
  spine.rotation.y=lerp(spine.rotation.y,patient?-.14:self?.05:-.085-.16*fetch,w);
  spine.rotation.z=lerp(spine.rotation.z,patient?-.045+.09*flinch:.03-.48*fetch,w);
  // Look down at the forearm, occasionally glance up at the other person.
  const glance=patient?smoothstep(sin(time*.91),.56,1)*.34:0;
  const nod=(patient?.70-.25*finish:self?.96:.74)+.52*(patient?0:fetch)-lean-glance+.03*breath;
  neck.rotation.x=lerp(neck.rotation.x,nod*.48,w);
  head.rotation.x=lerp(head.rotation.x,nod*.52,w);
  neck.rotation.y=lerp(neck.rotation.y,patient?.12:.04,w);
  head.rotation.y=lerp(head.rotation.y,patient?.16:self?-.09:-.09+.26*fetch,w);
  head.rotation.z=lerp(head.rotation.z,patient?.07+.12*flinch:-.07+.04*turn,w);
}

export function treatmentArms(r,m){
  const {limbs}=r;
  const {weight:w,patient,self,stroke,turn,flinch,offset,level,fetch,wrap,finish}=m.treatment;
  const lift=.012*stroke+.046*flinch+.008*turn-.043*fetch;
  const h=.738+level+lift;
  const reach=(l,grip)=>{
    wrist.z+=offset;
    reachHand(r,l,wrist,fingers,palm,w,grip);
  };
  if(patient){
    // Present the left wrist. The other hand rests on the raised knee
    // or retains the cane on the outside of the stance.
    wrist.set(.052+.058*fetch,h,.447-.018*flinch-.094*fetch);
    fingers.set(-.38,-.11,1);palm.set(0,-1,-.09);
    reach(limbs[1],.16+.34*flinch);
    const cane=!!r.cane;
    wrist.set(cane?-.278:-.199,cane?.67:.612,.29);
    fingers.set(.12,-.44,1);palm.set(cane?1:.26,-1,-.31);
    reach(limbs[0],cane?.8:.31);
    return;
  }

  if(self){
    // Present the medic's own right forearm across the lap.
    wrist.set(.059,h-.033,.331);
    fingers.set(1,-.08,.12);palm.set(0,-1,.12);
    reach(limbs[0],.22+.32*flinch);
  }else{
    // Palm up beneath the patient's wrist, steady through each stroke.
    wrist.set(-.129-.036*fetch,h-.050,.49+.015*flinch+.069*fetch);
    fingers.set(.84-.52*fetch,.05,.54+.4*fetch);palm.set(0,1,0);
    reach(limbs[0],.28+.09*finish);
  }

  // The supply is held 7 cm along the fingers, above the palm. Dab in
  // short passes, roll the gauze around the arm, then press it in place.
  const sweep=.023*stroke,roll=.72*turn;
  wrist.set((self?.076:-.021)+sweep+.055*turn+.063*flinch,
    h+(self?.073:.094)+.005*stroke+.072*flinch-.006*finish,
    (self?.27:.524)-sweep*.62-.01*turn-.079*flinch);
  // Trace the lid as it swings up, then dip into the tray. The same
  // lower position is used when exchanging the bottle for gauze.
  const lid=smoothstep(m.treatment.time,.4,4)*(1-smoothstep(m.treatment.time,3.2,4.6));
  wrist.lerp(fingers.set(.331,.242+.139*lid,.367+.116*lid),fetch);
  fingers.set(-.86,-.09+.1*stroke,.53).lerp(palm.set(0,-1,.41),fetch);
  palm.set(-roll,-1,-roll*.56).lerp(wristDown,fetch);
  reach(limbs[1],.72-.17*wrap-.31*fetch);
}
