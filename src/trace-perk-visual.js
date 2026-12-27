import * as T from "three";
import { height } from "./stairs.js";
import { TRACE,traceTargets,traceAimTarget,traceWarnings } from "./trace-perk.js";

const finite=q=>q&&[q.x,q.y,q.z,q.floor].every(Number.isFinite);
export const traceFloorLabel=f=>({1:"ชั้น 1",2:"ชั้น 2",3:"ชั้น 3",4:"ดาดฟ้า",10:"B1",11:"ชั้น 1",12:"ชั้น 2",13:"ดาดฟ้า"})[f]??"";
export function createTraceVisual(scene,doc=globalThis.document){
 const layer=doc?.getElementById("traceMarkers"),hint=doc?.getElementById("traceAimHint"),hud=doc?.getElementById("hud");
 const nodes=new Map(),point=new T.Vector3(),eye=new T.Vector3(),projections=new WeakMap();
 // Host derives current warning duration from traceChannel. Only the guest
 // actually carries a projected array, which can be reused during packet loss.
 function observe(game,t){
  const next=game?.traceWarnings;
  if(Array.isArray(next)&&!projections.has(next))projections.set(next,t);
 }
 // A real gold floor region, not merely a changing reticle. It is shown
 // only to the aiming hunter and may intentionally identify another floor.
 const ring=new T.Mesh(new T.RingGeometry(.72,1.18,32),
  new T.MeshBasicMaterial({color:0xffdf68,transparent:true,opacity:.80,depthTest:false,depthWrite:false,side:T.DoubleSide}));
 ring.rotation.x=-Math.PI/2;ring.renderOrder=80;ring.visible=false;scene.add(ring);
 const center=new T.Mesh(new T.CircleGeometry(.72,32),
  new T.MeshBasicMaterial({color:0xefd96d,transparent:true,opacity:.23,depthTest:false,depthWrite:false,side:T.DoubleSide}));
 center.rotation.x=-Math.PI/2;center.renderOrder=79;center.visible=false;scene.add(center);
 // Two bounded warning meshes. World depth remains active: a wall is still
 // opaque. The pillar is anchored to the actual host-committed landing.
 const pillarGeo=new T.CylinderGeometry(.22,.39,3.0,10,1,true);
 const pillarMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{time:{value:0}},
  vertexShader:"varying vec2 uvAt;void main(){uvAt=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:`varying vec2 uvAt;uniform float time;void main(){
    float swirl=sin(uvAt.x*38.+uvAt.y*17.-time*11.);
    float fade=smoothstep(0.,.08,uvAt.y)*(1.-smoothstep(.78,1.,uvAt.y));
    vec3 color=mix(vec3(.013,.004,.006),vec3(.91,.014,.045),smoothstep(-.42,.51,swirl));
    gl_FragColor=vec4(color,fade*(.56+.38*smoothstep(-.4,.7,swirl)));
  }`});
 const coreMat=new T.MeshBasicMaterial({color:0x16030a,transparent:true,opacity:.82,depthWrite:false});
 const baseMat=new T.MeshBasicMaterial({color:0xff183a,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide});
 const coreGeo=new T.CylinderGeometry(.12,.18,2.85,8),baseGeo=new T.RingGeometry(.32,.62,24);
 const warnings=Array.from({length:2},()=>{const group=new T.Group(),shaft=new T.Mesh(pillarGeo,pillarMat),core=new T.Mesh(coreGeo,coreMat),base=new T.Mesh(baseGeo,baseMat);
  shaft.position.y=1.52;core.position.y=1.45;base.position.y=.04;base.rotation.x=-Math.PI/2;group.add(shaft,core,base);group.visible=false;scene.add(group);return group;});
 function hideTargets(){ring.visible=center.visible=false;for(const n of nodes.values())n.hidden=true;if(layer)layer.hidden=true;if(hint)hint.hidden=true;hud?.classList.remove("traceAiming","traceTargeted");}
 function hide(){hideTargets();for(const g of warnings)g.visible=false;}
 function marker(q){
  let el=nodes.get(q.id);if(el||!layer)return el;
  el=doc.createElement("div");el.className="traceTarget";el.dataset.station=q.id;el.append(doc.createElement("i"),doc.createElement("b"));layer.append(el);nodes.set(q.id,el);return el;
 }
 function update(game,self,view,camera,allowed,t){
  observe(game,t);hide();if(!game||!self||!allowed||game.result)return null;
  pillarMat.uniforms.time.value=t;
  let i=0;
  const age=Math.max(0,t-(projections.get(game.traceWarnings)??t));
  for(const w of traceWarnings(game)||[]){
   if(i>=warnings.length)break;
   if(!w||w.floor!==self.floor||!Number.isFinite(w.x+w.z)||w.remaining<=age)continue;
   const g=warnings[i++];g.position.set(w.x,height({...w,v2:!!game.dorm})+.01,w.z);g.visible=true;
  }
  if(!view.traceAim||self.perk!=="trace"||!self.traceAiming||self.traceChannel)return null;
  hud?.classList.add("traceAiming");if(layer)layer.hidden=false;if(hint)hint.hidden=false;
  const targets=traceTargets(game,self),selected=traceAimTarget(game,self,view.yaw,view.pitch);
  camera.updateMatrixWorld();
  const ids=new Set(targets.map(q=>q.id));
  for(const [id,n] of nodes)if(!ids.has(id)){n.remove();nodes.delete(id);}
  for(const q of targets){
   if(!finite(q))continue;
   point.set(q.x,q.y,q.z);eye.copy(point).applyMatrix4(camera.matrixWorldInverse);
   if(eye.z>=-.045)continue;
   point.project(camera);if(Math.abs(point.x)>1.04||Math.abs(point.y)>1.04)continue;
   const el=marker(q);if(!el)continue;
   el.hidden=false;el.style.left=(50+point.x*50).toFixed(2)+"%";el.style.top=(50-point.y*50).toFixed(2)+"%";
   el.dataset.selected=String(q.id===selected?.id);
   const label=traceFloorLabel(q.floor)+" · "+(q.title||"ภารกิจ");
   if(el.lastElementChild.textContent!==label)el.lastElementChild.textContent=label;
  }
  if(selected&&finite(selected)){
   const y=selected.y-TRACE.markerY+.04;ring.position.set(selected.x,y,selected.z);center.position.copy(ring.position);
   ring.visible=center.visible=true;hud?.classList.add("traceTargeted");
  }
  if(hint){const message=selected?"ปล่อยเพื่อวาร์ป · "+traceFloorLabel(selected.floor)+" · "+selected.title:"ลากเพื่อเล็ง · ปล่อยเมื่อเป้าหมายเป็นสีทอง";if(hint.textContent!==message)hint.textContent=message;}
  return selected?.id??null;
 }
 return {hide,update,observe};
}
