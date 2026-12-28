import {Euler,Quaternion} from "three";

// The nurse keeps her own hinge animation. Match its resting angles on
// the other rigs before solving hanging props, cloth and hair.
const angles=new Euler(),neck=new Quaternion();
const {sin,cos}=Math;
export function poseTitleStance(r,state,t){
  const {type,spine,head,arms}=r;
  const [held,free]=arms;
  const yaw=state.lookYaw??0,pitch=state.lookPitch??0;
  const breath=sin(t*1.54),drift=sin(t*1.13);
  let nod=0,turn=0,tilt=0,lift=0;
  if(type==="warden"){
    // Slightly rock the wrist. The ring still hangs under gravity.
    lift=.032*sin(t*1.37);
    held.wrist.rotation.z+=.035*sin(t*1.37-.45);
    turn=.016*drift;
  }else if(type==="osman"){
    // Tip the glass plate with the fingers, then follow it with the chin.
    held.wrist.rotation.y+=.085*sin(t*1.08);
    lift=.027*sin(t*1.08-.24);
    nod=.029*sin(t*1.08-.6);
  }else if(type==="cursedDoll"){
    // A brief clockwork tilt followed by a longer, quiet hold.
    const click=Math.max(0,cos(t*1.42))**12;
    tilt=.065*click;turn=-.035*click;
    held.wrist.rotation.x+=.055*click;
  }else if(type==="shadow"){
    turn=.038*sin(t*1.22);tilt=.019*breath;
    free.wrist.rotation.z+=.032*sin(t*1.54-.61);
  }else if(type==="blackout"){
    // The veil, hovering cloak and embers keep their own slow motion.
    nod=.022*drift;
    free.fingers.rotation.x+=.085*sin(t*1.31);
  }

  spine.rotation.set(.045+.008*breath,-.18,-.035);
  neck.setFromEuler(angles.set(.015+pitch*.33,yaw*.33,-.051));
  head.quaternion.setFromEuler(angles.set(.021+pitch*.67+nod,yaw*.67+turn,-.13+tilt));
  if(r.neck)r.neck.quaternion.copy(neck);
  else head.quaternion.premultiply(neck); // Vesper has one shared head socket.

  // Keep the native grip for each prop, including the hand with the fork.
  held.shoulder.rotation.set(-.13+lift,-.05,-.261);
  held.elbow.rotation.set(-.32+lift*.55,0,0);
  free.shoulder.rotation.set(.085-.012*breath,.05,.261);
  free.elbow.rotation.set(-.18,0,0);
}
