import {roofPower} from "./hospital-roof.js";
import { B,F1,F2,ROOF,hospitalPlans,insideHospital,pad } from "./hospital-plan.js";
import { sight } from "./floor.js";
import { height } from "./stairs.js";
import {escapePlans} from "./hospital.js";
import { parkingShutter,questAudioBand, questAudioCue, hospitalAircraftPose } from "./quest-motion.js";

// Fixed public emitters. Local-only ambience never gives the AI a target.
const sources={
  [B]:[["drip",14,0,2.9],["motor",-38.55,-32.04,.84],["drip",-23,-22,3],["metal",3,9,3.4]],
  [F1]:[["phone",0,5,1.1],["metal",-25,-15,3.8],["speaker",12,20,3.7]],
  [ROOF]:[["wind",pad.x,pad.z,3.4],["wind",32,-8,4]],
};
const emitters=Object.entries(sources).flatMap(([f,items])=>items.map(([kind,x,z,y])=>({floor:+f,kind,x,z,y})));
// Sample a single nearby roof emitter on the existing ambience clock.
const roofSounds={dispatch:"radio",pumpPair:"pump",airHandler:"fan",diesel:"motor"};
for(const p of hospitalPlans[ROOF].props)if(roofSounds[p.model]){
  // Put the source on the public face, so the machine does not occlude
  // its own sound. Keep attenuation from walls and closed doors.
  const room=hospitalPlans[ROOF].rooms.find(r=>r.name===p.roomName);
  const x=p.x+Math.sign(room.x-p.x)*(p.w/2+.035);
  emitters.push({floor:ROOF,x,z:p.z,y:1.31,kind:roofSounds[p.model],local:true,powered:p.model==="diesel"});
}
// Anchor F2 cues to the real monitors, intercom and call panels.
const ward=hospitalPlans[F2];
for(const r of ward.rooms){
  if(r.bedsideBell)emitters.push({...r.bedsideBell.contact,kind:"call"});
  const source=ward.props.find(q=>q.roomName===r.name&&["anaesthetic","critical","intercom","recovery","isolation"].includes(q.model));
  if(source)emitters.push({x:source.x,z:source.z,floor:F2,kind:source.model==="intercom"?"call":"pulse",y:1.45});
}

