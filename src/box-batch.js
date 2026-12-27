import * as T from "three";

// One instanced draw per shared scene material, with per-piece tints.
export function boxBatch(group,materials){
  const batch=new Map();
  function box(x,y,z,w,h,d,material="plain",tint=0xffffff,ry=0,rz=0,rx=0){
    if(!batch.has(material))batch.set(material,[]);
    batch.get(material).push({x,y,z,w,h,d,tint,ry,rz,rx});
  }
  function finish(onBatch){
    const temp=new T.Object3D(),color=new T.Color();
    for(const [key,rows] of batch){
      const geo=new T.BoxGeometry();
      const mesh=new T.InstancedMesh(geo,materials[key],rows.length);
      rows.forEach(({x,y,z,w,h,d,tint,ry,rz,rx},i)=>{
        temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz,"YZX");temp.scale.set(w,h,d);temp.updateMatrix();
        mesh.setMatrixAt(i,temp.matrix);mesh.setColorAt(i,color.setHex(tint).convertLinearToSRGB());
      });
      mesh.computeBoundingSphere();group.add(mesh);
      onBatch?.(mesh);
    }
  }
  return {box,finish};
}
