import { B,F1,F2,ROOF,hospitalPlans,pad } from "./hospital-plan.js";
import { sight } from "./floor.js";
import { height } from "./stairs.js";

// Fixed public emitters. Local-only ambience never gives the AI a target.
const sources={
  [B]:[["drip",14,0,2.9],["motor",-36,-32,.5],["drip",-23,-22,3],["metal",3,9,3.4]],
  [F1]:[["phone",0,5,1.1],["metal",-25,-15,3.8],["speaker",12,20,3.7]],
  [F2]:[["pulse",-39,-15,1.3],["call",-22,-35,1.1],["pulse",5,-15,1.6],["call",0,6,1]],
  [ROOF]:[["wind",pad.x,pad.z,3.4],["radio",1,17,1.3],["wind",32,-8,4]],
};
const emitters=Object.entries(sources).flatMap(([f,items])=>items.map(([kind,x,z,y])=>({floor:+f,kind,x,z,y})));
for(const room of hospitalPlans[F2].rooms)if(room.style==="bed"&&room.id%3===1)
  emitters.push({...room.station,kind:"pulse",y:1.3});

// Web Audio's listener stays at the origin, facing -Z. Rotate each sound
// into that basis and attenuate for walls, closed doors and the slab.
export function hospitalAcoustics(game,p,yaw,q){
  const dx=q.x-p.x,dz=q.z-p.z,dy=height(q)+(q.y??1)-height(p)-1.57;
  const range=Math.hypot(dx,dy,dz);
  const scalar=p.floor!==q.floor?.24:sight(p,q,game)?1:.43;
  return {range,gain:scalar*Math.max(0,1-range/32)**2,
    at:[dx*Math.cos(yaw)-dz*Math.sin(yaw),dy,dz*Math.cos(yaw)+dx*Math.sin(yaw)]};
}
export function hospitalAudio(game,listener,yaw,now,state,play){
  if(!listener||listener.transit)return;
  const h=game.hospital;
  if(h.event!==state.event){
    state.event=h.event;
    if(h.last)play(h.last.kind,hospitalAcoustics(game,listener,yaw,h.last));
  }
  if(now<(state.next??0))return;
  state.next=now+3400+Math.random()*3700;
  const options=emitters.map(q=>({q,...hospitalAcoustics(game,listener,yaw,q)}))
    .filter(q=>q.gain>.025).sort((a,b)=>b.gain-a.gain);
  if(!options.length)return;
  const cue=options[Math.floor(Math.random()*Math.min(options.length,3))];
  play(cue.q.kind,cue);
}
