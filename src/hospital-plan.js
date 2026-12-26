// Hospital floors use separate IDs from the dormitory. Only the occupied
// level is rendered. The lift, stair doors and ducts connect fixed landings.
export const B=10, F1=11, F2=12, ROOF=13;
export const levels=[B,F1,F2,ROOF];
export const isHospitalFloor=floor=>levels.includes(floor);
export const levelName=floor=>["B1 ลานจอดรถ","ชั้น 1","ชั้น 2","ดาดฟ้า"][floor-B];
export const levelCode=floor=>["B1","1F","2F","RF"][floor-B];
// Clockwise outlines in XZ. Both the floor mesh and the collision perimeter
// come from these vertices, including the angled ambulance bay and roof.
export const outlines={
  [B]:[[-24,-18],[24,-18],[24,18],[-24,18],[-24,-3],[-33,-3],[-33,-12],[-24,-12]],
  [F1]:[[-24,-18],[24,-18],[24,17],[10,17],[10,21],[6,25],[-6,25],[-10,21],[-10,17],[-24,17]],
  [F2]:[[-21,-15],[-3,-15],[-3,-18],[3,-18],[3,-15],[21,-15],[21,-3],[24,-3],[24,3],[21,3],[21,17],[1.65,17],[1.65,4],[-1.65,4],[-1.65,17],[-21,17],[-21,3],[-24,3],[-24,-3],[-21,-3]],
  [ROOF]:[[-18,-18],[18,-18],[22,-14],[24,-3],[24,3],[22,14],[18,17],[7,17],[7,21],[4,24],[-4,24],[-7,21],[-7,17],[-18,17],[-22,14],[-24,3],[-24,-3],[-22,-14]],
};
export function insideHospital({x,z,floor}){
  const points=outlines[floor];
  if(!points)return false;
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [a,b]=points[i],[c,d]=points[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}
export const lift={x:0,z:-16.1};
const names=[
  ["ห้องไฟ","ป้อมยาม","คลังช่าง","รถกู้ชีพ"],
  ["เอกซเรย์","เวชระเบียน","ธนาคารเลือด","ห้องยา","ฉุกเฉิน","จุดคัดกรอง","ห้องพักเวร","ห้องแล็บ"],
  ["ไอซียู","ห้องผ่าตัด","ห้องควบคุม","ห้องแยก","วอร์ด 201","วอร์ด 202","วอร์ด 203","ห้องพยาบาล"],
  ["สถานีวิทยุ","เสาอากาศ","ถังน้ำ","เครื่องสำรอง"],
];
const sides=[-1,1];
function plan(floor){
  const wards=floor===F1||floor===F2, roof=floor===ROOF;
  const walls=[],props=[],rooms=[],ports=[];
  const wall=(x,z,w,d,edge=false)=>walls.push({x,z,w,d,edge});
  const prop=(kind,x,z,w,d,dir=1)=>props.push({kind,x,z,w,d,dir});
  const outline=outlines[floor];
  for(const [i,[x,z]] of outline.entries()){
    const [a,b]=outline[(i+1)%outline.length],dx=a-x,dz=b-z;
    const edge={x:(a+x)/2,z:(b+z)/2,w:Math.hypot(dx,dz),d:.24,edge:true,
      angle:-Math.atan2(dz,dx),cos:dx/Math.hypot(dx,dz),sin:dz/Math.hypot(dx,dz)};
    walls.push(edge);
  }
  for(const dir of sides){
    for(const step of sides){
      const to=floor+step;
      if(!levels.includes(to))continue;
      ports.push({kind:"stairs",x:22.7*dir,z:-1.55*step,to,dir,
        end:{x:21.7*dir,z:1.55*step,floor:to},name:levelName(to)});
    }
  }
  ports.push({...lift,kind:"lift"});
  prop("lift",0,-17.35,3.6,1.3);
  for(const dir of sides){
    const row=[];
    for(const x of wards?[-16,-6,6,16]:[-17,17]){
      const z=8.5*dir,id=rooms.length,name=names[floor-B][id];
      const room={id,name,x,z,dir,floor};
      rooms.push(room);row.push(room);
      for(const s of sides){
        wall(x+4*s,z,.2,10);
        wall(x+2.5*s,3.5*dir,3,.2);
        if((id%3===0||!wards))wall(x+2.5*s,13.5*dir,3,.2);
      }
      if(id%3!==0&&wards)wall(x,13.5*dir,8,.2);
      // A distinct interaction face is kept clear in front of each station.
      room.station={x,z:10.35*dir,floor};
      prop("station",x,11.7*dir,2,.8,dir);
      if(wards){
        const bed=floor===F2||[0,4,5].includes(id);
        for(const s of sides){
          prop(bed?"bed":"shelf",x+s*2.52,9.6*dir,1.15,2.35,dir);
          prop(s===1?"cart":bed?"curtain":"bench",x+s*2.55,5.15*dir,1.75,.8,dir);
        }
      }else{
        for(const s of sides)prop(roof?"unit":"shelf",x+s*2.6,9.7*dir,1.45,2.65,dir);
      }
    }
    if(wards){
      // Ducts cross a service corridor. They have no walkable geometry.
      for(const i of [0,2])for(const s of sides){
        const from=row[s===1?i:i+1],dest=row[s===1?i+1:i];
        ports.push({kind:"vent",x:from.x+s*3.28,z:7*dir,dir:s,name:dest.name,
          end:{x:dest.x-s*2.6,z:7*dir,floor}});
      }
    }else if(roof){
      for(const x of [-8,8]){
        prop("unit",x,9*dir,3.5,3.8);
        prop("tank",x,14*dir,2.5,2.5);
      }
    }else{
      for(const x of [-10,-3,3,10])prop(x===10&&dir===1?"ambulance":"car",x,8*dir,2.4,5,dir);
      for(const x of [-6.5,6.5])for(const k of [4.4,12.7])prop("pillar",x,k*dir,1,1);
    }
  }
  if(floor===B){
    rooms.push({id:4,name:"ทางลาด",floor,x:-28.5,z:-7.5,dir:-1,station:{x:-30,z:-7.5,floor}});
    prop("gate",-31.45,-7.5,.75,6);
  }
  if(floor===F1){
    rooms.push({id:8,name:"โถงรับผู้ป่วย",floor,x:0,z:21,dir:1,station:{x:0,z:21.1,floor}});
    prop("station",0,22.45,2,.8);
    for(const side of sides)for(const z of [18,20.2])prop("bench",side*5,z,3.2,.78);
  }
  const solid=[...walls,...props];
  const opaque=solid.filter(b=>!["bed","cart","bench","station"].includes(b.kind));
  return {rooms,walls,props,ports,solid,opaque};
}
export const hospitalPlans=Object.fromEntries(levels.map(f=>[f,plan(f)]));
export function hospitalClear(x,z,floor){
  return insideHospital({x,z,floor})&&!hospitalPlans[floor].solid.some(b=>{
    const dx=x-b.x,dz=z-b.z;
    return b.edge? Math.abs(dx*b.cos+dz*b.sin)<b.w/2+.23&&Math.abs(dz*b.cos-dx*b.sin)<.35
      :Math.abs(dx)<b.w/2+.23&&Math.abs(dz)<b.d/2+.23;
  });
}
export function hospitalLocation(p){
  return hospitalPlans[p.floor].rooms.find(r=>Math.abs(p.x-r.x)<4&&Math.abs(p.z-r.z)<5)?.name
    ||(Math.abs(p.x)>20?"บันได"+(p.x<0?"ตะวันตก":"ตะวันออก"):Math.abs(p.z)<3.5?"ทางเดินกลาง":p.z<0?"ปีกเหนือ":"ปีกใต้");
}
