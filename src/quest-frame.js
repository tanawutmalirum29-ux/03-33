// A reliable begin (or fresh reconnect) already carries the recipient's
// initial overview. Never derive it from a teammate or from a previous delta.
export const QUEST_FRAME="quest-rows-1";
const rowsOf=msg=>msg.game?.hospital&&Array.isArray(msg.game.questOverview)?msg.game.questOverview:null;
export function initialQuests(msg){
  const rows=rowsOf(msg);
  return rows?JSON.parse(JSON.stringify(rows)):null;
}

export function stripQuests(msg,base){
  const rows=rowsOf(msg);
  if(!base||!rows||rows.length!==base.length)return msg;
  const changes=[];
  for(let i=0;i<rows.length;i++){
    const row=rows[i],old=base[i];
    if(Object.keys(row).length!==Object.keys(old).length||Object.keys(row).some(k=>row[k]!==old[k]))changes.push([i,row]);
  }
  if(changes.length>=rows.length)return msg;
  const {questOverview,...game}=msg.game;
  return {...msg,game,questChanges:changes};
}

export function restoreQuests(msg,base){
  if(msg?.type!=="frame"||!Object.hasOwn(msg,"questChanges"))return msg;
  const {questChanges,...frame}=msg;
  if(!base||!frame.game?.hospital||!Array.isArray(questChanges)||questChanges.length>base.length)return null;
  const rows=base.map(q=>({...q}));
  for(const change of questChanges){
    if(!Array.isArray(change)||change.length!==2)return null;
    const [i,row]=change;
    if(!Number.isInteger(i)||i<0||i>=rows.length||typeof row?.id!=="string")return null;
    rows[i]=row;
  }
  frame.game.questOverview=rows;
  return frame;
}
