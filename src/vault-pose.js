import {vaultProgress} from "./roman-wall-geometry.js";
// Generic pose over the normal rig. All roles use this same traversal action
// (host owns the time), so authored map vault points can reuse it later.
const mix=(a,b,w)=>a+(b-a)*w;
const blend=(node,axis,value,weight)=>{if(node?.rotation)node.rotation[axis]=mix(node.rotation[axis],value,weight);};
export function poseVault(r,state){
 if(!r||!state?.vault)return;
 const t=vaultProgress(state),arc=Math.sin(Math.PI*t),w=Math.min(1,t*8,(1-t)*8);
 blend(r.spine,"x",.62,w);blend(r.head,"x",-.27,w);
 const arms=r.limbs||r.arms||[];
 arms.forEach((a,i)=>{blend(a.upper||a.shoulder,"x",-1.25+.28*Math.sin(t*Math.PI*2+i*.55),w);blend(a.elbow,"x",-.74,w);blend(a.upper||a.shoulder,"z",(a.side||1)*.16,w);});
 const legs=r.limbs||r.legs||[];
 legs.forEach((l,i)=>{const lead=i===0?1:-1;blend(l.thigh||l.hip,"x",-.84*arc+lead*.56*Math.sin(t*Math.PI*2),w);blend(l.knee,"x",1.42*arc,w);blend(l.ankle||l.foot,"x",-.37*arc,w);});
}
export function poseWallBreak(r,state){
 if(!r||!state?.breakWall)return;
 const t=1-state.breakWall.remaining/state.breakWall.duration,stroke=Math.sin(t*Math.PI*6);
 blend(r.spine,"x",.30+.15*stroke,1);
 (r.arms||r.limbs||[]).forEach((a,i)=>{blend(a.upper||a.shoulder,"x",-1.24+.65*stroke,i===0?1:.9);blend(a.elbow,"x",-.75-.34*stroke,1);});
}
