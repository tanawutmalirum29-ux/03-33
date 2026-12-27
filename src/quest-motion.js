import {exitActorPresentation,sampleExitMotion,exitProgress,exitChoreography} from "./exit-motion.js";
import {basementControlOffset} from "./hospital-basement.js";
// Visual-only quest choreography. The host supplies progress and the public
// station position; no puzzle answers or task state are read here.
import { hospitalPlan, devicePose, pad, ROOF } from "./hospital-plan.js";
import { roomsOn, panel, radio } from "./floor.js";
const PI=Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const TYPES=new Set(["fuse","wires","bell","cctv","documents","safe","generator","radio","valve","computer","move","mechanism","flare","pickup"]);
// Public checkpoint categories never include the selected answer or puzzle
// nonce. Only the hospital rig interprets this presentation field.
const hospitalMotions=new Set(["plumbing","drawer","pressure","direction","fuse-slot","lock","switch","wire","bell","camera","camera-marker","stamp","file","keypad","lever","frequency","valve","confirm"]);
export function hospitalWorkPhase(q){
  if(!q||!hospitalMotions.has(q.motion))return null;
  const local=clamp((q.progress||0)*Math.max(1,q.steps||1)-(q.stage||0));
  return {motion:q.motion,fraction:local,working:q.phase==="working"};
}
// Smooth the discrete host work pulses locally, never predict beyond a
// confirmed checkpoint. Switching stations or cancelling drops old motion.
export function followQuestPose(previous,q,dt){
  if(!previous||!q?.hospital||!q.motion||q.phase!=="working"||!(dt>0)||
    previous?.stage!==q.stage||previous.motion!==q.motion||previous.type!==q.type||
    previous.x!==q.x||previous.z!==q.z||previous.floor!==q.floor||previous.progress>=q.progress)return q;
  const alpha=1-Math.exp(-18*dt);
  return {...q,progress:previous.progress+(q.progress-previous.progress)*alpha};
}
export const helicopterLanding={x:pad.x-3.2,z:pad.z,y:.0,floor:ROOF};
export const helicopterSequence=Object.freeze({approachEnd:.24,climbEnd:.40,settled:.48,closed:.60,turned:.76});
const mix=(a,b,t)=>a+(b-a)*t;
const lerpAngle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
// Visual-only path: start at the actual winning actor, climb onto the
// .3325m platform, step onto the .67m cabin floor and remain inside until
// the sliding door has completely closed. No actor state is changed.
export function hospitalBoardingPose(actor,progress){
  if(!actor||actor.floor!==ROOF||![actor.x,actor.z,progress].every(Number.isFinite))return null;
  const p=clamp(progress),s=helicopterSequence,start={x:actor.x,z:actor.z};
  const approach={x:helicopterLanding.x+1.77,z:pad.z},step={x:helicopterLanding.x+1.26,z:pad.z},inside={x:helicopterLanding.x+.12,z:pad.z};
  const a=ease(p/s.approachEnd),b=ease((p-s.approachEnd)/(.32-s.approachEnd)),c=ease((p-.35)/(s.climbEnd-.35)),rise=ease((p-.32)/.035),d=ease((p-s.climbEnd)/(s.settled-s.climbEnd));
  const initialYaw=Math.hypot(approach.x-start.x,approach.z-start.z)>.05?Math.atan2(approach.x-start.x,approach.z-start.z):-PI/2;
  return {x:mix(start.x,approach.x,a)+(step.x-approach.x)*b+(inside.x-step.x)*c,z:mix(start.z,approach.z,a),
    y:.3325*b+.3375*rise,yaw:lerpAngle(initialYaw,-PI/2,ease((p-.16)/.10)),
    moving:p<s.climbEnd?1:0,crouch:p>.27,duck:ease((p-.27)/.07),settled:d,visible:p<s.closed};
}
// One authoritative clock drives approach and touchdown. Departure can
// only be requested by the renderer's explicit post-victory shot.
export function hospitalAircraftPose(h,boarding=null){
  const modern=h?.exitOpenings!=null;
  const at=h?.routeReadyAt?.[3];
  const progress=modern?exitProgress(h,3):null;
  if(modern?progress<.75:!Number.isFinite(at))return null;
  const elapsed=modern?clamp((progress-.75)*48,0,12):clamp(12-(at-(h.liftClock||0)),0,12),a=elapsed/12;
  const s=helicopterSequence,land=helicopterLanding;
  const flight=1-ease(a/.68),descent=1-ease((a-.34)/.54);
  const ready=a>=1,post=ready&&Number.isFinite(boarding)?clamp(boarding):null;
  const lift=post==null?0:ease((post-s.closed)/(s.turned-s.closed));
  const away=post==null?0:ease((post-s.turned)/(1-s.turned));
  return {elapsed,arrival:a,landed:a>=.88,x:land.x+flight*23-away*23,y:land.y+descent*14+lift*4.8+away*11,
    z:land.z-flight*31-away*38,yaw:-.64*flight-2.59*lift,door:post==null?ease((a-.88)/.12):1-ease((post-s.settled)/(s.closed-s.settled)),
    boarding:post,departing:post!=null&&post>=s.closed};
}
// A finite host timestamp is the only trigger for a launched signal.
// After the ordinary countdown, the glow/smoke expires instead of hanging
// forever in a paused or late-boarding world state.
export function hospitalFlarePose(h,boarding=null){
  const modern=h?.exitOpenings!=null,at=h?.routeReadyAt?.[3],p=modern?exitProgress(h,3):null;
  if(modern?p<.75:!Number.isFinite(at))return null;
  // Progress is frozen on interruption, yet the already-ignited physical
  // signal continues burning using the actual host clock after completion.
  const age=(modern?(p-.75)*50+(p>=1&&Number.isFinite(at)?Math.max(0,(h.liftClock||0)-at):0):Math.max(0,12-(at-(h.liftClock||0))))+(Number.isFinite(boarding)?clamp(boarding)*6:0);
  if(age>18)return null;
  const x=pad.x+.25+age*.14,z=pad.z-.25-age*.09;
  const y=1.55+5.1*ease(age/1.7)-Math.max(0,age-1.7)*.28;
  const glow=1-ease((age-10)/4),smoke=1-ease((age-13)/5);
  return {x,y:Math.max(.6,y),z,age,glow,smoke};
}
// The motor starts after the relay delay. The sound and steel leaf share
// this host-clocked fraction. Stale timestamps alone cannot open the bay.
export function parkingShutter(h,wait,index=2){
  if(h?.exitOpenings!=null)return exitChoreography({hospital:h},index).leaf;
  const at=h?.routeReadyAt?.[index];
  if(!Number.isFinite(at)||!h.routes?.includes(index))return 0;
  return ease(1-(at-h.liftClock)/(.82*wait));
}
const height={fuse:1.35,wires:1.25,bell:1.22,cctv:1.12,documents:1.05,safe:1.18,generator:1.30,radio:1.22,valve:1.40,computer:1.10,move:1.02,mechanism:1.18,flare:1.25,pickup:.94};
export function questPresentation(game,p){
  if(p?.exitPose)return exitActorPresentation(game,p);
  const q=p?.questPose;
  if(!q||!TYPES.has(q.type)||!Number.isFinite(q.progress)||!Number.isFinite(q.x)||!Number.isFinite(q.z)||q.floor!==p.floor||p.hidden||p.downed||p.eliminated||p.transit||p.hospitalHide)return null;
  const target={x:q.x,z:q.z,y:Number.isFinite(q.y)?q.y:height[q.type]};
  // A hospital task station is a walkable stand point, not the physical
  // counter. Use the authored front edge of the corresponding prop.
  const plan=game?.hospital&&hospitalPlan(game.hospital,p.floor);
  let fascia=null;
  if(plan){
    // Move tasks use the real cart pose and the nearest point on its
    // aisle-facing continuous rail. Never pretend it has moved pre-commit.
    const cart=q.type==="move"&&plan.devices.filter(d=>d.kind==="push").sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z))[0];
    if(cart){
      const at=devicePose(cart,game.hospital);
      target.x=clamp(p.x,at.x-.63,at.x+.63);target.z=at.z-at.d/2-.033;target.y=1.04;
    }
    const exit=q.type==="mechanism"&&plan.props.find(a=>a.kind==="exitControl"&&Math.hypot(a.x-q.x,a.z-q.z)<1.05);
    if(exit){target.x=exit.x+(exit.route===1?.24:0);target.z=exit.z-(exit.route===1?0:.24);target.y=1.17;}
    const bell=q.type==="bell"&&plan.rooms.find(r=>r.bedsideBell&&Math.hypot(r.bedsideBell.station.x-q.x,r.bedsideBell.station.z-q.z)<.22)?.bedsideBell;
    if(bell)Object.assign(target,bell.contact);
    const room=!bell&&plan.rooms.find(r=>Math.hypot(r.station.x-q.x,r.station.z-q.z)<.22);
    const prop=room&&plan.props.find(a=>a.kind==="station"&&a.roomName===room.name&&Math.abs(a.x-room.x)<room.w*.5&&Math.abs(a.z-room.z)<room.d*.5);
    if(prop?.contacts?.[q.type]){
      Object.assign(target,prop.contacts[q.type]);
      fascia={dir:room.dir};
    }
    else if(prop){
      target.x=prop.x+basementControlOffset(prop,q.type);target.z=prop.z-room.dir*(prop.d*.5+.045);
      if(!Number.isFinite(q.y)){
        target.y=room.style==="power"?1.36:room.style==="lobby"?1.17:1.055;
        if(q.type==="bell")target.y=1.17;
        if(q.type==="safe")target.y=1.16;
        if(q.type==="fuse")target.y=1.39;
        if(q.type==="wires")target.y=room.style==="power"?1.39:1.15;
        if(q.type==="valve")target.y=1.35;
        if(q.type==="mechanism")target.y=1.26;
        if(q.type==="cctv"||q.type==="computer")target.y=room.style==="power"?1.19:1.075;
        if(q.type==="generator")target.y=1.30;
        const stage=hospitalWorkPhase(q)?.motion;
        if(stage==="drawer"&&(q.type==="fuse"||q.type==="wires"))target.y=room.style==="power"?1.49:1.26;
        if(q.type==="pickup"&&stage==="drawer")target.y=room.style==="power"?1.37:1.11;
        if(q.type==="safe"&&stage==="keypad"){target.x+=.10;target.y=1.15;}
        if(q.type==="mechanism")target.x=prop.x+.23;
      }
    }
  }else{
    const room=roomsOn(p.floor).find(r=>Math.hypot(r.x-q.x,r.z-q.z)<.35);
    if(room){
      target.x=room.x-room.side*(q.type==="valve"?.37:q.type==="bell"?.29:.58);
      if(!Number.isFinite(q.y))target.y=q.type==="valve"?1.40:q.type==="bell"?1.22:q.type==="pickup"?.72:height[q.type];
    }else if(Math.hypot(q.x-panel.x,q.z-panel.z)<.7){target.x=panel.x;target.z=panel.z+.54;}
    else if(Math.hypot(q.x-radio.x,q.z-radio.z)<.7){target.x=radio.x;target.z=radio.z-.51;}
  }
  const dx=target.x-p.x,dz=target.z-p.z,range=Math.hypot(dx,dz);
  // Match the actual model's +Z facing convention. Portable work does not
  // magically extend arms across a room, or shift the authoritative actor.
  const yaw=range>.12?Math.atan2(dx,dz):Number.isFinite(q.yaw)?q.yaw:(p.yaw||0)+PI;
  return {...q,hospital:!!plan,...(fascia?{fascia}:{}),progress:clamp(q.progress),yaw,contact:{x:0,y:target.y,z:range},near:range<=.77};
}
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const arm=(x,y,z,grip=.4,roll=0)=>({x,y,z,grip,roll});
export function sampleQuestMotion(q){
  if(q?.type==="exit-opening")return sampleExitMotion(q);
  if(!q||!TYPES.has(q.type))return null;
  const p=clamp(Number(q.progress)||0),ready=q.phase==="ready",enter=ready?1:ease(p/.14),finish=q.phase==="working"?1-ease((p-.92)/.08)*.15:1;
  let amount=enter*finish;const phase=p*2*PI,cycle=2*phase,pulse=(1-Math.cos(cycle))*.5;
  const contact=q.contact||{x:0,y:height[q.type],z:.5},near=q.near!==false;
  const z=near?Math.max(.26,contact.z-.065):.34,y=near?contact.y:1.13;
  let L=arm(-.24,1.06,.22,.2),R=arm(.22,1.10,.29,.35),bend=.12,crouch=.04,prop=null,hand=1,two=false,turn=0,toolAim=null,flareAim=null,flareLit=null;
  switch(q.type){
    case "fuse":two=true;prop="fuse";L=arm(-.15,y-.08,z-.10,.24,.2);R=arm(.12,y-.035,z-.04-.055*(1-pulse),.85,-.18);bend=.15;break;
    case "wires":two=true;prop="wire";L=arm(-.12,y-.05,z-.065,.72,.30);R=arm(.06+.045*Math.sin(cycle),y+.025*Math.cos(cycle),z-.06,.83,-.40+.4*Math.sin(cycle));bend=.18;break;
    case "bell":R=arm(.055+.07*Math.sin(cycle),y+.015,z-.025-.06*(1-pulse),.10,-.35);L=arm(-.24,1.01,.12,.18);bend=.09;break;
    case "cctv":case "computer":two=true;L=arm(-.15,y+.025+.023*Math.sin(cycle),z-.04,.12,.12);R=arm(.13,y+.025+.024*Math.sin(cycle+PI),z-.04,.14,-.13);bend=.19;break;
    case "documents":two=true;prop="clipboard";hand=-1;L=arm(-.16,1.18,.30,.72,.52);R=arm(.04+.075*pulse,1.19+.025*Math.sin(phase),.35,.24,-.56);bend=.12;break;
    case "safe":two=true;prop=near?null:"tool";L=arm(-.17,y-.08,z-.075,.40,.15);R=arm(.13+.068*Math.cos(phase),y+.06*Math.sin(phase),z-.045,.80,phase*.35);turn=.06*Math.sin(phase);bend=.16;break;
    case "generator":two=true;prop="tool";L=arm(-.20,y-.18,z-.055,.55,.28);R=arm(.19,y-.16+.11*Math.sin(cycle),z-.065-.07*pulse,.83,-.35);bend=.24;crouch=.09;break;
    case "radio":two=true;prop="radio";hand=-1;L=arm(-.12,1.39,.28,.84,.58);R=arm(.04+.04*Math.sin(cycle),1.25,.29,.32,-.40);bend=.075;break;
    case "valve":{two=true;prop=near?null:"tool";const arc=.83*Math.sin(phase),s=Math.sin(arc),c=Math.cos(arc);L=arm(-.18*c,y-.16*s,z-.06,.76,.42*s);R=arm(.18*c,y+.16*s,z-.06,.76,-.42*s);bend=.16;turn=.09*s;break;}
    case "move":two=true;L=arm(-.20,y+.075,z-.07,.13,0);R=arm(.20,y+.075,z-.07,.13,0);bend=.26;crouch=.10;break;
    case "mechanism":two=true;L=arm(-.24,y-.13,z-.09,.35,.18);R=arm(.12,y-.16*pulse,z-.065,.80,-.28);bend=.17;break;
    case "flare":prop="flare";R=arm(.17,1.38+.08*enter,.28,.85,-.13);L=arm(-.08,1.24,.30,.54,.35);two=true;bend=.035;break;
    case "pickup":prop="pickup";R=arm(.13,near?Math.max(.56,y+.07):.78,near?z-.08:.34,.76,-.10);L=arm(-.25,.96,.20,.24);bend=.31;crouch=.18;break;
  }
  // The same rig reaches different real surfaces as the host advances its
  // checkpoint. This layer is deliberately absent on the legacy dorm map.
  const stage=q.hospital&&hospitalWorkPhase(q);
  if(stage&&near){
    amount=Math.max(amount,ease(stage.fraction/.22));
    const a=stage.fraction,w=stage.working,beat=w?Math.sin(a*Math.PI*4):0,press=w?Math.sin(a*Math.PI):0;
    // Finger, wrist and shoulder each have a distinct contact phase.
    const push=w?ease(a/.35)*(1-ease((a-.65)/.35)):0;
    const touch=w?Math.pow(Math.sin(PI*a),4):0;
    if(q.type==="valve"){
      const angle=w?.8*Math.sin(a*2*PI):0;
      const dx=.18*Math.cos(angle),dy=.18*Math.sin(angle);
      L=arm(-dx,y-dy,z-.03,.69+push*.15,.42*angle);
      R=arm(dx,y+dy,z-.03,.69+push*.15,-.42*angle);
      turn=.12*angle;bend=.12+.045*push;
    }else if(stage.motion==="lever"&&q.type!=="move"){
      prop=null;two=true;
      L=arm(-.17,y-.02,z-.06,.44,.17);
      R=arm(.11,y+.088-.19*push,z-.045-.07*push,.4+.46*push,-.26+.35*push);
      bend=.11+.083*push;turn=.052*push;
    }else if(stage.motion==="stamp"&&q.type!=="cctv"){
      prop="clipboard";hand=-1;two=true;
      L=arm(-.15,1.18,.31,.72,.50);
      R=arm(.025,1.32-.112*touch,.37,.6,-.45);
      bend=.075+.054*touch;
    }else if(stage.motion==="drawer"){
      prop=null;two=true;L=arm(-.15,y+.06,z-.035,.60,.05);R=arm(.15,y+.11+.10*press,z-.035,.60,-.05);bend=.10;crouch=.015;
    }else if(q.type==="fuse"&&["direction","fuse-slot"].includes(stage.motion)){
      prop="fuse";hand=1;L=arm(-.15,y-.01,z-.025,.35,.22);R=arm(.02,y+.04,z-.03-.05*(1-press),.81,.20*beat);bend=.08;
    }else if(stage.motion==="wire"&&(q.type==="generator"||q.type==="wires")){
      prop="wire";hand=1;L=arm(-.13,y+.02,z-.015,.73,.35);R=arm(.04,y+.055,z-.025,.78,.25*beat);bend=.12;crouch=.01;
    }else if(q.type==="bell"){
      // Real hand rather than a raised fist; reach across, then press.
      prop=null;R=arm(.045+.012*beat,y+.12-.05*touch,z-.012-.045*(1-push),.07+.08*touch,-.43);bend=.02;crouch=.02;
    }else if((q.type==="safe"||q.type==="computer")&&stage.motion==="keypad"){
      prop=null;L=arm(-.22,y-.13,z-.14,.21,.1);R=arm(.04+.035*beat,y+.10-.028*touch,z-.072+.052*touch,.075,-.42);bend=.08;
    }else if(q.type==="generator"&&stage.motion==="pressure"){
      prop="tool";hand=1;L=arm(-.16,y+.015,z-.045,.24,.15);R=arm(.16,y-.055,Math.max(.25,z-.12),.83,.25*beat);toolAim={x:.20,y:1.22,z:contact.z+.07};bend=.065;crouch=.01;
    }else if(q.type==="documents"&&stage.motion==="file"){
      prop="clipboard";hand=-1;L=arm(-.15,1.20,.31,.72,.50);R=arm(.02+.12*press,1.26+.055*press,.38,.16,-.4);bend=.06;
    }else if(q.type==="move"){
      prop=null;two=true;crouch=.035;bend=.12;
      if(stage.motion==="lever"||stage.motion==="lock"){
        R=arm(.18,.56,z-.025,.65,-.30);L=arm(-.18,y+.025,z-.025,.65,.02);crouch=.18;bend=.36;
      }else{L=arm(-.15,y+.07,z-.025,.62,.07);R=arm(.15,y+.07,z-.025,.62,-.07);}
    }else if(q.type==="radio"){
      // Tune with the spare hand; raise the handset toward the mouth
      // during actual send/confirm stages rather than holding it at hip.
      const sending=["switch","confirm"].includes(stage.motion),raise=sending?.13*press:0;
      prop="radio";hand=-1;two=true;L=arm(-.12,1.40+raise,.27,.84,.45);
      R=arm(sending?-.02:.045,1.34+.04*beat+raise,.30,sending?.12:.40,-.38);bend=.025;
    }else if(q.type==="flare"){
      const ignite=stage.motion==="switch"&&w;
      prop="flare";hand=1;two=true;R=arm(.16,1.41+.12*press,.31,.85,-.13);
      L=arm(-.035,ignite?1.39:1.32,.32,.57,.25);bend=.02;
      flareAim={x:.18,y:2.20,z:.38};flareLit=ignite&&a>=.68;
    }else if(["switch","lock","confirm"].includes(stage.motion)&&["fuse","wires","generator","mechanism","cctv","computer"].includes(q.type)){
      prop=null;R=arm(.04,y+.09,z-.015-.04*(1-press),.08,-.40);L=arm(-.24,y-.15,z-.14,.19,.1);bend=.065;crouch=.01;
    }
  }
  // A split RF station has two differently offset controls. Transform
  // grips in the plane of its fascia into the actor's local frame so both
  // hands follow the wheel even when the operator is off centre.
  if(near&&q.fascia){
    const v=stage?.fraction??p,angle=stage?.working?.8*Math.sin(2*PI*v):0;
    const grip=(u,h,curl=.64)=>{
      const dx=u*q.fascia.dir,dz=-.027*q.fascia.dir;
      return arm(dx*Math.cos(q.yaw)-dz*Math.sin(q.yaw),y+h,
        contact.z+dx*Math.sin(q.yaw)+dz*Math.cos(q.yaw),curl,angle*.36);
    };
    if(q.type==="valve"){
      const dx=.195*Math.cos(angle),dy=q.fascia.dir*.195*Math.sin(angle);
      L=grip(-dx,-dy);R=grip(dx,dy);prop=null;
    }else if(q.type==="radio"){
      R=grip(0,stage?.motion==="frequency"?0:.045,.34);
    }else if(q.type==="computer"){
      L=grip(-.112,-.035,.14);R=grip(.092,.04,.12);
    }else if(q.type==="safe"){
      R=grip(0,stage?.motion==="keypad"?.083:-.084,.23);
    }else if(["generator","wires"].includes(q.type)){
      if(stage?.motion==="wire"){L=grip(-.158,.02);R=grip(.158,.02);}
      else if(stage?.motion!=="pressure")R=grip(0,.085,.18);
    }
  }
  return {amount,L,R,bend,crouch,prop,hand,two,turn,ready,p,contact:near,...(toolAim?{toolAim}:{}),...(q.hospital&&q.type==="flare"?{flareAim:flareAim||{x:.18,y:2.0,z:.38},flareLit:!!flareLit}:{})};
}
// Crossing discrete, host-observed progress bands creates one cue, never a
// per-frame loop or an invented success. Stage changes count as a new step.
const cueByType={fuse:"fuse",wires:"panel",bell:"bell",cctv:"cameraChannel",documents:"paper",safe:"case",generator:"panel",radio:"radio",valve:"valve",computer:"switch",move:"drawerOpen",mechanism:"switch",flare:"questFlare",pickup:"pickup"};
export function questAudioBand(q){
  if(!q||!TYPES.has(q.type)||!Number.isFinite(q.progress))return null;
  return {key:q.type+":"+String(q.stage??0),band:q.phase==="ready"?4:Math.floor(clamp(q.progress)*4),cue:cueByType[q.type]};
}
export function questAudioCue(previous,next){
  if(!next||next.band<=0)return null;
  return !previous||previous.key!==next.key||next.band>previous.band?next.cue:null;
}
