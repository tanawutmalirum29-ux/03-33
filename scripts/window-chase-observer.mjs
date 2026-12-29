// Read-only QA observer, not part of the bot's decision data. Each vault is
// tracked per actor at the real host tick, including cancellations and the
// following ten seconds. Overlapping episodes are not summed as team time.
import {chaseAt} from "../src/chase-plan.js";
import {scoreSnapshot} from "../src/score-system.js";
import {sight} from "../src/floor.js";
import {samePhotoDimension} from "../src/world-dimension.js";
const round=n=>+n.toFixed(3);
export function observeWindowChases(game){
 const rows=[],active=new Map(),pending=[];
 const players=Object.entries(game.players);
 const windows=new Set(players.flatMap(([,p])=>chaseAt(game,p.floor).windows.map(w=>w.id)));
 // All authored floors, including floors that weren't used at spawn.
 for(const floor of [1,2,3,4,10,11,12,13,14,15])for(const w of chaseAt(game,floor).windows)windows.add(w.id);
 const teammateProgress=slot=>players.filter(([id])=>id!==slot).reduce((sum,[,p])=>sum+(scoreSnapshot(game,p).questPercent||0),0);
 const end=(r,p,now)=>{
  r.observedSeconds=round(now-r.start);
  r.delaySeconds=round((scoreSnapshot(game,p).delaySeconds||0)-r.delayBefore);
  r.teammateQuestPercent=round(teammateProgress(r.slot)-r.workBefore);
  r.hitWithinWindow=(p.hits||0)>r.hitsBefore||p.lives<r.livesBefore||!!p.downed||!!p.eliminated;
  delete r.delayBefore;delete r.workBefore;delete r.hitsBefore;delete r.livesBefore;
 };
 function tick(){
  const now=game.team.time;
  for(const [slot,p] of players){
   const old=active.get(slot),v=p.vault;
   if(old&&(!v||v.wallId!==old.id)){
    old.completed=Math.hypot(p.x-old.toX,p.z-old.toZ)<.15&&!p.downed&&!p.eliminated;
    old.hitDuring=(p.hits||0)>old.hitsBefore||p.lives<old.livesBefore||!!p.downed||!!p.eliminated;
    old.vaultSeconds=round(now-old.start);active.delete(slot);pending.push(old);
   }
   if(v&&windows.has(v.wallId)&&!active.has(slot)){
    const visible=[game.ghost,game.partner].filter(h=>h?.active&&h.floor===p.floor&&samePhotoDimension(h,p)&&!h.delay&&!h.stun&&!h.frozen&&sight(p,h,game)).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z));
    const h=visible[0],distance=h?Math.hypot(p.x-h.x,p.z-h.z):null;
    const r={slot,role:p.job,id:v.wallId,floor:p.floor,start:round(now),toX:v.toX,toZ:v.toZ,threatDistance:distance==null?null:round(distance),hunter:h?.type??null,attackPhase:h?.attack?.phase??null,delayBefore:scoreSnapshot(game,p).delaySeconds||0,workBefore:teammateProgress(slot),hitsBefore:p.hits||0,livesBefore:p.lives};
    rows.push(r);active.set(slot,r);
   }
  }
  for(let i=pending.length-1;i>=0;i--)if(now-pending[i].start>=10||game.result){const r=pending.splice(i,1)[0];end(r,game.players[r.slot],now);}
 }
 return {tick,finish(){const now=game.team.time;for(const r of [...active.values(),...pending]){r.completed??=false;r.hitDuring??=false;end(r,game.players[r.slot],now);}return rows;}};
}
