import * as T from "three";
import {pulse,turn,swing,reach,spinePose,soleHeight,stepFoot,forkStrike} from "./obstacle-rig.js";

const {lerp:mix,clamp,smoothstep:step}=T.MathUtils;
// Contact times are fractions of the host break timer. Posing the hands
// and flexing the wood sample this same clock, including late joins.
const strikes={
 warden:    {hits:[.37,.88],wind:.25,drive:.117,recover:.124},
 doll:      {hits:[.26,.46,.86],wind:.12,drive:.066,recover:.080},
 blackout:  {hits:[.42,.85],wind:.26,drive:.125,recover:.145},
 cursedDoll:{hits:[.21,.39,.57,.88],wind:.097,drive:.059,recover:.072},
 shadow:    {hits:[.28,.55,.87],wind:.17,drive:.096,recover:.109},
 malphas:   {hits:[.32,.81],wind:.24,drive:.105,recover:.13},
 velcross:  {hits:[.31,.84],wind:.23,drive:.100,recover:.12},
 osman:     {hits:[.34,.86],wind:.215,drive:.083,recover:.135}
};

export function breakBeat(state){
 const b=state?.breakWall;
 if(!b||state.frozen||state.stun||state.hearts===0||state.active===false)return null;
 const {hits,wind,drive,recover}=strikes[state.type]||strikes.warden;
 const t=clamp(1-b.remaining/b.duration,0,1);
 let index=0;
 while(index<hits.length-1&&t>hits[index]+recover)index++;
 const age=t-hits[index],last=index===hits.length-1;
 const weight=pulse(t,0,.105,.935,1);
 const start=index?Math.max(-wind-drive,hits[index-1]+recover-hits[index]):-wind-drive;
 const cock=pulse(age,start,-drive,-drive,-drive*.16);
 const hit=pulse(age,-drive*1.14,0,.014,recover);
 const recoil=pulse(age,.003,recover*.43,recover*.51,recover);
 const shock=age<0?0:Math.sin(age*82)*Math.exp(-age*26)*(last?1:.65);
 return {index,last,age,weight,cock,hit,recoil,shock};
}

export function obstacleYaw(actor,fallback){
 if(actor?.vault)return actor.vault.yaw??actor.yaw??fallback;
 const b=actor?.breakWall;
 if(!Number.isFinite(b?.bearing))return fallback;
 const delta=b.bearing-b.yaw;
 return b.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*(breakBeat(actor)?.weight||0);
}

const tip=new T.Vector3(),aim=new T.Euler();
function edgeStrike(r,arm,prop,hit,depth,tipY,pitch,yaw,roll,tipZ=0){
 tip.set(0,tipY,tipZ).applyQuaternion(prop.quaternion).add(prop.position)
  .applyEuler(aim.set(pitch,yaw,roll,"YXZ"));
 reach(r,arm,hit,-.06-tip.x,.972-tip.y,depth-tip.z,pitch,yaw,roll);
}

function plant(r,beat,depth,lean,twist,bank,look){
 const {weight:w,cock,hit,recoil}=beat;
 const short=r.type==="cursedDoll",floating=r.type==="blackout";
 const size=short?.64:1;
 // Brace on the near foot. At long interaction distances take a step
 // into the blow inside the animation, leaving the collision root put.
 const advance=clamp(depth-(short?.50:.72),-.12,.64);
 const offset=advance*w;
 const drive=size*(.085*hit-.07*cock-.036*recoil);
 const body=floating?r.motion:r.pelvis;
 body.position.z+=offset+drive;
 body.position.x+=size*(.038*cock-.04*hit);
 body.position.y-=size*(.057*w+.112*hit+.047*recoil)*(floating?.46:1);
 turn(r.pelvis,w,0,.28*twist,bank*.2);
 spinePose(r,w,lean,twist,bank,look,r.type==="doll"?-.26+.41*recoil:-bank*.37);
 for(const l of r.legs){
  const side=Math.sign(l.hip.position.x),front=side>0;
  const lift=pulse(w,0,.46,.50,1);
  const step=advance*(front?1:.62)+size*(front?.159:-.127);
  stepFoot(r,l,Math.min(1,w*3),l.hip.position.x+side*.046*size*w,soleHeight(r,l)+.004+size*lift*(front?.086:.037),step*w,0);
 }
}

