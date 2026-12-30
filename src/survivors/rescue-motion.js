// Work in each model's +Z frame. The game owns the progress, world points
// and facing inputs. Only rendered bones move towards the shared handhold.
import * as T from "three";
import {height} from "../stairs.js";
import {rescueFraction,RESCUE_RULES} from "../rescue.js";
import {reachHand} from "./reach.js";

const {smoothstep:step,lerp:mix,clamp}=T.MathUtils;
const {sin,PI}=Math;
const grip=new T.Vector3(),fingers=new T.Vector3(),palm=new T.Vector3();

// The helper leads the pull. Give each pair a consistent timing even
// when the two clients are sampling different local animation clocks.
const styles={
 runner:       {pull:.46,lean:.71,bank:.12,twist:.18,brace:"swing"},
 medic:        {pull:.57,lean:.58,bank:.06,twist:.08,brace:"cradle"},
 blind:        {pull:.60,lean:.66,bank:.10,twist:.10,brace:"cane"},
 guard:        {pull:.54,lean:.58,bank:.13,twist:.27,brace:"haul"},
 novice:       {pull:.58,lean:.64,bank:.04,twist:.05,brace:"cup"},
 electrician:  {pull:.50,lean:.70,bank:.09,twist:.19,brace:"knee"},
 journalist:   {pull:.55,lean:.61,bank:.11,twist:.23,brace:"strap"},
 psychologist: {pull:.60,lean:.57,bank:.05,twist:.12,brace:"beckon"},
 magician:     {pull:.49,lean:.62,bank:.17,twist:.34,brace:"sweep"},
 engineer:     {pull:.55,lean:.68,bank:.08,twist:.14,brace:"lock"},
 roman:        {pull:.53,lean:.71,bank:.14,twist:.24,brace:"heave"},
 raven:        {pull:.62,lean:.68,bank:.12,twist:.24,brace:"forearm"},
 kairos:       {pull:.56,lean:.64,bank:.09,twist:.21,brace:"forearm"}
};

export function rescuePair(players,slot){
  const p=players?.[slot];
  if(!p||p.eliminated||p.escaped||p.hidden||p.transit||p.firstAidPose||p.vault)return null;
  const patient=!!p.downed;
  const other=p.rescueGesture?.peer??(patient?p.downed.helper:p.rescuing);
  if(other==null)return null;
  const peer=players[other];
  if(!peer?.job||peer.hidden||peer.eliminated||peer.escaped||peer.floor!==p.floor)return null;
  const helper=patient?peer:p,down=patient?p.downed:peer.downed;
  if(!down||helper.downed)return null;
  if(!p.rescueGesture&&(players[down.helper]!==helper||players[helper.rescuing]!== (patient?p:peer)))return null;
  const dx=peer.x-p.x,dz=peer.z-p.z,distance=Math.hypot(dx,dz);
  if(!Number.isFinite(distance))return null;
  return {patient,helperJob:helper.job,progress:p.rescueGesture?p.rescueGesture.step/24:rescueFraction(down),
    yaw:distance>.001?Math.atan2(dx,dz):patient?PI:0,distance,level:clamp((height(peer)-height(p))/2,-.14,.14)};
}

export function prepareRescue(m,state,dt){
  const link=state.rescuePair,prior=m.assist;
  if(!link&&!prior)return;
  const blocked=state.vault||state.hidden||state.shelter||state.firstAidPose||state.questPose||
    (!link&&prior.patient!==!!state.downed);
  const phase=blocked?0:dt?clamp((prior?.phase||0)+dt*(link?3:-4.5),0,1):Number(!!link);
  if(!phase){m.assist=null;return;}
  const pair=link||prior.pair,style=styles[pair.helperJob]||styles.runner;
  const {patient,progress:u,level}=pair;
  const weight=step(phase,0,1),time=u*RESCUE_RULES.help;
  const load=step(u,.25,style.pull)*(1-step(u,style.pull,.78));
  const pull=step(u,style.pull,.83);
  const rise=step(u,style.pull+(patient?.079:.028),patient?.985:.946);
  const offer=step(u,.015,.21)*(1-step(u,.85,1));
  const clasp=step(u,.15,.26)*(1-step(u,.82,.96));
  const offset=(pair.distance-1.13)*.5*(1-step(u,.87,1));
  // Feet keep a stable base while the torso lifts. Release the knees
  // before the hands, with the person getting up half a beat behind.
  m.assist={pair,phase,weight,patient,level,offset,time,load,pull,rise,offer,clasp,
    kneel:weight*(1-rise),fetch:0,flinch:0};
  if(patient)m.down*=1-rise*weight;
}

