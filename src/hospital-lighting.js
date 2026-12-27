import * as T from "three";
import {B,F1,F2,ROOF,levels,cores,hospitalPlans,hospitalPlan,hospitalLevelsFor,insideHospital,ceiling} from "./hospital-plan.js";
import {powerLevel} from "./power.js";

// Support coordinates, diffuser size and working bulbs share one list
// with the outdoor meshes. No freestanding columns across the apron.
export const exteriorLamps=[];
for(const s of [-1,1]){
  for(const z of [-46,-27,0,27,46])
    exteriorLamps.push({x:s*69.04,y:4.209,z,w:.898,d:.347,on:z===-27||z===46&&s<0});
  for(let j=-6;j<=6;j++)if(s<0||j!==0)
    exteriorLamps.push({x:j*9.94,y:2.921,z:s*59.669,w:.69,d:.263,on:Math.abs(j)%4===1,warm:true});
  exteriorLamps.push({x:-52.63,y:4.08,z:-10+s*1.818,w:.213,d:1.621,on:s<0});
  exteriorLamps.push({x:s*2.224,y:4.392,z:42.19,w:.195,d:3.138,on:s<0});
}

// Keep some consecutive failures so a restored circuit still has dark stretches.
// 0 = backup, 1/2 = fuse, 3 = broken.
const wiring=[0,3,1,3,3,0,3,2,1,3,0,2];
export const hospitalLamps={};
for(const floor of levels){
  const lamps=hospitalLamps[floor]=[];
  if(floor===ROOF)continue;
  function row(z,first,last,spacing,phase,turn=false){
    for(let x=first,i=0;x<=last;x+=spacing,i++){
      if(hospitalPlans[floor].rooms.some(r=>r.style!=="lobby"&&
        Math.abs(x-r.x)<r.w/2+(turn?1.22:.36)&&Math.abs(z-r.z)<r.d/2+(turn?.36:1.22)))continue;
      if(cores.some(c=>Math.abs(x-c.x)<3.2&&Math.abs(z-c.z)<1.3))continue;
      // Leave the centre of the lobby to the switchable room lamp.
      if(floor===F1&&x===0&&z===0)continue;
      const slot=(phase+i)%wiring.length,circuit=wiring[slot];
      // A few cool tubes have bad starters, on backup and both fuse circuits.
      const flicker=slot===(z===0?5:z<0?2:7);
      lamps.push({floor,x,z,circuit,turn,warm:circuit===0&&slot%2===0,flicker});
    }
  }
  row(0,-45,45,5,floor-B);
  row(-22,-35,35,5,3+floor-B);
  row(21.6,-35,35,5,7+floor-B);
  if(floor===F2){
    for(const s of [-1,1])row(29.2*s,-40,40,8,s+4,true);
  }
  if(floor===F1)lamps.push({floor,x:-1.65,z:4.1,circuit:0,turn:true,warm:false,flicker:true});
}
export function buildHallLights(group,b,build,floor,scope){
  if(!hospitalLamps[floor].length)return ()=>{};
  const h=ceiling(floor);
  // Keep steady tubes batched by circuit. Only faulty fittings need their
  // own visibility, and the unlit diffuser stays in the static mesh.
  const batches=[];
  function batch(circuit,lamp){
    const root=new T.Group();group.add(root);
    const model=build(root);
    batches.push({root,model,circuit,lamp});
    return model;
  }
  const circuits=[0,1,2].map(n=>batch(n));
  for(const lamp of hospitalLamps[floor]){
    if(scope?.profileId&&!insideHospital(lamp,scope))continue;
    const {x,z,circuit,turn,warm,flicker}=lamp;
    const tubes=flicker?batch(circuit,lamp):circuits[circuit];
    const part=(target,u,y,w,t,d,mat,tint)=>target.box(x+(turn?0:u),h-y,z+(turn?u:0),
      turn?d:w,t,turn?w:d,mat,tint);
    part(b,0,.12,.45,.215,1.96,"plain",0x28383b);
    part(b,0,.23,.40,.027,1.91,"plain",0x758584);
    for(const k of [-1,1]){
      part(b,k*.098,.258,.072,.046,1.77,"plain",0x85938c);
      if(tubes&&(!warm||k===1))
        part(tubes,k*.098,.262,.076,.05,1.775,"neon",warm?0xffb369:0xc7e6d7);
    }
  }
  for(const {model} of batches)model.finish();
  return (game,outage)=>{
    const power=powerLevel(game);
    for(const {root,circuit,lamp} of batches){
      const off=lamp&&outage?.z&&lamp.x===outage.x&&lamp.z===outage.y;
      root.visible=circuit<=power&&!off;
    }
  };
}

// Stagger the starters so at most one fitting per floor drops out at a time.
// A short interruption, sometimes followed by a longer one, then a quiet gap.
// Pack (x, z, radius) for the tubes and shader. The radius includes a margin
// for linear filtering and the wall-normal offset around the 6.2 m pool.
const starters=[B,F1,F2].map(f=>hospitalLamps[f].filter(q=>q.flicker));
export function updateHallFlicker(outages,time,reduced){
  for(let i=0;i<starters.length;i++){
    const lamps=starters[i],outage=outages[i];
    const t=time+i*.63,beat=Math.floor(t/1.85),phase=t%1.85;
    const off=phase<.16||(beat%3!==1&&phase>.34&&phase<.62);
    if(reduced||!off||!lamps.length){
      outage.set(0,0,0);
      continue;
    }
    const lamp=lamps[beat%lamps.length];
    outage.set(lamp.x,lamp.z,6.6);
  }
}

