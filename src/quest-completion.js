import {therapySilent} from "./psychologist-rules.js";
import {inactivityPresentationMarks} from "./inactivity.js";
import {mapDimension} from "./world-dimension.js";
// Host-owned, stationary completion breadcrumbs. These are not sound cues,
// player positions, or AI targets. Keep payload bounded and anonymous.
export const QUEST_COMPLETION_TTL=8;
export const QUEST_COMPLETION_LIMIT=8;
const floorValid=f=>[1,2,3,4,10,11,12,13].includes(f);
const pointValid=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.z)&&floorValid(q.floor);
export function publishQuestCompletion(game,point){
  if(!game||game.result||mapDimension(game)>0||!pointValid(point))return false;
  if(game.questFailures)game.questFailures=game.questFailures.filter(q=>!sameStation(q,point));
  const prior=game.questCompletionNotices??[];
  const seq=(game.questCompletionSeq||0)+1;
  game.questCompletionSeq=seq;
  // Two installations at the same panel refresh one anonymous fixed mark.
  game.questCompletionNotices=[...prior.filter(q=>q.ttl>0&&!(q.floor===point.floor&&Math.hypot(q.x-point.x,q.z-point.z)<.05)),
    {seq,x:point.x,z:point.z,floor:point.floor,ttl:QUEST_COMPLETION_TTL}].slice(-QUEST_COMPLETION_LIMIT);
  return true;
}
export function tickQuestCompletions(game,dt){
  if(!Number.isFinite(dt)||dt<=0)return;
  for(const key of ["questCompletionNotices","questFailures"]){
    if(!game[key]?.length)continue;
    for(const q of game[key])q.ttl=Math.max(0,q.ttl-dt);
    game[key]=game[key].filter(q=>q.ttl>1e-8);
  }
}
export function questCompletionNotices(game){
  return (game?.questCompletionNotices??[]).filter(q=>pointValid(q)&&Number.isInteger(q.seq)&&q.seq>0&&q.ttl>0).slice(-QUEST_COMPLETION_LIMIT);
}
export const questCompletionFloor=f=>({1:"ชั้น 1",2:"ชั้น 2",3:"ชั้น 3",4:"ดาดฟ้า",10:"B1",11:"ชั้น 1",12:"ชั้น 2",13:"ดาดฟ้า"})[f]??"";

// Failure alerts share the fixed station, audience and lifetime of completions,
// but never count as progress. The host alone keeps the recipient of the warning.
export function publishQuestFailure(game,point,slot,ttl=QUEST_COMPLETION_TTL,quiet=therapySilent(game?.players?.[slot],"questFail")){
  if(!game||game.result||game.drill||mapDimension(game)>0||!pointValid(point)||slot==null)return false;
  const old=game.questFailures??[];
  const seq=(game.questFailureSeq??0)+1;
  game.questFailureSeq=seq;
  game.questFailures=[...old.filter(q=>q.ttl>0&&!sameStation(q,point)),
    {seq,x:point.x,z:point.z,floor:point.floor,ttl,slot:String(slot),...(quiet?{quiet:true}:{})}].slice(-QUEST_COMPLETION_LIMIT);
  return true;
}
const sameStation=(a,b)=>a.floor===b.floor&&Math.hypot(a.x-b.x,a.z-b.z)<.05;
export function questFailures(game){
  return (game?.questFailures??[]).filter(q=>pointValid(q)&&q.ttl>0).slice(-QUEST_COMPLETION_LIMIT)
    .map(({seq,x,z,floor,ttl,quiet})=>({seq,x,z,floor,ttl,failed:true,...(quiet?{quiet:true}:{})}));
}
export function questExposureFor(game,slot){
  if(!game||slot==null)return null;
  const q=game.questFailures?.findLast(f=>f.slot===String(slot)&&f.ttl>0);
  return q?{seq:q.seq,ttl:q.ttl}:game.questExposure??null;
}
export function questMarkers(game,viewer=null){
  return [...questCompletionNotices(game),...questFailures(game),...(viewer?inactivityPresentationMarks(game,viewer):game?.inactivityMarks??[]).filter(q=>pointValid(q)&&q.inactive&&q.ttl>0)].sort((a,b)=>a.ttl-b.ttl);
}
export function questFloorBadge(marks,floor){
  if(marks.some(q=>q.floor===floor&&q.inactive))return " ◇";
  if(marks.some(q=>q.floor===floor&&q.failed))return " !";
  return marks.some(q=>q.floor===floor)?" ●":"";
}
export function drawQuestMark(svg,q,x,y){
  if(q.inactive){svg("circle",{cx:x,cy:y,r:8,fill:"#7652a9",stroke:"#e4d3ff","stroke-width":2,"data-inactivity-mark":q.seq});return svg("path",{d:"M"+(x-4)+" "+y+"l4 -3 4 3 -4 2z",fill:"#171325"});}
  if(!q.failed)return svg("circle",{cx:x,cy:y,r:6,fill:"#ff7950",stroke:"#fff4d0","stroke-width":2,"data-quest-completion":q.seq});
  svg("circle",{cx:x,cy:y,r:7,fill:"#b9103c",stroke:"#ffb5c1","stroke-width":1.5,"data-quest-failure":q.seq});
  svg("path",{d:"M"+x+" "+(y-4)+"v5m0 1.5v1.8",stroke:"#fff","stroke-width":2.2});
}
