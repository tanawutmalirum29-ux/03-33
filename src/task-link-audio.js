// The engineering cues are local-only. No new audible direction cue or
// remote endpoint coordinate is sent to a hunter by this presentation.
export function ownTaskLinkAudio(game,actor,ghost,taskLinkView){
  if(ghost||actor?.job!=="engineer")return null;
  const slot=Object.keys(game.players||{}).find(i=>game.players[i]===actor);
  if(slot==null)return null;
  const info=taskLinkView(game,slot,{presentationOnly:true});
  const live=info?.links?.find(l=>String(l.owner)===slot);
  const terminal=info?.endedLinks?.find(l=>String(l.owner)===slot);
  const link=live||terminal;
  return {id:link?String(link.id??link.owner)+":"+String(link.source?.id??"")+":"+String(link.target?.id??""):null,
    active:!!live,sent:Number(link?.transferred??link?.applied??link?.earned)||0,
    shock:Number(info?.shock??actor.taskLinkShock)||0};
}

export function taskLinkSoundCues(previous,next){
  if(!next)return [];
  const cues=[];
  if(next.shock>0&&!(previous?.shock>0))cues.push("taskLinkShock");
  if(next.active&&(!previous?.active||next.id!==previous.id))cues.push("taskLinkJoin");
  if(next.id&&next.id===previous?.id&&next.sent>previous.sent)cues.push("taskLinkPulse");
  // The shock recipe already has a sharp terminal arc, no duplicate sound.
  if(previous?.active&&!next.active&&!cues.includes("taskLinkShock"))cues.push("taskLinkBreak");
  return cues;
}
