import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {makeHuman,poseHuman} from "./human-models.js";
import {height} from "./stairs.js";
import {actorSight} from "./floor.js";
import {samePhotoDimension} from "./world-dimension.js";
import {RAVEN,ravenView} from "./raven.js";
export function createRavenVisual(scene,materials){
 const meshes=[];let geometry;
 const hide=()=>{for(const m of meshes)m.visible=false;};
 function bake(){const body=makeHuman(materials,"raven");poseHuman(body,{action:"ravenDodge",actionProgress:.5,moving:4},0,0);body.userData.rig.lamp.visible=false;body.updateMatrixWorld(true);
 const parts=[];body.traverseVisible(o=>{if(o.isMesh){const g=o.geometry.clone();for(const name of Object.keys(g.attributes))if(name!=="position"&&name!=="normal")g.deleteAttribute(name);parts.push(g.applyMatrix4(o.matrixWorld));}});
 const merged=mergeGeometries(parts);for(const p of parts)p.dispose();return merged;}
 function update(game,self,enabled){hide();if(!enabled||!self)return;let i=0;
 for(const q of ravenView(game,self)?.effects||[]){if(q.floor!==self.floor||!samePhotoDimension(q,self)||!actorSight(game,self,q))continue;
   let m=meshes[i];if(!m){geometry??=bake();if(!geometry)return;m=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0xd4bdd0,transparent:true,depthWrite:false,depthTest:true}));meshes.push(m);scene.add(m);}i++;
   m.visible=true;m.position.set(q.x,height(game.dorm?{...q,v2:true}:q),q.z);m.rotation.y=q.yaw+Math.PI;m.material.opacity=.28*Math.max(0,q.remaining/RAVEN.afterimage);
 }
 }
 return {hide,update};
}
