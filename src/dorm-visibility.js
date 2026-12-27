import * as T from "three";

// A single instanced draw can span the entire building, even when the
// viewer sees only one room. Keep that draw, but skip offscreen spans of
// static boxes. Adjacent boxes are usually parts of the same fixture.
export function dormVisibility(){
  const batches=[],frustum=new T.Frustum(),vp=new T.Matrix4(),clip=new T.Matrix4();
  function register(mesh){
    // Leave small material batches to Three's ordinary sphere culling.
    if(mesh.count<192)return;
    const spans=[],transform=new T.Matrix4(),point=new T.Vector3(),origin=new T.Vector3();
    const bounds=new T.Box3();
    mesh.geometry.computeBoundingBox();
    let span;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,transform);
      point.setFromMatrixPosition(transform);
      if(!span||point.distanceToSquared(origin)>16){
        span={box:new T.Box3(),start:i,count:0,visible:true};
        spans.push(span);origin.copy(point);
      }
      span.box.union(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(transform));
      span.count++;
    }
    // Cache views into an immutable copy in original drawing order.
    const matrices=mesh.instanceMatrix.setUsage(T.DynamicDrawUsage).array.slice();
    const colors=mesh.instanceColor.setUsage(T.DynamicDrawUsage).array.slice();
    for(const s of spans){
      const end=s.start+s.count;
      s.matrices=matrices.subarray(s.start*16,end*16);
      s.colors=colors.subarray(s.start*3,end*3);
    }
    batches.push({mesh,spans});
  }
  function cull(camera){
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    for(const {mesh,spans} of batches){
      if(!mesh.parent.visible)continue;
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(vp,mesh.matrixWorld));
      let changed=false;
      for(const s of spans){
        const visible=frustum.intersectsBox(s.box);
        if(s.visible!==visible){s.visible=visible;changed=true;}
      }
      if(!changed)continue;
      let count=0;
      for(const s of spans)if(s.visible){
        mesh.instanceMatrix.array.set(s.matrices,count*16);
        mesh.instanceColor.array.set(s.colors,count*3);
        count+=s.count;
      }
      mesh.count=count;
      if(count)for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
  }
  return {register,cull};
}
