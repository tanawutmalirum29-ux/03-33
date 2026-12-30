// QA observer samples actual chosen sound/visual trails; never imported by AI.
import {hospitalClear,hospitalStairAt} from "../src/hospital-plan.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";
import {ghostCanSee} from "../src/hearing.js";
export function observeSoundRoutes(game){
 let next=0,last=null;const rows=[],drops=[];
 const point=p=>({x:p.x,z:p.z,floor:p.floor});
 function tick(){
  const t=game.team.time;if(t+1e-8<next)return;next+=.25;
  const g=game.ghost,q=g.trail;
  if(!game.hospital||g.worldId)return;
  const canSee=Object.values(game.players).some(p=>!p.downed&&!p.eliminated&&!p.escaped&&ghostCanSee(g,p,game));
  if(last&&last.ttl>.35&&(!q||Math.hypot(q.x-last.target.x,q.z-last.target.z)>2||q.floor!==last.target.floor)){
    drops.push({...last,until:t,replaced:!!q,seen:canSee,moved:Math.hypot(g.x-last.actor.x,g.z-last.actor.z)});
  }
  if(!q){last=null;return;}
  const same=q.floor===g.floor;
  const clear=hospitalClear(q.x,q.z,q.floor,game);
  const route=same&&!hospitalStairAt(g)?!!hospitalWaypoint({...g},q,game):null;
  last={t,actor:point(g),target:point(q),ttl:q.ttl,kind:q.kind??"seen",clear,route,seen:canSee};
  rows.push(last);
 }
 return {tick,finish:()=>({rows,drops})};
}
