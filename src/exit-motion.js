// Visual-only presentation of host-owned cumulative exit opening.
// No simulation, collisions, scoring, sounds or task authority live here.
import { sites } from "./dorm-plan.js";
import { hospitalPlan, F1, B, ROOF, pad } from "./hospital-plan.js";
export const EXIT_DURATION=50;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=v=>{const k=clamp(v);return k*k*(3-2*k);};
const span=(v,a,b)=>clamp((v-a)/(b-a));
export const exitProgress=(game,id)=>{
  const state=game?.exitOpenings?.[id]??game?.hospital?.exitOpenings?.[id]??game?.dorm?.exitOpenings?.[id];
  return state?clamp(state.open?1:(Number(state.elapsed)||0)/EXIT_DURATION):0;
};
export function exitChoreography(game,id){
  const p=exitProgress(game,id),hospital=!!game?.hospital;
  // Fault diagnosis, release obstruction, then swing / slide / lift. All
  // folds and positions depend on saved progress, never a local wall clock.
  if(hospital&&Number(id)===2)return {progress:p,leaf:p<.25?0:p<.5?.30*span(p,.25,.5):p<.75?.30+.30*span(p,.5,.75):.60+.40*span(p,.75,1),control:ease(span(p,0,.25)),obstacle:0};
  return {progress:p,leaf:ease(span(p,.75,1)),control:ease(span(p,0,.75)),obstacle:ease(span(p,.25,.75))};
}
const dormant={front:"ประตูหน้า",rear:"รั้วหลัง",fire:"หนีไฟ"};
export function exitActorPresentation(game,p){
  const e=p?.exitPose;
  if(!e||!Number.isFinite(e.elapsed)||p.hidden||p.downed||p.eliminated||p.transit||p.hospitalHide)return null;
  const id=e.id,hospital=!!game?.hospital;
  let target;
  if(hospital){
    const i=Number(id);
    if(i===3)target={x:pad.x,z:pad.z,floor:ROOF};
    else{const f=i===2?B:F1,prop=hospitalPlan(game.hospital,f)?.props.find(q=>q.kind==="exitControl"&&q.route===i);if(prop)target={...prop,floor:f};}
  }else target=sites[dormant[id]];
  if(!target||target.floor!==p.floor)return null;
  const dx=target.x-p.x,dz=target.z-p.z,range=Math.hypot(dx,dz);
  const yaw=range>.08?Math.atan2(dx,dz):Number.isFinite(p.yaw)?p.yaw+Math.PI:0;
  const progress=clamp(e.elapsed/EXIT_DURATION);
  return {type:"exit-opening",route:id,hospital,progress,phase:"working",yaw,
    contact:{x:0,y:1.16,z:range},near:range<=1.7};
}
const arm=(x,y,z,grip=.7,roll=0)=>({x,y,z,grip,roll});
export function sampleExitMotion(q){
  const p=clamp(q.progress||0),stage=Math.min(3,Math.floor(p*4));
  const age=p*EXIT_DURATION,phase=age*2*Math.PI*.82;
  // Repetitive effort is cyclical inside each of the four different stages.
  const beat=Math.sin(phase),push=.5+.5*Math.cos(phase),smooth=ease(Math.min(1,p*50/.4));
  const z=clamp(q.contact?.z??.6,.30,.58),r=q.route;
  let L=arm(-.18,1.09,z,.55,.15),R=arm(.16,1.12,z,.75,-.1),bend=.10,crouch=.04,prop=null,hand=1,turn=0,toolAim=null,flareAim=null,flareLit=null;
  if(!q.hospital&&r==="front"){
    // Wedge the hooked crowbar, lever with both hands, wrench at the
    // distorted bolt, then shove both leaves. The lever pivots in the hands.
    prop=stage===3?null:"crowbar";
    L=arm(-.13,1.14-.08*push,z-.02,.78,.18);
    R=arm(.14,1.04+.18*push,z-.04-.10*push,.84,-.22);
    bend=.13+.16*push;turn=.11*beat;crouch=.10;
    toolAim={x:-.025,y:1.16+.05*push,z:z+.52};
    if(stage===0){R=arm(.14,1.17,z-.07,.83,-.09);L=arm(-.11,1.14,z,.58,.17);bend=.07;}
    if(stage===3){L=arm(-.24,1.14,z,.20);R=arm(.24,1.14,z,.20);bend=.14+.12*push;}
  }else if(!q.hospital&&r==="rear"){
    // Bolt-cutter placement, repeated squeezing, final hard squeeze,
    // discard the broken chain and push the fence gate open.
    prop=stage===3?null:"bolt-cutter";hand=1;
    const spacing=stage===0?.20:.08+.11*(1-push);
    L=arm(-spacing,1.02,z-.06,.84,.12);R=arm(spacing,1.02,z-.06,.84,-.12);
    bend=.22+.12*push;crouch=.13;
    toolAim={x:0,y:1.15,z:z+.48};
    if(stage===3){L=arm(-.20,1.17,z,.24);R=arm(.20,1.17,z,.24);bend=.14;crouch=.03;}
  }else if(!q.hospital&&r==="fire"){
    // Unscrew/fold the protective cover, rotate a rustbound wheel,
    // then release the latch and push.
    prop=stage===0?"tool":null;
    const a=.85*Math.sin(phase),cos=Math.cos(a),sin=Math.sin(a);
    L=arm(-.18*cos,1.28-.18*sin,z,.77,.20*sin);
    R=arm(.18*cos,1.28+.18*sin,z,.77,-.20*sin);turn=.09*sin;
    toolAim={x:.09,y:1.33,z:z+.12};bend=.13;
    if(stage===0){R=arm(.10,1.23+.05*beat,z-.04,.80,-.25);L=arm(-.25,1.17,z,.40);}
    if(stage===3){L=arm(-.19,1.14,z,.24);R=arm(.19,1.14,z,.24);bend=.15;}
  }else if(q.hospital&&Number(r)===0){
    // Keycard retry, keypad sequence, reset switch, accepted final swipe.
    prop=stage===0||stage===3?"keycard":null;hand=1;
    const tap=push*.10;
    L=arm(-.20,1.10,z-.12,.22,.12);R=arm(.06+.06*beat,1.24+.035*beat,z-.10+tap,.15,-.32);
    bend=.08;
    if(prop){R=arm(.12,1.28,z-.11+tap,.61,-.10);toolAim={x:.13,y:1.30,z:z+.10};}
    if(stage===2){R=arm(.12,1.06-.18*push,z-.04,.82,-.25);bend=.17;}
  }else if(q.hospital&&Number(r)===1){
    // Foot brake and low grip, pull wheeled bed, shoulder-height push,
    // finish the mechanical latch with a braced hand.
    if(stage===0){L=arm(-.20,1.04,z-.08,.60);R=arm(.12,.56+.055*beat,z-.09,.72,-.18);crouch=.20;bend=.31;}
    else if(stage===1){L=arm(-.24,1.03,z-.03-.13*push,.83);R=arm(.24,1.03,z-.03-.13*push,.83);bend=.26+.09*push;crouch=.11;}
    else if(stage===2){L=arm(-.21,1.19,z,.19);R=arm(.21,1.19,z,.19);bend=.17+.10*push;crouch=.055;}
    else{L=arm(-.24,1.19,z,.22);R=arm(.09,1.05-.15*push,z-.04,.80,-.22);bend=.16;}
  }else if(q.hospital&&Number(r)===2){
    // Alternating hand-over-hand chain pulls, never show a detached rope.
    if(stage===0){L=arm(-.20,1.12,z,.63);R=arm(.13,1.06-.18*push,z-.03,.80,-.25);bend=.15;}
    else{L=arm(-.105,1.18+.34*beat,z-.04,.84,.10);R=arm(.105,1.18-.34*beat,z-.04,.84,-.10);bend=.18+.10*push;turn=.025*beat;crouch=.09;}
  }else if(q.hospital&&Number(r)===3){
    // Tune, speak into the handset, confirm coordinates, then ignite the
    // raised signal flare before the aircraft finishes touchdown.
    if(stage<3){prop="radio";hand=-1;L=arm(-.12,stage===0?1.32:1.51,.27,.84,.50);
      R=arm(.05+.04*beat,stage===0?1.28:1.35,.32,.25,-.30);bend=.035;}
    else{prop="flare";R=arm(.16,1.44+.19*push,.35,.84,-.15);L=arm(-.04,1.40,.35,.51,.20);
      bend=.025;flareAim={x:.18,y:2.15,z:.40};flareLit=p>.79;}
  }
  return {amount:smooth,L,R,bend,crouch,prop,hand,two:true,turn,ready:false,p,contact:q.near!==false,...(toolAim?{toolAim}:{}),...(flareAim?{flareAim,flareLit}:{})};
}
