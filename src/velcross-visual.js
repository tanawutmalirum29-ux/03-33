import * as T from "three";
import {height} from "./stairs.js";
import {velcrossMarkers,riftPreview} from "./velcross-rift.js";
// Four reusable anchor slots cover a two-hunter lobby. A local preview
// is just a ground reticle computed against the same geometry as the host.
export function createVelcrossVisual(scene){
 const root=new T.Group();root.name="velcross-rifts";scene.add(root);
 const colors={a:0x5f85fa,b:0xbd75ef,preview:0xb8d4ff};
 const slots=Array.from({length:5},(_,i)=>{
   const group=new T.Group();root.add(group);group.visible=false;
   const mat=new T.MeshBasicMaterial({color:colors.a,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide});
   const ring=new T.Mesh(new T.RingGeometry(.36,.46,32),mat);ring.rotation.x=-Math.PI/2;ring.position.y=.018;group.add(ring);
   const geo=new T.BufferGeometry();
   const paths=[[-.22,0,0,-.09,.34,0,-.17,.62,0,.04,1.08,0,-.02,1.45,0,.22,1.71,0],
                [.18,0,0,.05,.33,0,.10,.71,0,-.06,.96,0,.09,1.42,0,.02,1.71,0]];
   const points=[];for(const path of paths)for(let j=0;j<path.length-3;j+=3)points.push(...path.slice(j,j+3),...path.slice(j+3,j+6));
   geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
   const crack=new T.LineSegments(geo,new T.LineBasicMaterial({color:colors.a,transparent:true,opacity:.85,depthWrite:false}));group.add(crack);
   const veil=new T.Mesh(new T.PlaneGeometry(.36,1.58),new T.MeshBasicMaterial({color:colors.a,transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide}));veil.position.y=.85;group.add(veil);
   return {group,mat,crack,veil,ring};
 });
 let prevPreview=null,lastPreview=-Infinity,previewKey="";
 function draw(s,p,key,t,viewYaw){
   s.group.visible=!!p;if(!p)return;
   s.group.position.set(p.x,height(p),p.z);
   s.mat.color.setHex(colors[key]);s.crack.material.color.copy(s.mat.color);s.veil.material.color.copy(s.mat.color);
   s.crack.visible=s.veil.visible=key!=="preview";
   s.group.rotation.y=viewYaw||0;
   s.mat.opacity=(key==="preview"?.62:.70+.12*Math.sin(t*3+(key==="b"?1.4:0)))*(p.remaining!=null?Math.min(1,p.remaining/2):1);
   s.veil.material.opacity=.13+.035*Math.sin(t*5);
 }
 return {
   hide(){for(const s of slots)s.group.visible=false;},
   update(game,viewer,aim,t){
     if(!game||!viewer||game.result)return;
     const markers=game.velcrossRifts??velcrossMarkers(game,viewer);
     for(let i=0;i<4;i++)draw(slots[i],markers[i],markers[i]?.key,t,aim?.yaw);
     const key=viewer.type==="velcross"&&!viewer.velcrossRift?.b&&!viewer.recharge&&!viewer.skillLock&&!viewer.stun&&!viewer.frozen?
       [Math.round(viewer.x*12),Math.round(viewer.z*12),viewer.floor,Math.round((aim?.yaw||0)*32),Math.round((aim?.pitch||0)*32)].join(":"):"";
     if(!key)prevPreview=null;
     else if((key!==previewKey&&t-lastPreview>.075)||t-lastPreview>.25){
       lastPreview=t;prevPreview=riftPreview(game,viewer,(aim?.yaw||0)+Math.PI,aim?.pitch||0);
     }
     previewKey=key;draw(slots[4],key?prevPreview:null,"preview",t,aim?.yaw);
   }
 };
}
