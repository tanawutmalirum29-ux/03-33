import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {makeGhostModel,poseGhost} from "./ghost-models.js";
import {height} from "./stairs.js";

// Four static markers share one baked model. Only a selected marker
// borrows a skeleton for the one-second windup (at most one per hunter).
// These remain scenery and never enter AI, heartbeat or combat queries.
export function createCursedDollProps(scene,mats,make=()=>makeGhostModel(mats,"cursedDoll")){
  const group=new T.Group();group.name="placed-cursed-dolls";group.visible=false;scene.add(group);
  const props=[],active=[];
  function initialize(){
    const original=make();
    poseGhost(original,{type:"cursedDoll",stationary:true,active:true},0,0);
    original.updateMatrixWorld(true);
    const batches=new Map();
    // Do not bake hidden blood, impact drops or swap threads into the prop.
    original.traverseVisible(o=>{
      if(!o.isMesh)return;
      const copy=o.geometry.clone().applyMatrix4(o.matrixWorld);
      if(!batches.has(o.material))batches.set(o.material,[]);
      batches.get(o.material).push(copy);
    });
    const template=new T.Group();
    for(const [material,geometries] of batches){
      const merged=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());
      template.add(new T.Mesh(merged,material));
    }
    for(let i=0;i<4;i++){
      const obj=template.clone();obj.visible=false;group.add(obj);props.push(obj);
    }
    active.push(original);
  }
  function hide(){group.visible=false;}
  function update(markers,viewer){
    if(!viewer||!Array.isArray(markers)){hide();return;}
    const visible=markers.filter(m=>m?.floor===viewer.floor&&Number.isFinite(m.x)&&Number.isFinite(m.z)&&Number.isFinite(m.yaw)).slice(0,4);
    if(!visible.length){hide();return;}
    if(!props.length)initialize();
    group.visible=true;
    for(const rig of active)rig.visible=false;
    let used=0;
    for(const [i,obj] of props.entries()){
      const item=visible[i];obj.visible=!!item;
      if(!item)continue;
      obj.name="placed-doll:"+item.id;obj.position.set(item.x,height({...item,v2:viewer.v2}),item.z);
      obj.rotation.y=item.yaw;
      const swap=item.swapRemaining>0&&used<2;
      for(const child of obj.children)if(child.isMesh)child.visible=!swap;
      if(!swap)continue;
      const rig=active[used]??=make();used++;
      if(rig.parent!==obj)obj.add(rig);
      rig.visible=true;
      poseGhost(rig,{type:"cursedDoll",stationary:true,active:true,cursedSwapRemaining:item.swapRemaining},0,0);
    }
  }
  return {group,hide,update};
}

// A camera-relative copy of just the articulated arms. Geometry, textures,
// strike, wipe and stain timing come from the same rig as the world model.
export function createForkView(camera,mats){
  const anchor=new T.Group(),links=[],turn=new T.Quaternion(),euler=new T.Euler();
  anchor.name="cursed-doll-arms";anchor.visible=false;camera.add(anchor);
  function copy(node,parent){
    const obj=node.isMesh?new T.Mesh(node.geometry,mats.cursedDoll||mats.plain):new T.Group();
    parent.add(obj);links.push([node,obj]);
    for(const child of node.children)copy(child,obj);
  }
  return {
    hide(){anchor.visible=false;},
    show(r){
      if(!links.length)for(const arm of r.arms)copy(arm.clavicle,anchor);
      for(const [source,target] of links){
        target.position.copy(source.position);target.quaternion.copy(source.quaternion);
        target.scale.copy(source.scale);target.visible=source.visible;
      }
      for(const clavicle of anchor.children){
        clavicle.position.y=0;
        const upper=clavicle.children[0],side=Math.sign(clavicle.position.x);
        const lower=upper.children.find(child=>child.isGroup);
        if(side<0)upper.rotation.x+=.25*(1-r.viewReach);
        // Close the arms across the lens as the world pose opens out.
        // This keeps the fork in frame even at a narrow field of view.
        if(r.viewSwap){
          const beat=Math.sin(2*Math.PI*r.viewTime);
          upper.quaternion.slerp(turn.setFromEuler(euler.set(-1.27+.14*side,-side*(.57+.34*beat),side*.1,"YXZ")),r.viewSwap);
          lower.quaternion.slerp(turn.setFromEuler(euler.set(-.84-.27*beat,0,0)),r.viewSwap);
        }
      }
      anchor.position.set(0,-.217+r.viewLift,.045-.074*r.viewReach);
      anchor.rotation.set(r.viewPitch,Math.PI+r.viewYaw,r.viewRoll,"YXZ");
      anchor.visible=true;
    }
  };
}
