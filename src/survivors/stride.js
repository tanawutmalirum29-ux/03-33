import {HUMAN_WALK,HUMAN_FAST_GAIT} from "../movement-speeds.js";

// Walk and run distances per full stride and the character's arm swing.
// Keep the shutter clock and live model on the same distance scale.
const profiles={
  novice:[1.24,2.30,.40],runner:[1.43,2.52,.57],medic:[1.31,2.30,.46],
  blind:[1.20,2.15,.34],guard:[1.40,2.44,.51],electrician:[1.39,2.43,.49],
  journalist:[1.32,2.31,.46],psychologist:[1.30,2.31,.44],
  magician:[1.36,2.37,.46],engineer:[1.35,2.37,.46],roman:[1.38,2.40,.49],kairos:[1.42,2.46,.42],raven:[1.38,2.43,.46]
};

export const armSwing=job=>(profiles[job]||profiles.medic)[2];
// A brisk base stride blends into a full escape without an input mode.
export function gaitIntensity(speed,running,crouch){
  if(crouch)return 0;
  const u=Math.max(0,Math.min(1,(speed-1.25)/(HUMAN_FAST_GAIT-1.25)));
  return Math.max(running?Math.min(1,speed/HUMAN_FAST_GAIT):0,u*u*(3-2*u));
}
export function strideLength(job,speed,run,sneak,down,lateral){
  const [walk,fast]=profiles[job]||profiles.medic;
  const normal=.78+(walk*1.17-.78)*Math.min(1,speed/HUMAN_WALK);
  let length=normal+(fast*1.24-normal)*run;
  length+=(.93-length)*sneak;
  length+=(.68-length)*down;
  return length*(1-.19*Math.abs(lateral));
}
export function photoStride(p){
  const speed=p.motion||0;
  const side=speed>0?((p.motionX||0)*Math.cos(p.yaw||0)-(p.motionZ||0)*Math.sin(p.yaw||0))/speed:0;
  const run=gaitIntensity(speed,p.running,p.crouch);
  return strideLength(p.job,speed,run,+!!p.crouch,+!!p.downed,Math.min(1,Math.abs(side)));
}
