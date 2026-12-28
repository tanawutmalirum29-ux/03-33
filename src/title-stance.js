import {Euler} from "three";

const {sin,cos}=Math;
const angles=new Euler();
// Turn around the upright axis first, then nod about the face's own
// lateral axis. Never change a joint's rotation order for gameplay.
function turn(bone,yaw,nod,roll=0){
  bone.quaternion.setFromEuler(angles.set(nod,yaw,roll,"YXZ"));
}

export function poseTitleStance(r,state,t){
  const {type,spine,neck,head,arms:[right,left]}=r;
  const yaw=state.lookYaw??0,pitch=state.lookPitch??0;
  if(type==="osman"){
    // Keep the glass upright beside his lapel, with a small turn of the wrist.
    const breath=sin(1.62*t),glint=sin(1.05*t-.4);
    turn(spine,-.5,.018+.008*breath,.014);
    turn(neck,-.49,.012);
    turn(head,yaw+.49+.018*glint,pitch+.015*breath);
    right.shoulder.rotation.set(-.12,-.18,-.19);
    right.elbow.rotation.set(-2.18+.03*breath,0,0);
    turn(right.wrist,1.19+.22*glint,-.46,-.16+.045*breath);
    left.shoulder.rotation.set(.36,.09,.14);
    left.elbow.rotation.x=-.47;
  }else if(type==="warden"){
    // Hands folded behind her waist. Gravity still acts on the keyring.
    const sway=sin(1.22*t),breath=sin(1.65*t);
    turn(spine,-.59,.017+.006*breath);
    turn(neck,-.56,.003);
    turn(head,yaw+.56+.02*sway,pitch+.013*breath);
    right.shoulder.rotation.set(1.421,.956,-.804);
    right.elbow.rotation.x=-1.265;
    turn(right.wrist,.30+.04*sway,-.068,.013+.05*sin(1.22*t-.55));
    left.shoulder.rotation.set(1.605,-.89,.979);
    left.elbow.rotation.x=-1.577;
    turn(left.wrist,-.239,.079,.099);
  }else if(type==="shadow"){
    // Vesper holds his lapel. His head has a single socket above the coat.
    const breath=sin(t*1.92),glance=sin(t*1.09);
    turn(spine,-.56,.068+.014*breath,-.018);
    turn(head,yaw+.036*glance,pitch-.012*breath,.034);
    right.shoulder.rotation.set(.073,.431,-.43);
    right.elbow.rotation.x=-2.384;
    turn(right.wrist,.756,-.764+.024*breath,-.231);
    right.fingers.rotation.x=-.18-.09*sin(t*1.92-.53);
    left.shoulder.rotation.set(.36+.025*breath,.16,.145);
    left.elbow.rotation.x=-.21;
  }else if(type==="cursedDoll"){
    // Broken left wrist ends in a fork. The other hand ticks in short beats.
    const tick=Math.max(0,cos(t*1.43))**10;
    turn(spine,-.52,.042);
    turn(neck,-.46,0);
    turn(head,yaw+.46-.054*tick,pitch+.039*tick);
    right.shoulder.rotation.set(1.31+.08*tick,-.36,-.32,"YXZ");
    right.elbow.rotation.x=-1.41-.14*tick;
    right.wrist.rotation.x=.39+.29*tick;
    left.shoulder.rotation.set(-.59,.03,.12,"YXZ");
    left.elbow.rotation.x=-.31;
  }else if(type==="blackout"){
    // The claws uncurl below the shroud.
    const drift=sin(.96*t);
    turn(spine,-.6,-.026+.017*drift);
    turn(neck,-.51,.012);
    turn(head,yaw+.51-.026*drift,pitch+.022*sin(1.26*t),-.036);
    right.shoulder.rotation.set(.535,-.53,-.48-.043*drift);
    right.elbow.rotation.x=-1.13+.065*drift;
    right.wrist.rotation.set(.48+.105*sin(.96*t-.4),.32,.17);
    right.fingers.rotation.x=-.34-.28*sin(.96*t-.84);
    left.shoulder.rotation.set(.42,.17,.47);
    left.elbow.rotation.x=-.25;
  }
}
