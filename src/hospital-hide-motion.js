import {MOVEMENT_SCALE} from "./movement-speeds.js";
// Pure host-clocked shelter pose. No input can supply any of these anchors.
export const hideDuration=(kind,phase)=>(({
 enter:kind==="shelf"?1.35:kind==="curtain"?.85:1.55,
 exit:kind==="shelf"?1.25:kind==="curtain"?.75:1.4,
})[phase]||0)/MOVEMENT_SCALE;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const phase=(t,a,b)=>smooth((t-a)/(b-a));
const lerp=(a,b,t)=>t<=0?a:t>=1?b:a+(b-a)*t;
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*clamp(t);
export function hospitalHideVisual(h){
  if(!h)return null;
  const enter=h.phase==="enter",exit=h.phase==="exit";
  const t=enter||exit?clamp(1-(h.remaining||0)/Math.max(.001,h.duration)):1;
  const low=["bed","car","ambulance","bench"].includes(h.kind);
  const open=h.kind==="shelf"?(enter?phase(t,.04,.23)*(1-phase(t,.77,1)):exit?phase(t,0,.18)*(1-phase(t,.72,1)):0):0;
  const go=enter?phase(t,.3,.91):exit?1-phase(t,.08,.73):1;
  const bend=enter?phase(t,.06,.38):exit?1-phase(t,.68,1):1;
  const crawl=low?(enter?phase(t,.19,.52):exit?1-phase(t,.48,.86):1):0;
  const approach=enter?phase(t,0,.28):1;
  const x0=lerp(h.entered?.x??h.exit.x,h.exit.x,approach),z0=lerp(h.entered?.z??h.exit.z,h.exit.z,approach);
  const yaw=enter?angle(h.enterYaw??h.yaw,h.yaw,phase(t,0,.33)):h.yaw;
  const eye=lerp(1.57,h.eye??.30,bend);
  // Poses and exact camera are deterministic on host and guest. The
  // server stays at the valid approach until concealment is complete.
  return {x:lerp(x0,h.x,go),z:lerp(z0,h.z,go),floor:h.floor,
    yaw,eye,bend,crawl,door:open,progress:t,
    slide:go,reach:h.kind==="shelf"?open:0,
    crawlCycle:Math.sin(t*Math.PI*4),kind:h.kind,phase:h.phase};
}
// Existing ward search is unchanged in the dorm. Only hospital searches
// carry duration; this is a pose envelope, never a new targeting rule.
export function hospitalInspect(search){
  if(!search?.duration)return 0;
  const t=clamp(1-search.remaining/search.duration);
  return phase(t,0,.24)*(1-phase(t,.70,1));
}
