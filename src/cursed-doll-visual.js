// Stationary placed dolls are scenery, never actor rigs, nameplates,
// heartbeat models or ghost targets. One shared geometry, max four copies.
import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {makeGhostModel,poseGhost} from "./ghost-models.js";
import {height} from "./stairs.js";
export function createCursedDollProps(scene,mats){
 const group=new T.Group();group.name="placed-cursed-dolls";group.visible=false;scene.add(group);
 let template=null,props=[];
 function initialize(){
  const original=makeGhostModel(mats,"cursedDoll");
  poseGhost(original,{type:"cursedDoll",stationary:true,active:true},0,0);
  original.updateMatrixWorld(true);
  const batches=new Map();
  original.traverse(o=>{
    if(!o.isMesh)return;
    const copy=o.geometry.clone().applyMatrix4(o.matrixWorld);
    if(!batches.has(o.material))batches.set(o.material,[]);
    batches.get(o.material).push(copy);o.geometry.dispose();
  });
  template=new T.Group();
  for(const [material,geometries] of batches){
    const merged=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());
    if(merged)template.add(new T.Mesh(merged,material));
  }
  for(let i=0;i<4;i++){const obj=template.clone();obj.visible=false;group.add(obj);props.push(obj);}
 }
 function hide(){group.visible=false;}
 function update(markers,viewer){
  if(!viewer||!Array.isArray(markers)){hide();return;}
  const visible=markers.filter(m=>m?.floor===viewer.floor&&Number.isFinite(m.x)&&Number.isFinite(m.z)&&Number.isFinite(m.yaw)).slice(0,4);
  if(!visible.length){hide();return;}
  if(!template)initialize();
  group.visible=true;
  for(let i=0;i<props.length;i++){
    const item=visible[i],obj=props[i];obj.visible=!!item;
    if(item){obj.name="placed-doll:"+item.id;obj.position.set(item.x,height({...item,v2:viewer.v2}),item.z);obj.rotation.y=item.yaw;}
  }
 }
 return {group,hide,update};
}