// Web Audio's listener stays at the origin, facing -Z. Rotate each sound
// into that basis and attenuate for walls, closed doors and the slab.
export function hospitalAcoustics(game,p,yaw,q,maxRange=32){
  const dx=q.x-p.x,dz=q.z-p.z,dy=height(q)+(q.y??1)-height(p)-1.57;
  const range=Math.hypot(dx,dy,dz);
  const scalar=p.floor!==q.floor?.24:sight(p,q,game)?1:.43;
  return {range,gain:scalar*Math.max(0,1-range/maxRange)**2,
    at:[dx*Math.cos(yaw)-dz*Math.sin(yaw),dy,dz*Math.cos(yaw)+dx*Math.sin(yaw)]};
}
// Only presentation cues: no AI noise, ping, route or player state writes.
const roomSource=(name)=>hospitalPlans[ROOF].rooms.find(r=>r.name===name)?.station;
const radioSource=roomSource("สถานีวิทยุ")||{...pad,floor:ROOF};
function forgetAudibleState(h,state){
  state.event=h.event;state.questWork={};
  state.roofProgress=h.routeProgress?.[3]||0;state.flareReady=h.routeReadyAt?.[3];
  state.shutter=parkingShutter(h,escapePlans[2].wait);
  state.floor=null;state.initialized=true;
}
export function hospitalAudio(game,listener,yaw,now,state,play,{enabled=true}={}){
  const h=game?.hospital;if(!h)return;
  if(!listener||listener.transit||listener.eliminated||!enabled||game.result||![listener.x,listener.z,yaw,now].every(Number.isFinite)){
    // An action while we were muted, in a lift, spectating or leaving the
    // game must not become an artificial fresh direction cue on return.
    forgetAudibleState(h,state);return;
  }
  if(!state.initialized)forgetAudibleState(h,state);
  const oldFloor=state.floor,newOpening=!!game.exitOpenings;
  const playAt=(kind,q,range=32,scale=1)=>{
    const n=hospitalAcoustics(game,listener,yaw,q,range);
    if(n.gain*scale>.002)play(kind,{...n,gain:n.gain*scale});
  };
  const shutter=parkingShutter(h,escapePlans[2].wait);
  if(!newOpening&&listener.floor===B&&oldFloor===B&&shutter>0&&shutter<1&&now>=(state.motorNext??0)){
    playAt("motor",{x:1.84,z:39.46,y:3.5,floor:B},26,.78);
    state.motorNext=now+2850;
  }
  if(!newOpening&&listener.floor===B&&oldFloor===B&&state.shutter>0&&state.shutter<1&&shutter===1)
    playAt("metal",{x:0,z:39.46,y:3.2,floor:B},26,.66);
  state.shutter=shutter;
  if(!newOpening&&listener.floor===F1){
    state.frontMotors??=[{},{}];
    for(const [i,motor] of state.frontMotors.entries()){
      const phase=parkingShutter(h,escapePlans[i].wait,i);
      const q=i?{x:-69.45,z:-10,y:3.5,floor:F1}:{x:0,z:59.45,y:3.5,floor:F1};
      if(oldFloor===F1&&phase>0&&phase<1&&now>=(motor.next??0)){
        playAt("motor",q,26,.78);motor.next=now+2850;
      }
      if(oldFloor===F1&&motor.phase>0&&motor.phase<1&&phase===1)playAt("metal",q,26,.66);
      motor.phase=phase;
    }
  }
  if(h.event!==state.event){
    state.event=h.event;
    if(h.last)playAt(h.last.kind,h.last);
  }
  // Heard work comes only from the shared ongoing task of a nearby
  // survivor; the listener's own cue is already handled by audioSnapshot.
  const previous=oldFloor===listener.floor?state.questWork||{}:{},current={};
  for(const [slot,p] of Object.entries(game.players||{})){
    if(!p||p===listener||p.floor!==listener.floor||p.hidden||p.eliminated||p.transit||p.downed||![p.x,p.z].every(Number.isFinite))continue;
    const q=questAudioBand(p.questPose);if(!q)continue;
    current[slot]=q;
    const cue=questAudioCue(previous[slot],q);
    if(cue&&Math.hypot(p.x-listener.x,p.z-listener.z)<12)
      playAt(cue,{...p,y:1.12},32,.64);
  }
  state.questWork=current;state.floor=listener.floor;
  const roofProgress=h.routeProgress?.[3]||0,ready=h.routeReadyAt?.[3];
  // The rescue response is heard from the fixed radio and landing pad
  // only after the corresponding host-authorized checkpoints. A resumed
  // snapshot cannot replay old flare ignition or request a new aircraft.
  if(listener.floor===ROOF){
    if(state.roofProgress<2&&roofProgress>=2)playAt("landingLight",{...pad,floor:ROOF,y:.4});
    if(state.roofProgress<3&&roofProgress>=3)playAt("rescueRadio",{...radioSource,y:1.25});
    if(!newOpening&&ready!=null&&state.flareReady==null)playAt("flareLaunch",{...pad,floor:ROOF,y:1.15},44);
    if(!newOpening&&ready!=null&&now>=(state.rotorNext??0)){
      state.rotorNext=now+2350;
      const pose=hospitalAircraftPose(h);
      if(pose)playAt("helicopter",{...pad,floor:ROOF,x:pose.x,z:pose.z,y:pose.y+2.2},72,.84);
    }
    // A completed landing is persistent while other survivors make their
    // way to the helicopter. The final approach/flare itself belongs to
    // the confirmed 50-second work cues, not the retired countdown.
    if(newOpening&&(game.exitOpenings?.[3]?.open||game.exitOpenings?.["hospital:3"]?.open)&&now>=(state.rotorNext??0)){
      state.rotorNext=now+2350;
      playAt("helicopter",{...pad,floor:ROOF,y:2.2},25,.64);
    }
  }
  state.roofProgress=roofProgress;state.flareReady=ready;
  if(now<(state.next??0))return;
  state.next=now+3400+Math.random()*3700;
  const options=emitters.filter(q=>!h.profileId||insideHospital(q,h)).filter(q=>listener.floor===ROOF?q.floor===ROOF&&(!q.powered||roofPower(h)):!q.local)
    .map(q=>({q,...hospitalAcoustics(game,listener,yaw,q,q.local?12:32)}))
    .filter(q=>q.gain>.025).sort((a,b)=>b.gain-a.gain);
  if(!options.length)return;
  const cue=options[Math.floor(Math.random()*Math.min(options.length,3))];
  if(cue.q.floor===ROOF)cue.gain*=cue.q.local?.36:.58;
  play(cue.q.kind,cue);
}
// Post-result local sequence only: one set of cues at the actual rendered
// milestones. It cannot delay or modify the host victory condition.
export function hospitalBoardingAudio(progress,state,play){
  if(!Number.isFinite(progress))return;
  progress=Math.max(0,Math.min(1,progress));
  const previous=state.boardingProgress??-1;
  const cue=(at,kind,gain,pos)=>{if(previous<at&&progress>=at)play(kind,{gain,at:pos});};
  cue(0,"helicopter",.52,[0,1,-4]);
  cue(.48,"cabinDoor",.52,[0,0,-1.2]);
  cue(.60,"flightLift",.66,[0,1.4,-4]);
  cue(.76,"flightAway",.55,[-2,3,-8]);
  state.boardingProgress=progress;
}
