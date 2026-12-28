import {MathUtils,Vector3} from "three";
import {reachFromChest} from "./reach.js";
import {poseWatch} from "./kairos-watch.js";

const {sin,cos,PI}=Math;
const {smoothstep,clamp}=MathUtils;
const windowed=(t,a,b,c,d)=>smoothstep(t,a,b)*(1-smoothstep(t,c,d));
export const watchAction=kind=>kind==="kairosArm"||kind==="kairosRewind";

const lens=new Vector3();

// Sample the landing before the foot solver so the knees absorb the stop.
export function prepareKairos(m,state){
  m.watchBlocked=state.downed||state.hidden||state.shelter||state.vault||state.boardingDuck||state.boardingSeat||
    state.firstAidPose||m.treatment||m.assist||state.rescuePair||m.hospitalTask||state.questPose||state.repairing||state.rescuing||state.camera||state.taskLinkShock;
  m.watchActive=!m.watchBlocked&&(watchAction(state.action)||state.action==="skill");
  m.watchProgress=m.watchActive?clamp(state.actionProgress??.5,0,1):0;
  m.rewinding=m.watchActive&&state.action==="kairosRewind";
  m.recoil=m.rewinding?windowed(m.watchProgress,0,.15,.30,.97):0;
}

// Add the researcher's upper-body phrasing over the shared foot solver.
// The player remains free to move throughout both host animation cues.
export function poseKairos(r,m,state,t){
  const {head,neck,spine,limbs}=r;
  const {weight,phase,look,run,sneak,rest,down}=m;
  const cycle=phase*2*PI;
  const {watchProgress:u,rewinding:rewind,recoil}=m;
  const draw=rewind?0:windowed(u,.16,.42,.66,.92);
  const remaining=state.kairosRemaining||0;
  poseWatch(r,m,t,draw,remaining,rewind?smoothstep(u,0,1):0,state.kairosPortrait);
  if(state.kairosPortrait){
    // Present the dial to the lobby camera, with the fingers behind it.
    spine.rotation.y-=.09;
    head.rotation.y+=.20;
    head.rotation.x+=.225;
    reachFromChest(r,limbs[0],-.229,-.164,.23,[.50,.83,.20],[.12,-.05,1],1,.4);
    reachFromChest(r,limbs[1],.176,-.255,.158,[-.94,.15,-.22],[-.20,-.26,-.93],1,.26);
    return;
  }
  if(m.watchBlocked)return;

  // At rest he scans to one side, then lets the shoulders catch up.
  // Dampen the right arm near the fob, tuck both elbows when creeping.
  const free=(1-m.reach)*(1-down)*(1-m.hurt);
  const scan=sin(t*.82+.35)*rest*free;
  spine.rotation.y+=.061*scan+.043*weight*free*cos(cycle-.33);
  spine.rotation.x+=free*(.027*rest+.065*run+.035*sneak);
  neck.rotation.y+=.088*scan;
  head.rotation.y+=.12*scan-.25*look*free;
  head.rotation.z-=.047*scan+.025*sneak*free;
  for(const l of limbs){
    const s=l.side;
    l.upper.rotation.x+=free*((s<0?.095:-.052)*rest-.16*run-.09*sneak);
    l.upper.rotation.z+=s*free*(.035-.065*sneak+.023*weight*sin(cycle));
    l.elbow.rotation.x-=free*((s<0?.27:.11)*(1-run)+.16*sneak);
    l.wrist.rotation.z+=s*free*(.055+.047*weight*sin(cycle-.6));
    l.fingers.rotation.x-=free*(.1+.04*sin(t*1.6+s));
  }
  if(!m.watchActive){
    // Briefly adjust the eyepiece during a quiet pause. Track the temple
    // in spine space so the fingers follow a turning or nodding head.
    const adjust=windowed(t%11,6,6.57,6.91,7.52)*rest*free*(1-m.fear);
    if(adjust>0&&!state.action){
      head.rotation.z+=.06*adjust;
      lens.set(.071,.145,.098).applyQuaternion(head.quaternion).add(head.position)
        .applyQuaternion(neck.quaternion).add(neck.position);
      reachFromChest(r,limbs[1],lens.x+.078,lens.y-(r.p.waist-r.p.shoulder)*r.p.unit-.09,lens.z+.045,
        [-.62,.76,-.22],[-.5,-.3,-.78],adjust,.21);
    }
    return;
  }
  if(rewind){
    // Catch the sudden stop, fling the arms apart, then recover balance.
    const spread=smoothstep(u,.08,.55),settle=windowed(u,.30,.58,.65,1);
    spine.rotation.x+=-.23*recoil+.12*settle;
    spine.rotation.y+=.33*recoil-.13*settle;
    spine.rotation.z-=.135*recoil;
    head.rotation.x+=.22*settle-.095*recoil;
    head.rotation.y-=.41*recoil;
    for(const l of limbs){
      const s=l.side;
      reachFromChest(r,l,s*(.12+.30*spread),-.036-.16*spread+s*.065,.36-.21*spread,
        [s*(.4+spread),-.1-.53*spread,.62],[-s*.48,.12,.88],recoil,.47*(1-spread)+.05);
    }
    return;
  }
  // Reach the breast, lift the watch with the right hand and press the
  // crown with the left. Both IK targets follow the actual moving dial.
  const check=windowed(u,0,.18,.91,1),tap=windowed(u,.42,.51,.55,.64);
  const glance=windowed(u,0,.31,.63,.95);
  head.rotation.x+=.29*glance;
  head.rotation.y-=.13*glance;
  neck.rotation.x+=.085*glance;
  spine.rotation.y-=.075*glance;
  const {x,y,z}=r.timepiece.clock.position,h=y-(r.p.waist-r.p.shoulder)*r.p.unit;
  reachFromChest(r,limbs[0],x-.08,h-.079,z+.039,
    [.75,.74,-.22],[.26,.14,-1],check,.32+.34*draw);
  reachFromChest(r,limbs[1],x+.127,h+.021-.018*tap,z+.060-.016*tap,
    [-1,.29+.06*tap,-.19],[-.16,-.94,.32],windowed(u,.18,.42,.60,.84),.1+.15*tap);
}
