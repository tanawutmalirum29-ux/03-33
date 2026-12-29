// Read-only observer: no RNG/input changes. Capture the disclosed point
// and ordinary hunter route so a lost endgame can be attributed accurately.
import {inactivityMarksFor} from "../src/inactivity.js";
import {hospitalCaseComplete} from "../src/hospital.js";
export function observeInactivityPatrol(game){
 const hunter=game.ghost,events=[],trace=[],seen=new Set();let next=0;
 const p=q=>q?{x:+q.x.toFixed(2),z:+q.z.toFixed(2),floor:q.floor}:null;
 const near=(a,b)=>a&&b&&a.floor===b.floor&&Math.hypot(a.x-b.x,a.z-b.z)<.08;
 const disclosed=new Map(),followed=new Set(),abandoned=new Set();
 function tick(){
  const t=game.team.time;if(t+1e-8<next)return;next+=.25;
  const marks=inactivityMarksFor(game,hunter);
  const end=game.hospital?hospitalCaseComplete(game.hospital):game.dorm.done.includes("report");
  for(const q of marks)if(!seen.has(q.seq)){
   seen.add(q.seq);disclosed.set(q.seq,{...q});events.push({t,seq:q.seq,event:"reveal",end,point:p(q),hunter:p(hunter),roam:p(hunter.roam),trail:p(hunter.trail)});
  }
  for(const [seq,q] of disclosed){
   if(marks.some(m=>m.seq===seq)&&!followed.has(seq)&&near(hunter.roam,q)){followed.add(seq);events.push({t,seq,event:"follow",end,point:p(q),hunter:p(hunter)});}
   if(followed.has(seq)&&!abandoned.has(seq)&&!near(hunter.roam,q)){
    abandoned.add(seq);events.push({t,seq,event:"leave",end,point:p(q),hunter:p(hunter),roam:p(hunter.roam),trail:p(hunter.trail)});
   }
  }
  if(!trace.length||t-trace.at(-1).t>=2)trace.push({t,end,pos:p(hunter),roam:p(hunter.roam),trail:p(hunter.trail),catches:hunter.catches,marks:marks.map(q=>q.seq)});
 }
 return {tick,finish:()=>({events,trace})};
}
