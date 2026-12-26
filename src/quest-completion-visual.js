import * as T from "three";
import { height } from "./stairs.js";
import { questCompletionNotices, QUEST_COMPLETION_LIMIT } from "./quest-completion.js";

// A small through-wall world pin, attached only to the authored objective
// coordinate. Shared low-poly meshes are pooled, never attached to actors.
export function createQuestCompletionMarkers(scene){
  const ring=new T.RingGeometry(.19,.29,20),bar=new T.PlaneGeometry(.07,.2);
  const pins=Array.from({length:QUEST_COMPLETION_LIMIT},()=>{
    const group=new T.Group();
    const mat=new T.MeshBasicMaterial({color:0xff7950,transparent:true,opacity:.95,depthTest:false,depthWrite:false,side:T.DoubleSide});
    const make=(g,x=0,y=0,rot=0)=>{const m=new T.Mesh(g,mat);m.position.set(x,y,0);m.rotation.z=rot;m.renderOrder=10000;m.frustumCulled=false;group.add(m);};
    make(ring);make(bar,-.052,-.045,-Math.PI/4);make(bar,.055,.015,Math.PI/4);
    group.visible=false;group.name="questCompletionPin";scene.add(group);return {group,mat};
  });
  const hide=()=>{for(const pin of pins)pin.group.visible=false;};
  function update(game,viewer,camera){
    hide();
    if(!viewer||viewer.transit||game?.result)return;
    const marks=questCompletionNotices(game).filter(q=>q.floor===viewer.floor);
    marks.forEach((q,i)=>{
      const {group,mat}=pins[i];group.visible=true;
      group.position.set(q.x,height({...q,v2:!!game.dorm})+1.2,q.z);
      group.quaternion.copy(camera.quaternion);
      // Give distance a modest size compensation without altering world
      // anchor, or exposing a location on another floor.
      const d=group.position.distanceTo(camera.position);
      group.scale.setScalar(Math.max(1,Math.min(3,d/12)));
      mat.opacity=Math.min(.95,.4+q.ttl*.25);
    });
  }
  return {hide,update};
}
