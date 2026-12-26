// Host-owned, stationary completion breadcrumbs. These are not sound cues,
// player positions, or AI targets. Keep payload bounded and anonymous.
export const QUEST_COMPLETION_TTL=8;
export const QUEST_COMPLETION_LIMIT=8;
const floorValid=f=>[1,2,3,4,10,11,12,13].includes(f);
const pointValid=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.z)&&floorValid(q.floor);
export function publishQuestCompletion(game,point){
  if(!game||game.result||!pointValid(point))return false;
  const prior=game.questCompletionNotices??[];
  const seq=(game.questCompletionSeq||0)+1;
  game.questCompletionSeq=seq;
  // Two installations at the same panel refresh one anonymous fixed mark.
  game.questCompletionNotices=[...prior.filter(q=>q.ttl>0&&!(q.floor===point.floor&&Math.hypot(q.x-point.x,q.z-point.z)<.05)),
    {seq,x:point.x,z:point.z,floor:point.floor,ttl:QUEST_COMPLETION_TTL}].slice(-QUEST_COMPLETION_LIMIT);
  return true;
}
export function tickQuestCompletions(game,dt){
  if(!game.questCompletionNotices?.length||!Number.isFinite(dt)||dt<=0)return;
  for(const q of game.questCompletionNotices)q.ttl=Math.max(0,q.ttl-dt);
  game.questCompletionNotices=game.questCompletionNotices.filter(q=>q.ttl>1e-8);
}
export function questCompletionNotices(game){
  return (game?.questCompletionNotices??[]).filter(q=>pointValid(q)&&Number.isInteger(q.seq)&&q.seq>0&&q.ttl>0).slice(-QUEST_COMPLETION_LIMIT);
}
export const questCompletionFloor=f=>({1:"ชั้น 1",2:"ชั้น 2",3:"ชั้น 3",4:"ดาดฟ้า",10:"B1",11:"ชั้น 1",12:"ชั้น 2",13:"ดาดฟ้า"})[f]??"";
