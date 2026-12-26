// The dorm warden swings her actual keyring sideways. The animation is
// a pure rendering layer over the host's windup/strike/recovery clock.
// Legs, collision, range, facing and movement rules remain unchanged.
import * as T from "three";
import { GHOST_ATTACKS,DASH_STRIKE_CONTACT } from "./ghost-combat.js";
const {windup,strike,recovery}=GHOST_ATTACKS.warden;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
const down=new T.Vector3(0,-1,0);
const vec=()=>new T.Vector3(),quat=()=>new T.Quaternion();
function rigData(r){
 return r.wardenCombat??={target:vec(),direction:vec(),palm:vec(),contact:vec(),wrist:vec(),chainAnchor:vec(),lastAnchor:vec(),
   chainVelocity:vec(),lag:vec(),lagSpeed:vec(),normal:vec(),chainReady:false,mode:"idle",
   arms:r.arms.map(()=>({
     origin:vec(),axis:vec(),pole:vec(),elbow:vec(),u:vec(),l:vec(),goal:vec(),x:vec(),y:vec(),z:vec(),
     upper:quat(),lower:quat(),wrist:quat(),world:quat(),inv:quat(),matrix:new T.Matrix4()
   }))};
}
const set=(v,a,b,c)=>v.set(a,b,c);
// The wrist is oriented by both pointing direction and palm plane, preventing
// a fist from twisting arbitrarily around its long axis.
function wristFrame(s,finger,palm){
 s.y.copy(finger).normalize().multiplyScalar(-1);
 s.z.copy(palm).addScaledVector(s.y,-palm.dot(s.y));
 if(s.z.lengthSq()<1e-5)s.z.set(0,0,1).addScaledVector(s.y,-s.y.z);
 s.z.normalize();s.x.crossVectors(s.y,s.z).normalize();
 s.z.crossVectors(s.x,s.y);
 s.matrix.makeBasis(s.x,s.y,s.z);
 return s.wrist.setFromRotationMatrix(s.matrix);
}
function solveArm(r,d,index,goal,finger,palm,pole,weight){
 if(weight<.001)return;
 const a=r.arms[index],s=d.arms[index],upper=-a.elbow.position.y,lower=-a.wrist.position.y;
 s.origin.copy(a.shoulder.position);
 s.axis.subVectors(goal,s.origin);
 const distance=clamp(s.axis.length(),Math.abs(upper-lower)+.015,upper+lower-.015);
 s.axis.normalize();s.goal.copy(s.origin).addScaledVector(s.axis,distance);
 const along=(upper*upper-lower*lower+distance*distance)/(2*distance),bend=Math.sqrt(Math.max(0,upper*upper-along*along));
 s.pole.copy(pole).addScaledVector(s.axis,-pole.dot(s.axis)).normalize();
 s.elbow.copy(s.origin).addScaledVector(s.axis,along).addScaledVector(s.pole,bend);
 s.u.subVectors(s.elbow,s.origin).normalize();s.l.subVectors(s.goal,s.elbow).normalize();
 s.upper.setFromUnitVectors(down,s.u);s.inv.copy(s.upper).invert();
 s.lower.setFromUnitVectors(down,s.l.applyQuaternion(s.inv));
 s.world.copy(s.upper).multiply(s.lower);
 const absolute=wristFrame(s,finger,palm);
 s.wrist.premultiply(s.inv.copy(s.world).invert());
 a.shoulder.quaternion.slerp(s.upper,weight);a.elbow.quaternion.slerp(s.lower,weight);a.wrist.quaternion.slerp(absolute,weight);
}
// Authored left-hand paths in spine space. The wrist leads; the actual prop
// will trail behind under angular inertia. Contact is at front on the host's
// windup-to-strike boundary; the follow-through crosses the body afterwards.
const ready=[-.34,-.18,.10,-.18,-.97,.08,0,1,0];
const load=[-.67,.43,-.29,-.84,-.20,-.50,-.15,0,1];
const impact=[-.20,.30,.73,.48,-.22,.85,0,.3,1];
const across=[.36,.23,.45,.85,-.24,.45,0,.4,1];
const close=[-.16,.23,.27,.38,-.83,.40,0,.1,1];
const inspect=[-.15,.31,.32,.36,-.91,.24,0,.2,1];
function poseBetween(d,a,b,t){
 const f=smooth(t);
 d.target.set(mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f));
 d.direction.set(mix(a[3],b[3],f),mix(a[4],b[4],f),mix(a[5],b[5],f)).normalize();
 d.palm.set(mix(a[6],b[6],f),mix(a[7],b[7],f),mix(a[8],b[8],f)).normalize();
}
function attackShape(d,phase,elapsed){
 if(phase==="windup"){
   const u=clamp(elapsed/windup);
   if(u<.68){const t=u/.68;poseBetween(d,ready,load,t);return {twist:-.52*smooth(t),lean:-.08*smooth(t),roll:.085*smooth(t),weight:smooth(u/.17),counter:smooth(t),ringYaw:mix(1.48,1.95,smooth(t))};}
   const t=(u-.68)/.32;poseBetween(d,load,impact,t);
   return {twist:mix(-.52,.03,smooth(t)),lean:mix(-.08,.16,smooth(t)),roll:mix(.085,-.055,smooth(t)),weight:1,counter:1-smooth(t)*.45,ringYaw:mix(1.95,.40,smooth(t))};
 }
 const t=clamp(elapsed/strike);poseBetween(d,impact,across,t);
 return {twist:mix(.03,.38,smooth(t)),lean:mix(.16,.08,smooth(t)),roll:mix(-.055,-.12,smooth(t)),weight:1,counter:.55*(1-smooth(t)),ringYaw:mix(.40,-.42,smooth(t))};
}
// Dash preparation continuously loads the key hand. At the travel
// boundary the key is already raised; there is no second windup animation.
function dashShape(d,elapsed,phase){
 if(phase==="windup"){
  const u=clamp(elapsed/windup);
  poseBetween(d,ready,load,u);
  return {twist:-.52*smooth(u),lean:mix(-.08,.22,smooth(u)),roll:.085*smooth(u),
   weight:smooth(u/.17),counter:smooth(u),ringYaw:mix(1.48,1.95,smooth(u)),stage:"dash-load"};
 }
 const u=clamp(elapsed/strike),contactAt=DASH_STRIKE_CONTACT/strike;
 if(u<contactAt){
  const t=smooth(u/contactAt);poseBetween(d,load,impact,u/contactAt);
  return {twist:mix(-.52,.03,t),lean:mix(.22,.16,t),roll:mix(.085,-.055,t),weight:1,
    counter:mix(1,.55,t),ringYaw:mix(1.95,.40,t),stage:"dash-strike"};
 }
 const t=smooth((u-contactAt)/(1-contactAt));poseBetween(d,impact,across,(u-contactAt)/(1-contactAt));
 return {twist:mix(.03,.38,t),lean:mix(.16,.08,t),roll:mix(-.055,-.12,t),weight:1,
   counter:.55*(1-t),ringYaw:mix(.40,-.42,t),stage:"dash-strike"};
}
function strikeShape(d,elapsed,fromDash){
 return fromDash?dashShape(d,elapsed,"strike"):attackShape(d,"strike",elapsed);
}
function wipeShape(d,elapsed,duration,contactAge,fromDash=false){
 // 0.15s of follow-through on a real hit, including instant contact at
 // the strike boundary. Gather keys against chest, support, two strokes,
 // inspect and shake off, then lower. These times scale with existing
 // recovery; there is no separate animation timer or extra immobilisation.
 const u=clamp(elapsed/duration),gatherEnd=.22,releaseStart=.80,followDuration=Math.max(0,strike-contactAge);
 if(elapsed<followDuration)return {...strikeShape(d,contactAge+elapsed,fromDash),wipe:0,stabilize:0,stroke:0,cleaning:0,stage:"follow"};
 if(u<gatherEnd){
   const f=clamp((elapsed-followDuration)/(duration*gatherEnd-followDuration));poseBetween(d,across,close,f);
   return {twist:mix(.38,-.06,smooth(f)),lean:mix(.08,.16,smooth(f)),roll:mix(-.12,.02,smooth(f)),weight:1,counter:0,wipe:smooth((u-.12)/.10),stabilize:smooth(f),stroke:0,cleaning:0,ringYaw:mix(-.42,.18,smooth(f)),stage:"gather"};
 }
 if(u<releaseStart){
   // Two deliberate tipward/downward cleaning strokes; travel back up
   // with the free fingers loosening and turning. Keep the grip supported.
   const p=clamp((u-gatherEnd)/(.69-gatherEnd)),cycle=p*2,index=Math.min(1,Math.floor(cycle)),f=cycle-index;
   const returning=f>.68,stroke=returning?1-smooth((f-.68)/.32):smooth(f/.68);
   const inspectWeight=smooth((u-.69)/.11);poseBetween(d,close,inspect,inspectWeight);
   // Grip pivots a little to expose each side of the keys, rather than
   // holding both extended arms in a static pose.
   d.target.y+=.055*stroke;d.target.x-=.030*stroke;
   d.target.z+=.035*stroke;
   d.direction.x+=index===0?.08*stroke:-.08*stroke;
   return {twist:-.06+.06*stroke,lean:.16+.05*stroke,roll:.02-.045*stroke,weight:1,counter:0,wipe:1,stabilize:1,stroke,returning,index,cleaning:index+(returning?1:stroke),ringYaw:.18+(index===0?.24:-.24)*stroke,stage:u>.69?"inspect":"wipe"};
 }
 const f=clamp((u-releaseStart)/(1-releaseStart));poseBetween(d,inspect,ready,f);
 // Release the supporting hand first, then lower the keys with a flick.
 d.target.x-=.045*Math.sin(f*Math.PI);d.target.y+=.08*Math.sin(f*Math.PI);
 return {twist:-.06*(1-smooth(f)),lean:.16*(1-smooth(f)),roll:.02*(1-smooth(f)),weight:1-smooth((f-.30)/.70),
   counter:0,wipe:1-smooth(f/.50),stabilize:1-smooth(f/.62),stroke:0,index:1,cleaning:2,ringYaw:mix(.18,1.48,smooth(f)),stage:"release"};
}
// Recoil away from the impact, then fold over the planted feet. The
// empty hand shields the temple as the head sways. Resolve the contact
// in spine space, just like the wipe, so looking up or down still works.
function stunPose(r,d){
 const {age,recoil,sag,guard,rock}=r.gait.stun;
 const held=r.arms[0],free=r.arms[1];
 r.spine.rotation.x+=-.43*recoil+.42*sag+rock*.47;
 r.spine.rotation.y+=.19*recoil-.12*sag+rock;
 r.spine.rotation.z+=.12*recoil-.15*sag+rock;
 r.neck.rotation.x+=-.08*recoil+.075*sag;
 r.head.rotation.x+=-.22*recoil+.18*sag+.6*rock;
 r.head.rotation.y+=-.28*recoil+.19*sag;
 r.head.rotation.z+=-.09*recoil-.14*sag+rock;
 r.hair.rotation.x+=.18*recoil-.16*sag+.09*Math.sin(age*12)*guard;
 held.shoulder.rotation.x-=.35*recoil+.46*sag;
 held.shoulder.rotation.z-=.42*recoil+.11*sag+rock;
 held.elbow.rotation.x-=.33*recoil+.12*sag;
 held.wrist.rotation.x+=.15*recoil+.20*sag+rock;
 const temple=d.target.set(.122,-.082,.108);
 temple.applyQuaternion(r.head.quaternion).add(r.head.position)
   .applyQuaternion(r.neck.quaternion).add(r.neck.position);
 d.direction.set(-.10,.91,-.53).applyQuaternion(r.head.quaternion).applyQuaternion(r.neck.quaternion);
 d.palm.set(-1,0,-.20);
 solveArm(r,d,1,temple,d.direction,d.palm,d.normal.set(.74,-.84,.58),guard);
 free.fingers.rotation.x=mix(free.fingers.rotation.x,.29+rock,guard);
}
export function wardenCombatPose(r,state,dt){
 const d=rigData(r),a=state.attack;
 d.mode="idle";let shape=null;
 if(state.stun){
   d.mode="stun";
   stunPose(r,d);
   return null;
 }
 if(state.active!==false&&!state.frozen){
   if(a?.phase==="windup"){
     const elapsed=clamp(windup-(a.remaining??windup),0,windup);
     shape=a.fromDash?dashShape(d,state.dash?.phase==="travel"?windup:elapsed,"windup"):attackShape(d,"windup",elapsed);
   }else if(a?.phase==="strike")shape=strikeShape(d,clamp(strike-(a.remaining??strike),0,strike),a.fromDash);
   else if(a?.phase==="recovery"&&a.outcome&&a.outcome!=="interrupted"){
     const duration=a.duration||recovery,elapsed=clamp(duration-a.remaining,0,duration);
     if(a.outcome==="hit")shape=wipeShape(d,elapsed,duration,clamp(a.strikeElapsed||0,0,strike),a.fromDash);
     else if(a.fromDash&&state.dash?.phase==="impact"){
       // A physical wall ends the loaded charge, not a blood-cleaning
       // sequence. Lower the key safely while recoiling from the contact.
       const f=smooth(elapsed/.38),shake=Math.sin(Math.PI*clamp(elapsed/duration));
       poseBetween(d,load,ready,elapsed/.38);
       shape={twist:-.52*(1-f),lean:mix(.22,-.17,shake),roll:.085*(1-f),weight:1-f,
         counter:0,ringYaw:mix(1.95,1.48,f),stage:"dash-impact"};
     }else{
       const follow=a.outcome==="blocked"?Math.max(0,strike-(a.strikeElapsed||0)):0;
       if(elapsed<follow)shape=strikeShape(d,(a.strikeElapsed||0)+elapsed,a.fromDash);
       else {
         const f=clamp((elapsed-follow)/.32);poseBetween(d,across,ready,f);
         const e=Math.sin(Math.PI*elapsed/duration),look=Math.sin(elapsed/duration*3*Math.PI)*e;
         shape={twist:.38*(1-smooth(f))+.12*look,lean:.08*(1-smooth(f))-.16*e,roll:-.12*(1-smooth(f)),weight:1-smooth(f),counter:0,ringYaw:mix(-.42,1.48,smooth(f)),stage:"miss"};
         r.spine.rotation.x-=.12*e*smooth(f);r.spine.rotation.y+=.07*look*smooth(f);
         r.head.rotation.y+=.45*look;r.head.rotation.z+=.09*look;
         r.arms[1].shoulder.rotation.z+=.20*e;r.arms[1].elbow.rotation.x-=.24*e;
       }
     }
   }
 }
 if(!shape)return null;
 const w=shape.weight;
 d.mode=shape.stage||a.phase;
 // Twist the thorax, not the authoritative root, and counterrotate the
 // head to keep staring at the intended target. Feet use the existing gait.
 r.spine.rotation.y=mix(r.spine.rotation.y,shape.twist,w);
 r.spine.rotation.x=mix(r.spine.rotation.x,shape.lean,w);
 r.spine.rotation.z=mix(r.spine.rotation.z,shape.roll,w);
 r.neck.rotation.y-=shape.twist*.28*w;r.head.rotation.y-=shape.twist*.50*w;
 if(shape.wipe>0){r.neck.rotation.x+=.10*shape.wipe;r.head.rotation.x+=.27*shape.wipe;r.head.rotation.y-=.12*shape.wipe;}
 solveArm(r,d,0,d.target,d.direction,d.palm,d.normal.set(-.55,-.82,.25),w);
 r.arms[0].fingers.rotation.x=.02;
 // Free arm acts as counterbalance during the sweeping arc. Its eventual
 // wipe is a separate constraint after prop orientation, not a copy of
 // the striking arm.
 if(shape.counter){const e=shape.counter*w,arm=r.arms[1];arm.shoulder.rotation.x+=.28*e;arm.shoulder.rotation.z+=.38*e;arm.elbow.rotation.x-=.60*e;arm.wrist.rotation.x+=.12*e;}
 return shape;
}
export function wardenKeySwing(group,r,shape,dt,baseX,baseY,baseZ){
 const d=rigData(r),k=r.keyPose;
 // The old gait pendulum remains the default. Only combat has additional
 // lag driven by the actual grip's movement, then a critically damped
 // return to gravity as the free hand supports/cleans the ring.
 r.chain.getWorldPosition(d.chainAnchor);group.worldToLocal(d.chainAnchor);
 const active=!!shape,stabilize=shape?.stabilize||0;
 if(dt>0&&d.chainReady)d.chainVelocity.subVectors(d.chainAnchor,d.lastAnchor).multiplyScalar(1/dt);
 else d.chainVelocity.set(0,0,0);
 d.lastAnchor.copy(d.chainAnchor);d.chainReady=true;
 const targetX=active?clamp(d.chainVelocity.z*.14,-1.0,1.0)*(1-stabilize):0;
 const targetZ=active?clamp(-d.chainVelocity.x*.14,-1.0,1.0)*(1-stabilize):0;
 // A bounded spring follows hand acceleration without frame-rate-dependent
 // explosions in large render deltas; the ring pivot remains socketed.
 const sub=Math.ceil(dt/.012)||1,h=dt/sub;
 for(let n=0;n<sub;n++){
   d.lagSpeed.x+=(95*(targetX-d.lag.x)-16*d.lagSpeed.x)*h;
   d.lagSpeed.z+=(95*(targetZ-d.lag.z)-16*d.lagSpeed.z)*h;
   d.lag.x=clamp(d.lag.x+d.lagSpeed.x*h,-1.10,1.10);
   d.lag.z=clamp(d.lag.z+d.lagSpeed.z*h,-1.10,1.10);
 }
 const shake=shape?.stage==="release"?Math.sin((1-shape.weight)*Math.PI*3)*.16:0;
 k.euler.set(mix(baseX,.09,stabilize)+d.lag.x+shake, mix(baseY,shape?.ringYaw??baseY,shape?.weight||0),mix(baseZ,-.12,stabilize)+d.lag.z);
 r.chain.parent.getWorldQuaternion(k.parent);group.getWorldQuaternion(k.root);
 k.swing.setFromEuler(k.euler);r.chain.quaternion.copy(k.parent.invert()).multiply(k.root).multiply(k.swing);
 // Individual keys hang on the same keyring; small lag is relative to the ring.
 if(active)r.keys.rotation.set(.12*d.lag.x,.08*d.lag.z+(shape?.stabilize||0)*.13*(shape?.stroke||0),.12*d.lag.z);
}
export function wardenWipeContact(r,shape){
 const d=rigData(r);
 if(!shape?.wipe||shape.wipe<.001)return;
 const w=shape.wipe,stroke=shape.stroke||0,index=shape.index||0;
 r.spine.updateWorldMatrix(true,true);
 // Wipe actual brass teeth, alternating the left/right half of the
 // hanging bundle. Fingertips contact a real surface and the palm faces
 // toward it; the second hand visibly cups and rubs rather than hovering.
 d.contact.set(index?.030:-.022,-.020-.122*stroke,.022);
 r.keys.localToWorld(d.contact);r.spine.worldToLocal(d.contact);
 d.wrist.copy(d.contact).add(set(d.normal,.123,.078,.055));
 d.direction.subVectors(d.contact,d.wrist).normalize();
 d.palm.set(0,0,-1);
 solveArm(r,d,1,d.wrist,d.direction,d.palm,d.normal.set(.66,-.74,.13),w);
 r.arms[1].fingers.rotation.x=mix(.09,shape.returning?.05:.32+.16*stroke,w);
 // Expose the target for geometry regression checks only, never snapshots.
 const check=r.recoveryIK??={contact:vec()};
 check.contact.copy(d.contact);
}