// A single RGBA texture for the four storeys. Red/green are steady cool/warm
// irradiance, blue is contact shade. Alpha holds flickering cool pools on
// the three indoor levels and masks indoor spaces on the roof.
// Stamp only the pools that change on a switch or fuse event.
const scale=4,width=144*scale,depth=124*scale;
export function createHospitalLighting(scope){
  const pixels=new Uint8Array(width*depth*4*4);
  const map=new T.DataTexture(pixels,width*2,depth*2);
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  const switches=[],circuits=[];
  for(const floor of hospitalLevelsFor(scope)){
    const {rooms,props,walls}=hospitalPlan(scope,floor),quadrant=floor-B;
    const offsetX=quadrant%2*width,offsetZ=Math.floor(quadrant/2)*depth;
    const zone=new Uint8Array(width*depth);
    function stamp(x,z,rx,rz,paint){
      const right=Math.min(width,Math.round(width/2+(x+rx)*scale)),end=Math.min(depth,Math.round(depth/2+(z+rz)*scale));
      for(let j=Math.max(0,Math.round(depth/2+(z-rz)*scale));j<end;j++)
        for(let i=Math.max(0,Math.round(width/2+(x-rx)*scale));i<right;i++)
          paint(4*((j+offsetZ)*width*2+i+offsetX),(i+.5-width/2)/scale-x,(j+.5-depth/2)/scale-z,j*width+i);
    }
    for(const r of rooms){
      if(r.style==="lobby")continue;
      stamp(r.x,r.z,r.w/2,r.d/2,(k,dx,dz,index)=>{zone[index]=r.id+1;if(floor===ROOF)pixels[k+3]=255;});
    }
    for(const p of [...props,...walls]){
      if(p.angle||p.edge||p.kind==="tree"||p.kind==="ramp")continue;
      const core=p.kind==="stairwell"||p.kind==="lift",reach=p.kind==="bed" ? .42 : .35;
      stamp(p.x,p.z,p.w/2+reach,p.d/2+reach,(k,x,z,index)=>{
        const dx=Math.abs(x)-p.w/2,dz=Math.abs(z)-p.d/2;
        if(core&&dx<=0&&dz<=0){zone[index]=255;if(floor===ROOF)pixels[k+3]=255;return;}
        const distance=Math.hypot(Math.max(dx,0),Math.max(dz,0));
        pixels[k+2]=Math.max(pixels[k+2],Math.round(255*Math.max(0,1-distance/reach)));
      });
    }
    const pool=(x,z,rx,rz,area,channel,gain)=>{
      stamp(x,z,rx,rz,(k,dx,dz,index)=>{
        if(zone[index]!==area)return;
        const f=Math.max(0,1-(dx/rx)**2-(dz/rz)**2);
        pixels[k+channel]=Math.max(pixels[k+channel],Math.round(255*gain*f*f));
      });
    };
    const hall=()=>{
      if(floor===F1)for(const q of exteriorLamps)if(q.on&&(!scope?.profileId||insideHospital({...q,floor},scope)))
        pool(q.x,q.z,5,5,0,Number(!!q.warm),q.warm?.48:.76);
      for(const q of hospitalLamps[floor])if(q.circuit<=power&&(!scope?.profileId||insideHospital(q,scope)))
        pool(q.x,q.z,q.turn?6.2:5,q.turn?5:6.2,0,q.flicker?3:Number(q.warm),q.warm?.76:1);
    };
    circuits.push(()=>{
      stamp(0,0,72,62,(k,dx,dz,i)=>{
        if(zone[i]===0)pixels[k]=pixels[k+1]=pixels[k+3]=0;
      });
      hall();
    });
    for(const r of rooms){
      const lobby=r.style==="lobby",area=lobby?0:r.id+1;
      switches.push({code:r.code,on:false,set(on){
        if(!on){
          stamp(r.x,r.z,r.w/2,r.d/2,(k,dx,dz,i)=>{if(zone[i]===area)pixels[k]=pixels[k+1]=0;});
          if(lobby)hall();
        }else pool(r.x,r.z,Math.min(8,r.w*.78+1),Math.min(7,r.d*.78+1),area,
          Number(floor!==F2&&r.id%3===0),1);
      }});
    }
  }
  let power=-1;
  return {map,update(game){
    const changed=power!==powerLevel(game);
    if(changed){
      power=powerLevel(game);
      for(const rebuild of circuits)rebuild();
      map.needsUpdate=true;
    }
    for(const sw of switches){
      const on=!!game.hospital.lights?.[sw.code];
      if(sw.on===on&&!(changed&&on))continue;
      sw.set(on);sw.on=on;map.needsUpdate=true;
    }
  }};
}
