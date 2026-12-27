import * as T from "three";
import { attackGuide } from "./attack-guide.js";
import { attackGuideClip } from "./attack-guide-floor.js";

const segments=40;
function dynamicGeometry(vertices){
 const geometry=new T.BufferGeometry(),position=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute("position",position);
 return geometry;
}
export function createAttackGuide(scene){
 const root=new T.Group();
 const fillMat=new T.MeshBasicMaterial({color:0xffb64f,opacity:.12,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide});
 const rimMat=new T.MeshBasicMaterial({color:0xffc36b,opacity:.88,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide});
 const fill=new T.Mesh(dynamicGeometry(segments*3),fillMat),rim=new T.Mesh(dynamicGeometry(segments*6),rimMat);
 for(const mesh of [fill,rim]){mesh.frustumCulled=false;mesh.renderOrder=6;root.add(mesh);}
 const radii=new Float32Array(segments+1),sines=new Float32Array(segments+1),cosines=new Float32Array(segments+1);
 let arc;
 function updateGeometry(game,spec){
  const angle=spec.angle*Math.PI/180,clip=attackGuideClip(game,spec);
  if(arc!==angle){
   arc=angle;
   for(let i=0;i<=segments;i++){const a=angle*(i/segments-.5);sines[i]=Math.sin(a);cosines[i]=Math.cos(a);}
  }
  for(let i=0;i<=segments;i++)radii[i]=clip(spec.yaw+angle*(i/segments-.5));
  const body=fill.geometry.getAttribute("position"),edge=rim.geometry.getAttribute("position");
  const put=(buf,index,i,r)=>buf.setXYZ(index,sines[i]*r,0,cosines[i]*r);
  for(let i=0;i<segments;i++){
   // Adjacent samples use the shorter ground-supported radius, so an arc
   // triangle cannot bridge across an atrium corner or thin closed wall.
   const r=Math.min(radii[i],radii[i+1]),inner=Math.max(0,r-.05),a=i*3,b=i*6;
   body.setXYZ(a,0,0,0);put(body,a+1,i,r);put(body,a+2,i+1,r);
   put(edge,b,i,r);put(edge,b+1,i,inner);put(edge,b+2,i+1,r);
   put(edge,b+3,i+1,r);put(edge,b+4,i,inner);put(edge,b+5,i+1,inner);
  }
  body.needsUpdate=edge.needsUpdate=true;
 }
 scene.add(root);root.visible=false;
 function hide(){root.visible=false;}
 function update(game,viewer,isGhost,yaw){
   const spec=attackGuide(game,viewer,isGhost,yaw);
   if(!spec){hide();return;}
   updateGeometry(game,spec);
   root.position.set(spec.x,spec.groundY+.035,spec.z);root.rotation.y=spec.yaw;
   const color=spec.phase==="strike"?0xff504d:spec.phase==="windup"?0xffa34b:spec.hit?0x94f6c6:0xf6db91;
   fillMat.color.setHex(color);rimMat.color.setHex(color);
   fillMat.opacity=spec.phase==="ready"?.095:spec.phase==="windup"?.20:.34;
   rimMat.opacity=spec.phase==="ready"?.6:.96;
   root.visible=true;
 }
 return {update,hide};
}
