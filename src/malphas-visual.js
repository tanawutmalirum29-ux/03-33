import * as T from "three";
import {height} from "./stairs.js";
import {MALPHAS,malphasMarksFor,malphasBindPreview} from "./malphas.js";
export function createMalphasVisual(scene){
 const root=new T.Group();root.name="malphas-soul-bind";scene.add(root);
 const slots=Array.from({length:5},(_,i)=>{
   const g=new T.Group();root.add(g);g.visible=false;
   const mat=new T.MeshBasicMaterial({color:i===4?0xf7ca91:0xdb6b46,side:T.DoubleSide,transparent:true,opacity:.75,depthWrite:false});
   const r=new T.Mesh(new T.RingGeometry(MALPHAS.bindRadius-.066,MALPHAS.bindRadius,56),mat);r.rotation.x=-Math.PI/2;r.position.y=.024;g.add(r);
   const inner=new T.Mesh(new T.RingGeometry(.22,.29,28),mat);inner.rotation.x=-Math.PI/2;inner.position.y=.027;g.add(inner);
   const spokes=new T.Group();g.add(spokes);
   for(let j=0;j<5;j++){
     const line=new T.Mesh(new T.PlaneGeometry(.035,1.03),mat);line.rotation.x=-Math.PI/2;line.rotation.z=j*Math.PI*2/5;line.position.set(Math.sin(-line.rotation.z)*.82,.028,Math.cos(-line.rotation.z)*.82);spokes.add(line);
   }
   const jewel=new T.Mesh(new T.OctahedronGeometry(.12),mat);jewel.position.y=.18;g.add(jewel);return {g,mat,jewel};
 });
 let prev=null,key="",last=-Infinity;
 const draw=(s,p,t,preview=false)=>{s.g.visible=!!p;if(!p)return;s.g.position.set(p.x,height(p),p.z);s.mat.opacity=preview?.55:(.58+.12*Math.sin(t*3))*Math.min(1,p.remaining);s.jewel.rotation.y=t*2;s.jewel.visible=!preview;};
 return {hide(){for(const s of slots)s.g.visible=false;},update(game,viewer,aim,t){
   if(!game||!viewer||game.result)return;
   const marks=malphasMarksFor(game,viewer);for(let i=0;i<4;i++)draw(slots[i],marks[i],t);
   const k=viewer.type==="malphas"&&!viewer.recharge&&!viewer.malphasCharge&&!viewer.skillLock&&!viewer.stun&&!viewer.frozen?
      [viewer.floor,Math.round(viewer.x*8),Math.round(viewer.z*8),Math.round((aim?.yaw||0)*32),Math.round((aim?.pitch||0)*32)].join(":"):"";
   if(!k)prev=null;else if((k!==key&&t-last>.075)||t-last>.25){last=t;prev=malphasBindPreview(game,viewer,(aim?.yaw||0)+Math.PI,aim?.pitch||0);}
   key=k;draw(slots[4],k?prev:null,t,true);
 }};
}
