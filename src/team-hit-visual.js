import * as T from "three";
import { makeHuman, poseHuman } from "./human-models.js";
import { makeGhostModel, poseGhost } from "./ghost-models.js";
import { visualHuman } from "./actor-motion.js";
import { height } from "./stairs.js";
import { hunterRenderFar } from "./vision.js";

// A separate, non-interactive presentation scene owns only the short-lived
// host-authorized bodies. World geometry, voice labels, fog, lighting and
// unseen normal models never participate in this pass.
export function createTeamHitSilhouettes(renderer) {
  const scene=new T.Scene(),lens=new T.PerspectiveCamera();
  const solid=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,toneMapped:false});
  const mats={plain:solid,neon:solid,doll:solid,shroud:solid};
  const models=new Map();
  const projections=new WeakMap();
  // Guests interpolate the same last snapshot between packets. A lost or
  // delayed connection must not turn a 2s reveal into permanent clairvoyance.
  function observe(game,t){
    const next=game?.teamHitReveal;
    if(Array.isArray(next)&&!projections.has(next))projections.set(next,t);
  }
  const dispose=obj=>{
    const geometries=new Set();
    obj.traverse(node=>{if(node.geometry)geometries.add(node.geometry);});
    for(const geo of geometries)geo.dispose();
    obj.removeFromParent();
  };
  function render(entries,game,camera,dt,t){
    for(const entry of models.values())entry.obj.visible=false;
    let visible=false;
    const age=Math.max(0,t-(projections.get(game.teamHitReveal)??t));
    for(const entry of entries){
      const p=entry.actor,hunter=entry.kind==="hunter",type=hunter?p?.type:p?.job;
      if(!(entry.remaining>age)||!type||!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isFinite(p.floor)||!Number.isFinite(p.yaw))continue;
      const key=hunter?"hunter:"+Number(!!entry.secondary):"human:"+entry.slot;
      let cached=models.get(key);
      if(cached?.type!==type){
        if(cached)dispose(cached.obj);
        const obj=hunter?makeGhostModel(mats,type):makeHuman(mats,type);
        scene.add(obj);cached={obj,type};models.set(key,cached);
      }
      const obj=cached.obj;
      obj.visible=true;
      obj.position.set(p.x,height(p),p.z);
      obj.rotation.y=p.yaw+(hunter?0:Math.PI);
      if(hunter)poseGhost(obj,{...p,modelYaw:p.yaw,moving:p.motion,lookPitch:p.pitch},dt,t);
      else {
        poseHuman(obj,{...visualHuman(p,0,null),questPropsVisible:false},dt,t);
        const lamp=obj.getObjectByName("lamp");if(lamp)lamp.visible=false;
      }
      // Silhouette geometry includes the actual body, clothing and held
      // equipment, but not the blackout's disconnected ash/spark particles.
      for(const node of obj.userData.rig?.sparks||[])node.visible=false;
      visible=true;
    }
    if(!visible)return;
    // The reveal may originate on another floor or at a distant station;
    // widen only this pass's clip plane, not ordinary world visibility.
    lens.copy(camera,false);
    lens.far=hunterRenderFar(game);lens.updateProjectionMatrix();lens.updateMatrixWorld(true);
    const autoClear=renderer.autoClear;
    renderer.autoClear=false;
    try {
      renderer.clearDepth();
      renderer.render(scene,lens);
    } finally {renderer.autoClear=autoClear;}
  }
  return {observe,render};
}
