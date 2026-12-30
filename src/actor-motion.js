import {rescueFraction} from "./rescue.js";
import {DROP_SECONDS} from "./chase-plan.js";
import { hospitalHideVisual } from "./hospital-hide-motion.js";
// Visual-only host cues. They never delay actions, alter collision, or affect AI.
// Cues live on the shared players so guests see the same animation as the host.
export const lengths = {
  dormCable:.74, dormTurn:.7, dormArrange:.63, dormScan:.61,
  roomDoor:.61, roomLight:.46, toggle:.52, pickup:.48, collect:.48, fuse:.48, key:.48, note:.9, clue:.9, panel:.64,
  bell:.45, case:.68, radio:.55, fax:.55, water:.75, pump:.65, escape:.6,
  ward:.65, ravenDodge:.25,skill:.75, kairosArm:1.18, kairosRewind:.8, taskLink:.85,romanBuild:.8,pallet:DROP_SECONDS, guardDaze:.2, photo:.55, camera:.6, stopCamera:.45, hide:.4, leave:.45, drop:.45, injured:.65, caught:1.35,
};
export function animate(actor,kind) {
  const duration=lengths[kind];
  if(duration) actor.animation={kind,remaining:duration,duration};
}
export function tickAnimation(actor,dt) {
  if(!actor.animation)return;
  actor.animation.remaining=Math.max(0,actor.animation.remaining-dt);
  if(!actor.animation.remaining)actor.animation=null;
}
export function visualHuman(p,fear=0,questPose=p.questPose) {
  const a=p.animation;
  return {
    vault:p.vault,photoPoseTime:p.photoPoseTime,photoPosePhase:p.photoPosePhase,moving:p.motion||0, motionX:p.motionX,motionZ:p.motionZ,
    firstAidPose:p.firstAidPose,rescuing:p.rescuing!=null,repairing:!!p.repair,camera:p.camera!=null, running:!!p.running, yaw:p.yaw||0,pitch:p.pitch||0,
    action:a?.kind||"",actionProgress:a?1-a.remaining/a.duration:0,
    crouch:!!p.crouch,downed:!!p.downed,selfRescue:p.downed?.self?(Number.isFinite(p.downed.gestureStep)?p.downed.gestureStep/24:rescueFraction(p.downed)):null,hurt:p.downed?1:(a?.kind==="caught"||a?.kind==="injured")?a.remaining/a.duration:0,
    skill:!!p.power,taskLinkShock:Math.max(0,Number(p.taskLinkShock)||0),guardDaze:Math.max(0,p.guardDaze||0),photoAiming:!!p.photoAiming||a?.kind==="photo",photoFlash:a?.kind==="photo"&&a.remaining>a.duration-.12,hidden:!!p.hidden,light:!!p.light,fear,questPose,
    ...(p.hospitalHide?{shelter:hospitalHideVisual(p.hospitalHide)}:{}),
  };
}
