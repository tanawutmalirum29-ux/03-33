import * as T from "three";
import {height} from "./stairs.js";
import {INACTIVITY,inactivityPresentationMarks} from "./inactivity.js";
// Original low-poly crow silhouettes. Shared geometry/material, render-only.
// The explicit reveal view supplies the point; no actor lookup or extra data.
export function createInactivityCrows(scene){
 const bodyGeo=new T.SphereGeometry(.12,8,5),headGeo=new T.SphereGeometry(.085,7,5);
 const beakGeo=new T.ConeGeometry(.038,.11,5),wingGeo=new T.BufferGeometry();
 wingGeo.setAttribute("position",new T.Float32BufferAttribute([0,0,0,.28,.035,.06,.16,-.025,-.19,0,0,0,.16,-.025,-.19,.04,0,-.09],3));
 wingGeo.computeVertexNormals();
 const black=new T.MeshBasicMaterial({color:0x181c2c,depthTest:true});
 const wingMat=new T.MeshBasicMaterial({color:0x383755,side:T.DoubleSide,depthTest:true});
 const beakMat=new T.MeshBasicMaterial({color:0x9e86c7,depthTest:true});
 const make=(geometry,material,parent)=>{const m=new T.Mesh(geometry,material);parent.add(m);return m;};
 const groups=Array.from({length:INACTIVITY.limit},()=>{
  const root=new T.Group();root.name="inactivityCrows";root.visible=false;scene.add(root);
  const birds=Array.from({length:3},()=>{
   const bird=new T.Group();root.add(bird);
   const body=make(bodyGeo,black,bird);body.scale.set(.85,.9,1.4);
   const head=make(headGeo,black,bird);head.position.set(0,.075,.12);
   const beak=make(beakGeo,beakMat,bird);beak.rotation.x=Math.PI/2;beak.position.set(0,.065,.21);
   const wings=[-1,1].map(sign=>{const pivot=new T.Group();pivot.position.x=sign*.06;bird.add(pivot);
     const wing=make(wingGeo,wingMat,pivot);wing.scale.x=sign;return {pivot,sign};});
   return {bird,wings};
  });
  return {root,birds};
 });
 function hide(){for(const {root} of groups)root.visible=false;}
 function update(game,viewer,time,allow){
  hide();if(!allow||!viewer||game?.result||viewer.transit||viewer.worldId>0)return;
  const marks=inactivityPresentationMarks(game,viewer).filter(q=>q.inactive&&q.ttl>0&&q.floor===viewer.floor&&Number.isFinite(q.x)&&Number.isFinite(q.z));
  for(const [i,q] of marks.slice(0,INACTIVITY.limit).entries()){
   const {root,birds}=groups[i];root.visible=true;root.position.set(q.x,height({...q,v2:!!game.dorm})+2.05,q.z);
   for(const [j,{bird,wings}] of birds.entries()){
    const angle=time*2.6+j*Math.PI*2/3+q.seq*.31;
    bird.position.set(Math.cos(angle)*.62,.16+Math.sin(time*4+j)*.09,Math.sin(angle)*.62);
    bird.rotation.y=-angle;bird.rotation.z=.12;
    for(const {pivot,sign} of wings)pivot.rotation.z=sign*(.45+.65*Math.sin(time*15+j));
   }
  }
 }
 return {hide,update,groups};
}
