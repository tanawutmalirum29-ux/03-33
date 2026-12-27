import * as T from "three";
import { createTraceWarp } from "./trace-warp.js";
import { height } from "./stairs.js";
import { TRACE,traceTargets,traceAimTarget,traceWarnings } from "./trace-perk.js";

const finite=q=>q&&[q.x,q.y,q.z,q.floor].every(Number.isFinite);
export const traceFloorLabel=f=>({1:"ชั้น 1",2:"ชั้น 2",3:"ชั้น 3",4:"ดาดฟ้า",10:"B1",11:"ชั้น 1",12:"ชั้น 2",13:"ดาดฟ้า"})[f]??"";
export function createTraceVisual(scene,doc=globalThis.document){
 const layer=doc?.getElementById("traceMarkers"),hint=doc?.getElementById("traceAimHint"),hud=doc?.getElementById("hud");
 const incoming=doc?.getElementById("traceIncoming"),warp=createTraceWarp(scene);
 let effects=false,quiet=false;
 const nodes=new Map(),point=new T.Vector3(),eye=new T.Vector3(),projections=new WeakMap();
 // Host derives current warning duration from traceChannel. Only the guest
 // actually carries a projected array, which can be reused during packet loss.
 function track(game,t){
  warp.observe(game,t);
  const next=game?.traceWarnings;
  if(Array.isArray(next)&&!projections.has(next))projections.set(next,t);
 }
 const warningAge=(game,t)=>Math.max(0,t-(projections.get(game.traceWarnings)??t));
 // The HUD follows the local survivor, even while at a workbench or on
 // CCTV. Never measure from a camera, a watched teammate or a hunter.
 function observe(game,t,player){
  track(game,t);
  if(!incoming)return;
  let near=false;
  if(game&&!game.result&&player?.job&&!player.eliminated&&!player.escaped&&!player.transit&&
     (game.traceWarnings?.length||game.ghost?.traceChannel||game.partner?.traceChannel)){
   const age=warningAge(game,t);
   near=traceWarnings(game).some(w=>w&&w.floor===player.floor&&w.remaining>age&&
    Math.hypot(w.x-player.x,w.z-player.z)<=TRACE.warningRadius);
  }
  if(incoming.hidden===near)incoming.hidden=!near;
 }
 // A real gold floor region, not merely a changing reticle. It is shown
 // only to the aiming hunter and may intentionally identify another floor.
 const ring=new T.Mesh(new T.RingGeometry(.72,1.18,32),
  new T.MeshBasicMaterial({color:0xffdf68,transparent:true,opacity:.80,depthTest:false,depthWrite:false,side:T.DoubleSide}));
 ring.rotation.x=-Math.PI/2;ring.renderOrder=80;ring.visible=false;scene.add(ring);
 const center=new T.Mesh(new T.CircleGeometry(.72,32),
  new T.MeshBasicMaterial({color:0xefd96d,transparent:true,opacity:.23,depthTest:false,depthWrite:false,side:T.DoubleSide}));
 center.rotation.x=-Math.PI/2;center.renderOrder=79;center.visible=false;scene.add(center);
 function hideTargets(){ring.visible=center.visible=false;for(const n of nodes.values())n.hidden=true;if(layer)layer.hidden=true;if(hint)hint.hidden=true;hud?.classList.remove("traceAiming","traceTargeted");}
 function hide(){hideTargets();warp.hide();effects=false;}
 function body(index,actor,model,owner,t){
  if(effects&&actor&&(model.visible||owner))warp.body(index,actor,model,owner,t,quiet);
 }
 function marker(q){
  let el=nodes.get(q.id);if(el||!layer)return el;
  el=doc.createElement("div");el.className="traceTarget";el.dataset.station=q.id;el.append(doc.createElement("i"),doc.createElement("b"));layer.append(el);nodes.set(q.id,el);return el;
 }
 function update(game,self,view,camera,allowed,t){
  track(game,t);hide();if(!game||!self||!allowed||game.result)return null;
  // suppressHaunt is always on for the hunter. It controls ambient scares,
  // not perk feedback. Only the reduced-motion preference quiets this cast.
  effects=self.job!=="blind";quiet=!!view.reduceHaunt;
  let i=0;
  const age=warningAge(game,t);
  for(const w of traceWarnings(game)||[]){
   if(i>=2)break;
   if(!w||w.floor!==self.floor||!Number.isFinite(w.x+w.z)||w.remaining<=age)continue;
   warp.warning(i++,{x:w.x,z:w.z,y:height({...w,v2:!!game.dorm}),duration:w.duration||TRACE.windup},w.remaining-age,quiet);
  }
  if(!view.traceAim||self.perk!=="trace"||!self.traceAiming||self.traceChannel)return null;
  hud?.classList.add("traceAiming");if(layer)layer.hidden=false;if(hint)hint.hidden=false;
  const targets=traceTargets(game,self),selected=view.traceCancelHover?null:traceAimTarget(game,self,view.yaw,view.pitch);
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
  if(hint){
   hint.dataset.cancel=String(!!view.traceCancelHover);
   const message=view.traceCancelHover?"ปล่อยเพื่อยกเลิก · ไม่เสียคูลดาวน์":
     selected?"ปล่อยเพื่อวาร์ป":"ลากเล็งให้เป้าเป็นสีทอง";
   if(hint.textContent!==message)hint.textContent=message;
  }
  return selected?.id??null;
 }
 return {hide,update,observe,body};
}