export function poseWallBreak(r,state){
 const beat=breakBeat(state);
 if(!beat||!beat.weight)return;
 const {index,cock:c,hit:h,recoil:k,weight:w,last}=beat;
 const [held,free]=r.arms,d=state.breakWall.reach??.78;
 const side=index%2?-1:1;
 switch(r.type){
  case "warden":
   // Morgan raises the keyring above her brow, then drops her shoulder
   // and drives the hanging keys into the top rail. The chain stays free.
   plant(r,beat,d,.24-.21*c+.54*h+.14*k,.47*h-.49*c,-.13*c+.15*h,.22-.12*h);
   swing(held,w,-.58-1.71*c-.46*k,-.56-.63*c,.31+.32*c,-.18);
   swing(free,w,-.79-.55*c+.79*h,-.55-.41*k,.35+.51*h,.18);
   reach(r,held,h,-.087,1.396,d-.068,-.51,.53,-.08);
   break;
  case "doll":
   // Evelyn makes two short probes, pauses with her head twisted,
   // then plunges the needle. Solve for the mounted syringe tip.
   plant(r,beat,d,.21+.13*c+(last?.57:.38)*h,.41*h-.29*c,.17*side*c,.22+.19*k);
   swing(held,w,-.72-.23*c-.49*k,-1.29-.84*c,.44+.38*c,-.56);
   swing(free,w,-1.1+.76*h,-.52-.49*c,.18+.28*h,.08);
   edgeStrike(r,held,r.syringe,h,d,-.232,-.21,1.44,.11);
   break;
  case "blackout":
   // Nox gathers smoke and hooks both claws over the rail. The hands
   // pull apart on the return while the hood floats back.
   plant(r,beat,d,.32-.18*c+.62*h,.19*side*(c-h),.1*side*c,.09);
   for(const a of r.arms){
    swing(a,w,-1.1-1.02*c+.47*k,-.47-.51*c,.42+.72*c+.61*k,-.54*k);
    reach(r,a,h,a.side*(.13+.22*k),1.086,d-.154,-1.12,a.side*.28,0);
    a.fingers.rotation.x=mix(a.fingers.rotation.x,-.15+.88*h+.34*k,w);
   }
   for(const p of r.smoke)p.rotation.x+=.17*c-.19*h;
   break;
  case "cursedDoll":
   // Lilith's fork replaces her left wrist. Three quick jabs low,
   // then a spring up to hook the high plank with the actual tines.
   plant(r,beat,d,.21-.24*c+(last?-.09:.44)*h,.48*c-.38*h,.16*c-.17*h,.12-(last?.56*step(beat.age,-.20,-.10):0));
   if(last)r.motion.position.y+=.28*h;
   swing(held,w,-.82-.66*c+.43*h,-.57-.39*h,.36+.61*h,.14);
   swing(free,w,-.31+.69*c-.58*k,-1.01-.73*c,.29+.56*c,.22);
   forkStrike(r,free,h,.059,last?.958:.605,d);
   break;
  case "shadow":
   // Vesper crouches and rakes diagonally, alternating hands and
   // following the wrist with the whole spine.
   plant(r,beat,d,.56+.27*c+.49*h,side*(.63*h-.57*c),side*(.2*h-.26*c),-.09);
   for(const a of r.arms){
    if(a.side===side){swing(a,w,-.78+.69*h,-.58,.37+.53*h,.23);continue;}
    swing(a,w,-.78-1.07*c-.61*k,-.58-.53*c,.37+1.03*c,.23-.94*k);
    reach(r,a,h,side*(.065+.22*k),1.017,d-.161,-1.36,side*.12,.2*side);
    a.fingers.rotation.x=mix(a.fingers.rotation.x,-.46+.43*h,w);
   }
   break;
  case "malphas": {
   const a=r.arms[index%2],b=r.arms[1-index%2],pitch=-1.25,yaw=a.side*.14,roll=a.side*.09;
   plant(r,beat,d,.42+.42*h+.12*k,side*(.52*h-.47*c),.16*side*h,.12);
   swing(a,w,-.74-1.43*c-.40*k,-.71-.68*c,.36+.72*c,side*.4);
   swing(b,w,-.74+.42*h,-.85,.31+.32*h,-side*.24);
   tip.set(0,-.18,0).applyEuler(aim.set(pitch,yaw,roll,"YXZ"));
   reach(r,a,h,a.side*.07-tip.x,.972-tip.y,d-tip.z,pitch,yaw,roll);
   for(const robe of r.robes)robe.rotation.y+=.24*side*(c-k);
   break;
  }
  case "velcross":
   // The fractured blade remains mounted on the left wrist. Both
   // diagonal cuts solve toward its authored point, not the hand.
   plant(r,beat,d,.28+.40*h+.17*k,side*(.62*h-.47*c),-.14*side*c,.18);
   swing(held,w,-.92-1.08*c-.35*k,-.56-.71*c,.38+.55*side*c,side*(.53*c-.70*k));
   swing(free,w,-.68+.62*h,-.83-.36*c,.24+.42*h,.31);
   edgeStrike(r,held,r.blade,h,d,-.33,-1.03,side*.43,-side*.20,.012);
   for(const flap of r.cape)flap.rotation.y+=.26*side*(c-k);
   break;
  case "osman":
   // Osman sights along the brass edge, slices across the grain,
   // then reverses the cut with his coat following the twist.
   plant(r,beat,d,.21+.33*h+.19*k,side*(.54*h-.54*c),-.17*side*c,.18);
   swing(held,w,-1.06-.31*c-.35*k,-.52-.61*c,.53+.38*side*c,side*(.67*c-.81*k));
   swing(free,w,-.76+.86*h,-.94-.32*c,.25+.51*h,.41);
   edgeStrike(r,held,r.slide,h,d,-.302,-1.02,side*.51,-side*.22);
   for(const tail of r.coattails)tail.rotation.y+=.28*side*(c-k);
   break;
 }
}
