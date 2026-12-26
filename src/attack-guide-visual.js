import * as T from "three";
import { height } from "./stairs.js";
import { attackGuide } from "./attack-guide.js";

export function createAttackGuide(scene){
 const root=new T.Group(),pool=new Map();
 const fillMat=new T.MeshBasicMaterial({color:0xffb64f,opacity:.12,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide});
 const rimMat=new T.MeshBasicMaterial({color:0xffc36b,opacity:.88,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide});
 const fill=new T.Mesh(new T.BufferGeometry(),fillMat),rim=new T.Mesh(new T.BufferGeometry(),rimMat);
 for(const mesh of [fill,rim]){mesh.rotation.x=-Math.PI/2;mesh.renderOrder=6;root.add(mesh);}
 scene.add(root);root.visible=false;
 function hide(){root.visible=false;}
 function update(game,viewer,isGhost,yaw){
   const spec=attackGuide(game,viewer,isGhost,yaw);
   if(!spec){hide();return;}
   const key=spec.reach+":"+spec.angle;
   if(!pool.has(key)){
     const len=spec.angle*Math.PI/180,start=-Math.PI/2-len/2;
     pool.set(key,[new T.CircleGeometry(spec.reach,40,start,len),new T.RingGeometry(spec.reach-.05,spec.reach,40,1,start,len)]);
   }
   [fill.geometry,rim.geometry]=pool.get(key);
   root.position.set(spec.x,height(spec)+.035,spec.z);root.rotation.y=spec.yaw;
   const color=spec.phase==="strike"?0xff504d:spec.phase==="windup"?0xffa34b:spec.hit?0x94f6c6:0xf6db91;
   fillMat.color.setHex(color);rimMat.color.setHex(color);
   fillMat.opacity=spec.phase==="ready"?.095:spec.phase==="windup"?.20:.34;
   rimMat.opacity=spec.phase==="ready"?.6:.96;
   root.visible=true;
 }
 return {update,hide};
}
