import * as T from "three";
import {poseVault} from "./vault-pose.js";
import {poseWallBreak} from "./break-pose.js";

// Run before secondary joints (cloth, attached head, keys) are updated.
export function poseHunterObstacle(r,state){
 if(!state.vault&&!state.breakWall||state.frozen||state.stun||state.hearts===0||state.active===false)return;
 if(state.vault)poseVault(r,state);
 else poseWallBreak(r,state);
}

// In first person the full hunter is invisible. Share the articulated arm
// meshes in world space so the player sees the same prop/rail contact as
// spectators. Keep depth testing, and never draw a second fork or head.
export function createObstacleArms(scene){
 const group=new T.Group();
 group.name="obstacle-arms";group.visible=false;scene.add(group);
 let actor=null;
 const meshes=[];
 function bind(r){
  actor=r;group.clear();meshes.length=0;
  for(const a of r.arms)a.shoulder.traverse(source=>{
   if(!source.isMesh)return;
   const copy=new T.Mesh(source.geometry,source.material);
   copy.matrixAutoUpdate=false;
   group.add(copy);meshes.push({source,copy});
  });
 }
 return {
  hide(){group.visible=false;},
  show(r){
   if(actor!==r)bind(r);
   r.motion.updateWorldMatrix(true,true);
   group.visible=r.motion.visible;
   for(const {source,copy} of meshes){
    copy.visible=true;
    for(let n=source;n!==r.motion;n=n.parent)if(!n.visible){copy.visible=false;break;}
    copy.matrix.copy(source.matrixWorld);copy.matrixWorldNeedsUpdate=true;
   }
  }
 };
}