// A sparse stain baked onto the existing key vertices, not an extra mesh,
// texture, material or particle system. Only the actual key surfaces are
// tinted; each half is cleaned as the corresponding wipe passes over it.
function stainData(r){
 if(r.keyStain)return r.keyStain;
 const mesh=r.keys.children.find(o=>o.isMesh),g=mesh?.geometry,pos=g?.attributes.position,tint=g?.attributes.tint;
 if(!pos||!tint)return null;
 const base=new Float32Array(tint.array),groups=[[],[]],lengths=[.122,.157,.135,.112];
 const crimson=new T.Color(0x701b25).convertLinearToSRGB();
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   if(y>-.034||y<-.172)continue;
   let best=-1,nearest=Infinity;
   for(let j=0;j<4;j++){
     const l=lengths[j],k=(j-1.5)*.15,f=clamp(-y/l);
     if(-y>l+.014)continue;
     const shaftX=(j-1.5)*.019+Math.sin(k)*l*f,shaftZ=(j%2)*.012-.006;
     const diff=Math.hypot(x-shaftX,z-shaftZ);
     if(diff<nearest){nearest=diff;best=j;}
   }
   if(best<0||nearest>.031)continue;
   // Irregular thin, dark smears on the lower key shaft/teeth. Leave
   // enough underlying brass visible to read it as stain, not red keys.
   const grain=.5+.5*Math.sin(x*570+y*115+z*216);
   const cover=clamp(((-y-.034)/.064))*(.58+.37*grain);
   if(cover>.14)groups[best<2?0:1].push({i:i*3,cover});
 }
 return r.keyStain={tint,base,groups,crimson,last:[0,0]};
}
export function wardenKeyStain(r,shape){
 const cleaning=shape?.cleaning;
 if(cleaning===undefined&&(!r.keyStain||r.keyStain.last.every(x=>x===0)))return;
 const s=stainData(r);if(!s)return;
 const strengths=cleaning===undefined?[0,0]:[1-clamp(cleaning),1-clamp(cleaning-1)];
 let changed=false;
 for(let side=0;side<2;side++){
   const amount=strengths[side];
   if(Math.abs(amount-s.last[side])<.005&&amount!==0)continue;
   if(amount===s.last[side])continue;
   s.last[side]=amount;
   for(const {i,cover} of s.groups[side]){
     const f=amount*cover;
     s.tint.array[i]=mix(s.base[i],s.crimson.r,f);
     s.tint.array[i+1]=mix(s.base[i+1],s.crimson.g,f);
     s.tint.array[i+2]=mix(s.base[i+2],s.crimson.b,f);
   }
   changed=true;
 }
 if(changed)s.tint.needsUpdate=true;
}