export function poseRescue(r,a){
  const {patient,weight:w,pair,level,offset,load,pull,rise,offer,clasp}=a;
  const style=styles[r.job]||styles.runner,u=pair.progress;
  const {spine,neck,head,limbs}=r;
  const lean=(patient?.55-.12*pull:style.lean-.16+.049*load-.115*pull)*(1-.8*rise);
  const bank=style.bank*(patient?-1:1)*(.75+load-.8*pull);
  const twist=style.twist*(patient?.6-pull:1-2*pull);
  const nod=(patient?.44:.73)+.12*load-.49*pull-.08*sin(PI*4*u)-lean;
  spine.rotation.x=mix(spine.rotation.x,lean-.60*level,w);
  spine.rotation.y=mix(spine.rotation.y,twist,w);
  spine.rotation.z=mix(spine.rotation.z,bank,w);
  neck.rotation.x=mix(neck.rotation.x,nod*.44,w);
  head.rotation.x=mix(head.rotation.x,nod*.56,w);
  head.rotation.y=mix(head.rotation.y,-twist*.92,w);
  head.rotation.z=mix(head.rotation.z,-bank*.55,w);

  const hand=(limb,x,y,z,dx,dy,dz,nx,ny,nz,hold)=>{
    grip.set(x,y,z+offset);
    reachHand(r,limb,grip,fingers.set(dx,dy,dz),palm.set(nx,ny,nz),w,hold);
  };
  // Both hands approach the same point from opposite sides. Let the
  // palms overlap, never the wrists. Move the grip towards the helper.
  const h=.736+level-.032*load+.073*pull+.315*step(u,.625,.918);
  const z=.498+(patient?1:-1)*.04*pull;
  hand(limbs[1],mix(.20,.023,offer),mix(patient?.41+.52*rise:.54+.42*rise,h,offer),
    mix(.25,z,offer),-.21,-.9+.86*offer,1,-1,.1,-.15,.16+.7*clasp);

  // The other arm is free to brace, guide or counterbalance. Ren keeps
  // his cane planted outside the forward knee on either side of the pair.
  const spare=limbs[0],guide=step(u,.10,.36)*(1-step(u,.74,.94));
  if(r.cane){
    hand(spare,-.32,.63+.20*rise,.16,.15,-.35,.86,.9,0,-.26,.8);
    return;
  }
  if(patient){
    hand(spare,-.23-.08*load,.39+.13*pull+.38*rise,.37-.21*rise,
      -.24,-.27-.7*rise,.85,0,-1,-.36,.21);
    return;
  }
  let x=-.224,y=.49+.42*rise,z2=.24,hold=.23,tilt=-1;
  switch(style.brace){
    // Keep the right sleeve below the watch chain and support the forearm.
    case "forearm": x+=.15*guide;y=mix(y,h-.094,guide);z2+=.22*guide;hold+=.28*guide;tilt=1;break;
    case "cradle": x+=.15*guide;y=mix(y,h-.077,guide);z2+=.32*guide;tilt=1;break;
    case "haul": x+=.14*guide;y=mix(y,h+.038,guide);z2+=.29*guide;hold+=.5*guide;break;
    case "cup": x+=.153*guide;y=mix(y,h-.07,guide);z2+=.227*guide;tilt=1;break;
    case "knee": x-=.06*load;z2+=.102*(1-rise);y-=.05*load;break;
    case "strap": x+=.13*(1-pull);y+=.29*(1-pull);z2+=.10*(1-pull);break;
    case "beckon": x-=.12*guide;y+=guide*(.3+.086*sin(u*PI*6));z2+=.14*guide;tilt=1;break;
    case "sweep": x-=.314*guide;z2-=.36*pull;y+=.32*guide;tilt=1;break;
    case "lock": x+=.17*guide;y=mix(y,h-.058,guide);z2+=.167*guide;hold+=.48*guide;break;
    case "heave": x+=.085*guide;y=mix(y,h-.055,guide);z2+=.34*guide;tilt=1;break;
    case "swing": x-=.17*guide;z2-=.48*pull;y+=.10*pull;break;
  }
  hand(spare,x,y,z2,.15,-.65+.57*guide,1,.33,tilt,-.12,hold);
}
