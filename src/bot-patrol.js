// Anonymous map markers are visible in a hunter's journal. They locate a
// completed station, not a survivor. Higher-level bots may use them to choose
// a nearby static search area, never to target a current worker.
import {questCompletionNotices} from "./quest-completion.js";
import {hunterLevel} from "./bot-level.js";
import {photoDimension} from "./world-dimension.js";
import {teamHunt,awayFromKnockdown} from "./hunt-tuning.js";
const decisions=new WeakMap();
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function publicPatrolChoice(game,g,points,reachable=()=>true){
 const rank=hunterLevel(game,g).rank;
 if(rank<1||photoDimension(g)||!teamHunt(game))return null;
 const memory=decisions.get(g)||{last:0,at:-Infinity};
 const now=game.team.time;
 // Don't zigzag between simultaneous notifications. A visible target or
 // an audible trail always has priority in the callers.
 if(now-memory.at<[Infinity,9,6,4][rank])return null;
 const marks=questCompletionNotices(game).filter(q=>q.seq>memory.last&&q.ttl<=8-[Infinity,2.5,1,0][rank]+1e-8);
 if(!marks.length)return null;
 const candidates=[];
 for(const mark of marks){
  for(const q of points(mark.floor)){
   if(!q||q.floor!==mark.floor||!awayFromKnockdown(game,g,q))continue;
   const fromMark=range(q,mark),fromHunter=range(g,q);
   if(fromMark<1.3||fromMark>[0,10,12,13][rank]||q.floor===g.floor&&fromHunter<2)continue;
   // Search near the last public area, balancing travel, marker age and
   // room distance. Cross-floor time is an ordinary map estimate.
   const travel=fromHunter+Math.abs(g.floor-q.floor)*16;
   if(travel>[0,46,76,Infinity][rank])continue;
   const cost=travel*.7+Math.abs(fromMark-5)+2*(8-mark.ttl);
   candidates.push({q,cost});
  }
 }
 candidates.sort((a,b)=>a.cost-b.cost);
 memory.last=Math.max(...marks.map(q=>q.seq));memory.at=now;decisions.set(g,memory);
 const chosen=candidates.slice(0,[0,4,8,12][rank]).find(({q})=>reachable(q));
 return chosen?.q??null;
}
