import * as T from "three";
import {height} from "./stairs.js";
import {kairosView} from "./kairos.js";
import {photoDimension} from "./world-dimension.js";
import {actorSight} from "./floor.js";

// No duplicate playable body or collision. Reusable, depth-tested clock
// traces only; the host filters the coordinates before remote delivery.
export function createKairosVisual(scene){
 const anchors=new Map(),bursts=new Map();
 const ringGeo=new T.TorusGeometry(.57,.018,6,48);
 const beadGeo=new T.BoxGeometry(.023,.018,.095);
 const headGeo=new T.SphereGeometry(.105,10,8);
 const torsoGeo=new T.CylinderGeometry(.155,.12,.40,10);
 const limbGeo=new T.CylinderGeometry(.043,.047,.34,7);
 const shardGeo=new T.OctahedronGeometry(.045,0);
 const blue=new T.MeshBasicMaterial({color:0x50d7e9,transparent:true,opacity:.66,depthWrite:false,depthTest:true});
 const ghost=new T.MeshBasicMaterial({color:0x64cfe7,transparent:true,opacity:.16,depthWrite:false,depthTest:true});
 const flash=new T.MeshBasicMaterial({color:0x9eeefa,transparent:true,opacity:.52,depthWrite:false,depthTest:true});
 function mesh(geometry,material,parent,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
 }
 function clock(id){
  let r=anchors.get(id);if(r)return r;
  const group=new T.Group(),dial=new T.Group();group.add(dial);dial.position.y=.045;
  const ring=mesh(ringGeo,blue,dial);ring.rotation.x=-Math.PI/2;
  for(let i=0;i<12;i++){const a=i*Math.PI/6,b=mesh(beadGeo,blue,dial,Math.sin(a)*.48,0,Math.cos(a)*.48);b.rotation.y=a;}
  const hands=new T.Group();dial.add(hands);const hand=mesh(beadGeo,blue,hands,0,0,.18);hand.scale.z=4.2;
  const silhouette=new T.Group();group.add(silhouette);
  mesh(headGeo,ghost,silhouette,0,1.59,0);
  mesh(torsoGeo,ghost,silhouette,0,1.27,0);
  for(const side of [-1,1]){
    const arm=mesh(limbGeo,ghost,silhouette,side*.19,1.22,0);arm.rotation.z=side*.12;
    mesh(limbGeo,ghost,silhouette,side*.08,.69,0).scale.y=1.8;
  }
  scene.add(group);r={group,dial,hands,silhouette};anchors.set(id,r);return r;
 }
 function burst(key){
  let r=bursts.get(key);if(r)return r;
  const group=new T.Group(),ring=mesh(ringGeo,flash,group);ring.rotation.x=-Math.PI/2;
  const shards=Array.from({length:12},()=>mesh(shardGeo,flash,group));
  scene.add(group);r={group,ring,shards};bursts.set(key,r);return r;
 }
 const hide=()=>{for(const r of [...anchors.values(),...bursts.values()])r.group.visible=false;};
 function update(game,self,time,{enabled=true}={}){
  hide();if(!enabled||!self||game.result)return;
  const view=kairosView(game,self);
  for(const a of view?.markers||[]){
    if(a.floor!==self.floor||photoDimension(a)!==photoDimension(self)||!actorSight(game,self,a))continue;
    const r=clock(a.id);r.group.visible=true;r.group.position.set(a.x,height(a),a.z);
    r.silhouette.rotation.y=a.yaw+Math.PI;r.hands.rotation.y=-2*Math.PI*(10-a.remaining)/10;
    r.dial.rotation.y=-time*.6;r.silhouette.position.y=.025*Math.sin(time*2);
  }
  for(const fx of view?.effects||[]){
    if(fx.floor!==self.floor||photoDimension(fx)!==photoDimension(self)||!actorSight(game,self,fx))continue;
    const r=burst(fx.id+":"+fx.side),u=Math.min(1,fx.age/.8),reversed=fx.side==="to"?1-u:u;
    r.group.visible=true;r.group.position.set(fx.x,height(fx)+.06,fx.z);
    r.ring.scale.setScalar(.5+u*1.2);
    for(let i=0;i<r.shards.length;i++){const a=i*Math.PI*2/r.shards.length+time*2;r.shards[i].position.set(Math.cos(a)*reversed*.9,.2+reversed*1.35,Math.sin(a)*reversed*.9);r.shards[i].rotation.set(time+i,time*.6,0);r.shards[i].scale.setScalar(Math.max(.05,(1-u)*1.2));}
  }
 }
 return {hide,update};
}
