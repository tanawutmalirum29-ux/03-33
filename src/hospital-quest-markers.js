import * as T from "three";
import { liveMapData } from "./live-minimap.js";
import { elevation } from "./hospital-plan.js";

// Same public, survivor-visible station catalogue as the minimap. Reuse
// objects, depth test against the actual walls, and never display to hunters
// or cinematic/spectator cameras. No extra server data or render pass.
export function hospitalWorldQuestPoints(game,viewer,task=null){
 if(!game?.hospital||!viewer?.job||viewer.eliminated||viewer.escaped||viewer.camera!=null||viewer.hidden||viewer.hospitalHide||viewer.transit)return [];
 return (liveMapData(game,viewer,task)?.quest||[]).filter(q=>q.kind==="quest"||q.kind==="exit");
}
export function createHospitalQuestMarkers(scene){
 const root=new T.Group();root.visible=false;scene.add(root);
 const geo=new T.OctahedronGeometry(.087),orange=new T.MeshBasicMaterial({color:0xffb64f}),green=new T.MeshBasicMaterial({color:0x85f0b3});
 const pool=[];let lastGame,lastFloor,lastTask,lastTime=-Infinity,points=[];
 function hide(){root.visible=false;}
 function update(game,viewer,t,task){
  if(!game?.hospital||!viewer?.job||viewer.eliminated||viewer.escaped||viewer.camera!=null||viewer.hidden||viewer.hospitalHide||viewer.transit||game.result){hide();points=[];lastGame=null;return;}
  if(lastGame!==game||lastFloor!==viewer.floor||lastTask!==task?.id||t-lastTime>=.15||t<lastTime){
   points=hospitalWorldQuestPoints(game,viewer,task);lastGame=game;lastFloor=viewer.floor;lastTask=task?.id;lastTime=t;
  }
  const distinct=new Map();for(const q of points)distinct.set(q.floor+":"+q.x+":"+q.z,q);
  let i=0;for(const q of distinct.values()){
   if(!pool[i]){const mesh=new T.Mesh(geo,orange);root.add(mesh);pool.push(mesh);}
   const mesh=pool[i++];mesh.material=q.exitOpen?green:orange;mesh.scale.setScalar(q.selected?1.32:1);mesh.position.set(q.x,elevation(q.floor)+1.73+Math.sin(t*2.8)*.044,q.z);mesh.rotation.y=t;mesh.visible=true;
  }
  for(;i<pool.length;i++)pool[i].visible=false;
  root.visible=distinct.size>0;
 }
 return {hide,update};
}
