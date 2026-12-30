import * as T from "three";
import { height } from "./stairs.js";
import {INACTIVITY} from "./inactivity.js";
import { questMarkers, QUEST_COMPLETION_LIMIT } from "./quest-completion.js";

// A small through-wall world pin, attached only to the authored objective
// coordinate. Shared low-poly meshes are pooled, never attached to actors.
export function createQuestCompletionMarkers(scene){
  const ring=new T.RingGeometry(.19,.29,20),bar=new T.PlaneGeometry(.07,.2);
  // A diamond remains recognizable in monochrome and matches the minimap
  // sign; small hands connect it to the existing overhead 03:33 dial.
  const diamond=new T.RingGeometry(.17,.32,4),hand=new T.PlaneGeometry(.052,.14);
  const pins=Array.from({length:QUEST_COMPLETION_LIMIT*2+INACTIVITY.limit},()=>{
    const group=new T.Group();
    const mat=new T.MeshBasicMaterial({color:0xff7950,transparent:true,opacity:.95,depthTest:false,depthWrite:false,side:T.DoubleSide});
    const make=(g,x=0,y=0,rot=0)=>{const m=new T.Mesh(g,mat);m.position.set(x,y,0);m.rotation.z=rot;m.renderOrder=10000;m.frustumCulled=false;group.add(m);};
    make(ring);make(bar,-.052,-.045,-Math.PI/4);make(bar,.055,.015,Math.PI/4);
    make(bar,0,.045);make(bar,0,-.114);group.children[4].scale.y=.3;
    make(diamond);make(hand,.04,-.015,-1.85);make(hand,-.032,-.048,2.82);
    group.visible=false;group.name="questCompletionPin";scene.add(group);return {group,mat};
  });
  const hide=()=>{for(const pin of pins)pin.group.visible=false;};
  function update(game,viewer,camera){
    hide();
    if(!viewer||viewer.transit||game?.result)return;
    const marks=questMarkers(game,viewer).filter(q=>q.floor===viewer.floor);
    marks.forEach((q,i)=>{
      const {group,mat}=pins[i];group.visible=true;
      mat.color.setHex(q.inactive?0xc7a4ff:q.failed?0xff285e:0xff7950);
      group.children[0].visible=!q.inactive;
      group.children[1].visible=group.children[2].visible=!(q.failed||q.inactive);
      group.children[3].visible=group.children[4].visible=!!q.failed&&!q.inactive;
      group.children[5].visible=group.children[6].visible=group.children[7].visible=!!q.inactive;
      group.position.set(q.x,height({...q,v2:!!game.dorm})+(q.inactive?.95:1.2),q.z);
      group.quaternion.copy(camera.quaternion);
      // Give distance a modest size compensation without altering world
      // anchor, or exposing a location on another floor.
      const d=group.position.distanceTo(camera.position);
      // The real overhead clock is the hero visual. Keep the through-wall
      // location pin below it and smaller so it cannot cover the dial.
      group.scale.setScalar(Math.max(q.inactive?.65:1,Math.min(q.inactive?1.35:3,d/12)));
      mat.opacity=Math.min(.95,.4+q.ttl*.25);
    });
  }
  return {hide,update};
}
