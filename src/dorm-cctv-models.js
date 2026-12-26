import * as T from "three";

const steel=0x64706f, dark=0x253034, shell=0xc4c9b9, glass=0x101c21;
const up=new T.Vector3(0,1,0);
// Boxes remain compatible with the dorm's existing per-floor instanced
// batch. Local +Z is BEHIND the camera looking along local -Z.
export function cctvHousingParts(q){
  const parts=[],eye=new T.Vector3(q.x,q.y,q.z);
  const optical=new T.Quaternion().setFromEuler(new T.Euler(q.pitch,q.yaw,0,"YXZ"));
  const local=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(optical).add(eye);
  const emit=(p,w,h,d,color,orientation=new T.Quaternion(),material="plain")=>{
    const e=new T.Euler().setFromQuaternion(orientation,"YZX");
    parts.push({x:p.x,y:p.y,z:p.z,w,h,d,material,color,ry:e.y,rz:e.z,rx:e.x});
  };
  const box=(x,y,z,w,h,d,color,rz=0,material="plain")=>{
    const rotation=optical.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),rz));
    emit(local(x,y,z),w,h,d,color,rotation,material);
  };
  const shaft=(a,b,width,color=steel)=>{
    const direction=b.clone().sub(a);
    emit(a.clone().lerp(b,.5),width,direction.length(),width,color,
      new T.Quaternion().setFromUnitVectors(up,direction.normalize()));
  };
  // A compact weatherproof rectangular housing with a recessed lens,
  // sunshield, octagonal bezel, and small, non-glowing status aperture.
  // Closest front face is .018m behind the *virtual* optical centre.
  box(0,0,.28,.31,.25,.43,shell);
  box(0,0,.065,.30,.235,.055,dark);
  box(0,.142,.275,.33,.036,.49,steel);
  box(0,0,.032,.147,.147,.028,glass);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    box(Math.sin(a)*.082,Math.cos(a)*.082,.041,.064,.022,.035,steel,-a);
  }
  box(.116,-.055,.035,.032,.026,.028,0x993b22,0,"neon");
  box(0,-.027,.512,.27,.18,.032,steel);
  box(0,.137,.35,.12,.07,.12,dark);
  const pin=local(0,.165,.35);
  if(q.mount.kind==="ceiling"){
    const y=q.mount.underside;
    const mount=new T.Vector3(pin.x,y-.0375,pin.z);
    shaft(pin,mount,.079);
    emit(mount,.25,.075,.25,steel);
    for(const x of [-1,1])for(const z of [-1,1])
      emit(new T.Vector3(mount.x+x*.095,y-.078,mount.z+z*.095),.026,.015,.026,dark);
  }else{
    const {x,z}=q.mount;
    // Narrow post lands on an existing collision rail corner. The cantilever
    // and its brace are wholly above normal character head height.
    const foot=new T.Vector3(x,.045,z),top=new T.Vector3(x,2.96,z);
    emit(foot,.13,.09,.13,steel);
    shaft(new T.Vector3(x,.09,z),top,.10);
    for(const y of [.60,1.08])emit(new T.Vector3(x,y,z),.13,.12,.13,dark);
    const tip=new T.Vector3(pin.x,top.y,pin.z);
    shaft(top,tip,.09);
    shaft(new T.Vector3(x,2.26,z),top.clone().lerp(tip,.72),.055);
    shaft(tip,pin,.075);
  }
  return parts;
}
export function addDormCamera(b,q){
  for(const part of cctvHousingParts(q)){
    const {x,y,z,w,h,d,material,color,ry,rz,rx}=part;
    b.box(x,y,z,w,h,d,material,color,ry,rz,rx);
  }
}
