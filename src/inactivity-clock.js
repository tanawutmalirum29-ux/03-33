import * as T from "three";
import {height} from "./stairs.js";
import {INACTIVITY,inactivityPresentationMarks} from "./inactivity.js";
// 03:33's own cursed-clock sign, not an animal copied from another game.
// Pooled, depth-tested geometry; the recipient's authorized reveal supplies
// the point. No independent lookups or lifetime extensions.
export function createInactivityClock(scene){
 const ringGeo=new T.RingGeometry(.275,.32,40),faceGeo=new T.CircleGeometry(.274,40);
 const tickGeo=new T.PlaneGeometry(.018,.048),handGeo=new T.PlaneGeometry(1,1);
 const shardGeo=new T.BufferGeometry();
 shardGeo.setAttribute("position",new T.Float32BufferAttribute([-.055,-.035,0,.047,-.027,0,.017,.075,0],3));
 const glow=new T.MeshBasicMaterial({color:0xc8a3ff,side:T.DoubleSide,depthTest:true});
 const face=new T.MeshBasicMaterial({color:0x231630,side:T.DoubleSide,depthTest:true});
 const red=new T.MeshBasicMaterial({color:0xff5872,side:T.DoubleSide,depthTest:true});
 const fracture=new T.LineBasicMaterial({color:0xba8ae6,depthTest:true});
 const cracks=new T.BufferGeometry().setFromPoints([
   new T.Vector3(-.23,.15,.007),new T.Vector3(-.09,.075,.007),new T.Vector3(-.04,.145,.007),
   new T.Vector3(-.04,.145,.007),new T.Vector3(.04,.035,.007),new T.Vector3(.15,.01,.007),
   new T.Vector3(.15,.01,.007),new T.Vector3(.23,-.12,.007),new T.Vector3(.17,-.17,.007)
 ]);
 const make=(geo,mat,parent)=>{const m=new T.Mesh(geo,mat);parent.add(m);return m;};
 const groups=Array.from({length:INACTIVITY.limit},()=>{
  const root=new T.Group();root.name="inactivityClock";root.visible=false;scene.add(root);
  const dial=new T.Group();root.add(dial);
  make(faceGeo,face,dial);
  const ring=make(ringGeo,glow,dial);ring.position.z=.005;
  for(let i=0;i<12;i++){
   const angle=i*Math.PI/6,m=make(tickGeo,glow,dial);
   m.position.set(Math.sin(angle)*.235,Math.cos(angle)*.235,.009);m.rotation.z=-angle;
   if(i%3===0)m.scale.set(1.55,1.3,1);
  }
  dial.add(new T.LineSegments(cracks,fracture));
  const hand=(length,width,color,angle)=>{
   const pivot=new T.Group();pivot.rotation.z=-angle;dial.add(pivot);
   const mesh=make(handGeo,color,pivot);mesh.scale.set(width,length,1);mesh.position.set(0,length*.44,.02);
   return pivot;
  };
  hand(.14,.025,glow,(3+33/60)*Math.PI/6);
  hand(.21,.02,red,33*Math.PI/30);
  const seconds=hand(.23,.012,red,0);
  const fragments=Array.from({length:3},()=>make(shardGeo,glow,dial));
  return {root,dial,seconds,fragments};
 });
 function hide(){for(const {root} of groups)root.visible=false;}
 function update(game,viewer,time,allow,camera=null){
  hide();if(!allow||!viewer||game?.result||viewer.transit||viewer.worldId>0)return;
  const marks=inactivityPresentationMarks(game,viewer).filter(q=>q.floor===viewer.floor);
  for(const [i,q] of marks.entries()){
   const {root,dial,seconds,fragments}=groups[i];root.visible=true;
   root.position.set(q.x,height({...q,v2:!!game.dorm})+2.32+.06*Math.sin(time*4+q.seq),q.z);
   if(camera)root.quaternion.copy(camera.quaternion);
   const pulse=1+.05*Math.sin(time*8+q.seq);dial.scale.setScalar(pulse);
   seconds.rotation.z=time*7+.4*Math.sin(time*13);
   for(const [j,m] of fragments.entries()){
    const angle=time*1.9+j*Math.PI*2/3+q.seq*.31;
    m.position.set(Math.cos(angle)*.42,Math.sin(angle)*.42,.015);
    m.rotation.z=-angle+time;
   }
  }
 }
 return {hide,update,groups};
}
