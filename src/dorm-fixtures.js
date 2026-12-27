import { levels, plans, poweredAt, sites, stairAt } from "./dorm-plan.js";

// Addresses stay fixed for the whole match, including reconnects. Keep
// staircase approaches and the switch-controlled bedroom lamps independent.
// The three positions in 'unstable' select different timing tracks.
const faults={
  1:{broken:[[-8,0],[8,-5],[-18,2],[18,2],[0,-9.85],"เก็บของ","ครัว","ซักรีด"],
     unstable:[[-8,-5],[8,0],"ห้องช่าง"]},
  2:{broken:[[-8,5],[-18,2],[8,0],[18,-5],[13,-12.8],"แม่บ้าน"],
     unstable:[[-8,0],[8,5],"อ่านหนังสือ"]},
  3:{broken:[[-8,0],[-18,-5],[-13,12.8],[8,-5],[18,2],[0,-9.85],"พื้นที่ไฟไหม้","พิธีกรรม"],
     unstable:["เก็บหลักฐาน",[-8,5],[8,-9.85]]},
  4:{broken:["ปั๊มน้ำ"],unstable:[]}
};

// The housings, lit tubes and pools below share metre coordinates. Emergency
// modules use a small amber diffuser at one end of selected ceiling strips.
// Leave a full blade radius between the fan and the en-suite partition.
export const bedroomFixture=r=>({x:r.x+Math.sign(r.x)*.91,z:r.z+(r.id%2?.27:-.39)});
export const fixtures=[];
for(const floor of levels){
  function strip(x,z,backup=false,turn=false,room=null){
    const matches=at=>room===null?Array.isArray(at)&&at[0]===x&&at[1]===z:at===room;
    const broken=faults[floor].broken.some(matches),track=faults[floor].unstable.findIndex(matches);
    fixtures.push({floor,x,z,backup,turn,room,broken,track});
  }
  if(floor<4){
    for(const side of [-1,1]){
      // Keep the north-west camera bracket clear of the housing.
      for(const z of [-9.85,-5,0,5,9.85])strip(8*side,side<0&&z===-9.85?-9.25:z,z===5*side||z===-9.85*side);
      for(const z of [-13.95,-5,2,10.8])strip(18*side,z,z===-13.95||z===10.8,true);
      if(floor>1)for(const sign of [-1,1])strip(side*13,sign*12.8,sign===side);
    }
    for(const z of [-9.85,9.85])strip(0,z,z>0);
  }
  for(const r of plans[floor].rooms){
    if(typeof r.id==="number")continue;
    if(r.id==="ล็อบบี้"){
      const desk=sites[r.id];
      strip(desk.x+desk.dx*.65,desk.z,false,true,r.id);
    }
    strip(r.x,r.z,["ล็อบบี้","ไฟฟ้า","CCTV","ห้องน้ำ","น้ำรวม","ห้องเครื่อง"].includes(r.id),false,r.id);
  }
}

export const mainsOn=(game,q)=>!q.broken&&poweredAt(game,q)&&!(q.floor===3&&game.dorm.done.includes("unlock"));
export const mainRadius={x:5.5,z:5};
export function lightFalloff(dx,dz,rx,rz){
  const f=Math.max(0,1-(dx/rx)**2-(dz/rz)**2);
  return f*f;
}

// Fear responds to permanent gaps in the repaired circuit. A short visual
// dip cannot reset a safe dwell or penalise reduced-motion players.
const byFloor=Object.fromEntries(levels.map(f=>[f,fixtures.filter(q=>q.floor===f)]));
export function repairedPool(p,room){
  // Preserve recovery outdoors, on the open roof and at the independently
  // lit stairwells, which do not rely on the corridor ceiling strips.
  if(room===null&&(p.floor===4||Math.abs(p.x)>=19.7||Math.abs(p.z)>=16.5||stairAt(p)))return 1;
  let strongest=0;
  for(const q of byFloor[p.floor]??[]){
    if(q.broken||q.room!==room)continue;
    strongest=Math.max(strongest,lightFalloff(p.x-q.x,p.z-q.z,mainRadius.x,mainRadius.z));
  }
  return strongest**.71;
}
