// QA-only: inspect only recorded Kairos owner events after real host tick.
// No runtime policy or RNG is modified.
import {kairosView} from "../src/kairos.js";
import {hunters} from "../src/hunters.js";
import {distance,sight} from "../src/floor.js";
import {samePhotoDimension} from "../src/world-dimension.js";
export function observeKairosTeam(game){
 let next=0;const rows=[],events=[];const last=new Map();
 function tick(){
  const t=game.team.time;if(t+1e-8<next)return;next+=.25;
  for(const [slot,p] of Object.entries(game.players)){
   if(p.job!=="kairos")continue;
   const own=kairosView(game,p,{authoritative:true})?.own,seq=own?.event?.seq??0;
   const near=hunters(game).filter(h=>h.active&&samePhotoDimension(h,p)&&distance(h,p)<7&&sight(p,h,game)).map(h=>({type:h.type,d:+distance(h,p).toFixed(2),attack:h.attack?.phase??null}));
   const row={t:+t.toFixed(3),slot,lives:p.lives,down:!!p.downed,eliminated:!!p.eliminated,escaped:!!p.escaped,ward:p.items?.filter(q=>q.type==="ward").length,shield:p.shield,work:!!p.work,exit:!!p.exitPose,own,near};
   const old=last.get(slot);
   if(!old||seq!==(old.own?.event?.seq??0)||row.lives!==old.lives||row.down!==old.down)events.push(row);
   last.set(slot,row);rows.push(row);
  }
 }
 return {tick,finish:()=>({rows,events})};
}
