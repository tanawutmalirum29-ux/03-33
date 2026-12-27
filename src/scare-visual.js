// Cinematic presentation only. Existing articulated combat poses do the
// weapon work; the final close-up tracks the actual animated face, not a
// guessed waist height. No sideways camera shake and no new gameplay hit.
import * as T from "three";
import { poseGhost } from "./ghost-models.js";
import { GHOST_ATTACKS } from "./ghost-combat.js";
import { IMPACT_SECONDS } from "./impact.js";

const clamp=T.MathUtils.clamp;
const ramp=(x,a,b)=>{const q=clamp((x-a)/(b-a),0,1);return q*q*(3-2*q);};
const profiles={
 warden:{wind:.24,contact:.43,tilt:.045,lean:.23,close:.68,lookY:.006,lookZ:.103},
 doll:{wind:.34,contact:.49,tilt:-.22,lean:.095,close:.61,lookY:.008,lookZ:.103},
 cursedDoll:{wind:.30,contact:.48,tilt:.13,lean:.07,close:.51,lookY:.025,lookZ:.127},
 blackout:{wind:.19,contact:.39,tilt:.10,lean:.12,close:.52,lookY:.006,lookZ:.123},
};
const face=new T.Vector3(),headFocus=new T.Vector3();
export function scareMotion(type,time,local){
 const p=profiles[type]||profiles.warden,r=GHOST_ATTACKS[type]||GHOST_ATTACKS.warden;
 const u=clamp(time/(local?IMPACT_SECONDS:1.52),0,1);
 const wind=ramp(u,0,p.wind),strike=ramp(u,p.wind,p.contact);
 const lunge=ramp(u,p.wind*.57,p.contact+.16);
 // Wind-up, the real swing/jab/claw path, and a short follow-through.
 // The held close-up is one deliberate motion, not a looping oscillation.
 let attack;
 if(u<p.wind)attack={phase:"windup",remaining:r.windup*(1-(local?.26:0)-(1-(local?.26:0))*wind)};
 else if(u<p.contact)attack={phase:"strike",remaining:r.strike*(1-strike)};
 else attack={phase:"recovery",outcome:"hit",duration:3.15,remaining:3.15-Math.min(.41,.41*ramp(u,p.contact,.94)),strikeElapsed:r.strike};
 return {u,lunge,lean:p.lean*ramp(u,p.contact,.85),roll:p.tilt*ramp(u,p.contact-.07,.76),
   advance:p.close*lunge,attack,fov:58-(type==="blackout"?8:14)*ramp(u,p.wind,p.contact+.20)};
}
export function poseScare(root,model,camera,frame){
 const r=model.userData.rig,type=r.type,p=profiles[type]||profiles.warden;
 const local=frame.action==="localImpact",move=scareMotion(type,frame.elapsed,local);
 const base=camera.position.y-frame.lens[1];
 const [x,,z]=frame.lens,angle=frame.angle,far=frame.far??Math.hypot(frame.point.x-x,frame.point.z-z);
 const near=frame.near??Math.max(.65,far-.48);
 const dirX=Math.sin(angle),dirZ=Math.cos(angle);
 const dist=Math.max(near,far-move.advance);
 root.position.set(x+dirX*dist,base+frame.ghostY,z+dirZ*dist);
 root.rotation.set(0,angle+Math.PI,0);
 poseGhost(model,{type,scare:true,active:true,delay:0,frozen:false,stun:0,attack:move.attack,moving:0,modelYaw:root.rotation.y},1/60,frame.elapsed);
 // Lean in after contact and turn the face to the victim. Per-type head
 // tilt gives the doll a broken-neck stare, not a camera roll.
 r.spine.rotation.x+=move.lean;
 root.updateMatrixWorld(true);
 r.head.lookAt(camera.position);
 r.head.rotateZ(move.roll);
 root.updateMatrixWorld(true);
 face.set(0,p.lookY,p.lookZ);
 r.head.localToWorld(face);
 // A large model's animated head or sleeve can come close to the lens:
 // stay on the verified ray and back up the actor rather than clip into it.
 const depth=face.distanceTo(camera.position);
 if(depth<.49&&far>dist){
   const back=Math.min(far-dist,.49-depth);
   root.position.x+=dirX*back;root.position.z+=dirZ*back;
   root.updateMatrixWorld(true);
   r.head.lookAt(camera.position);r.head.rotateZ(move.roll);
   root.updateMatrixWorld(true);face.set(0,p.lookY,p.lookZ);r.head.localToWorld(face);
 }
 // Center the eyes and keep a little more upper torso in frame. Aim only;
 // the camera remains at the victim's position and never rolls or jitters.
 headFocus.copy(face);headFocus.y-=.035*(1-move.lunge);
 camera.lookAt(headFocus);
 camera.fov=move.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 return face;
}
