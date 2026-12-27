// Display-only coordination. No reservation here can block, complete or
// otherwise change a host quest. Real active boards take priority; bots
// publish an intention only from the tick that actually follows a job.
const botIntent=new WeakMap();
const live=p=>!!p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.adrenalinePending&&!p.guardDash&&p.camera==null;
export function clearDormBotIntent(p){botIntent.delete(p);}
export function markDormBotIntent(p,id,time){if(p?.bot&&typeof id==="string"&&Number.isFinite(time))botIntent.set(p,{id,time});}

// Compact, advisory survivor-only state. Never serialize bot brain/path,
// puzzle answers or other private actor data.
export function dormTaskClaims(game,isAvailable=()=>true){
 const projected=Array.isArray(game.dormTaskClaims)?game.dormTaskClaims:[];
 const result=[];
 for(const [slot,p] of Object.entries(game.players||{})){
   if(!live(p)||p.rescuing!=null)continue;
   const active=p.exitPose?.id??p.work?.id;
   if(active&&isAvailable(active)){
     result.push([Number(slot),active,1]);continue;
   }
   if(!p.bot)continue;
   const intent=botIntent.get(p);
   const key=intent&&intent.time===game.team?.time?intent?.id:projected.find(row=>Array.isArray(row)&&row[0]===Number(slot)&&row[2]===0)?.[1];
   if(key&&isAvailable(key))result.push([Number(slot),key,0]);
 }
 // Human may start a board later in the same host frame as an earlier
 // bot navigated toward it. Active work always wins that transient clash.
 const byTask=new Map();
 for(const row of result){
   const prior=byTask.get(row[1]);
   if(!prior||row[2]>prior[2])byTask.set(row[1],row);
 }
 return [...byTask.values()].sort((a,b)=>a[0]-b[0]);
}

export function recommendDormTask(game,p,ids,isAvailable,preferred=null,primary=ids){
 const list=[...new Set(ids)].filter(isAvailable);
 // Own real board always wins, but a remote ally's board never wins over
 // an available unworked job. A bot walking toward a board is advisory.
 const own=p?.exitPose?.id??p?.work?.id;
 if(live(p)&&own&&isAvailable(own))return own;
 const claims=dormTaskClaims(game,isAvailable);
 const slot=Object.entries(game.players||{}).find(([,a])=>a===p)?.[0];
 const others=claims.filter(([owner])=>String(owner)!==slot);
 const occupied=new Set(others.map(([,id])=>id));
 const working=new Set(others.filter(row=>row[2]===1).map(([,id])=>id));
 const free=list.filter(id=>!occupied.has(id));
 const notWorking=list.filter(id=>!working.has(id));
 const options=free.length?free:notWorking.length?notWorking:list;
 // Manual focus must obey the same priority, including supplemental
 // boards not in the narrower story/AI list.
 if(preferred&&options.includes(preferred))return preferred;
 if(!options.length)return null;
 const core=new Set(primary),priority=options.filter(id=>core.has(id)),extra=options.filter(id=>!core.has(id));
 // Distribute across primary first, then more useful open jobs, rather
 // than modulo-wrapping onto an already assigned board unnecessarily.
 const ordered=[...priority,...extra];
 const idle=Object.entries(game.players||{}).filter(([,a])=>live(a)&&!a.bot&&!((a.exitPose?.id??a.work?.id)&&isAvailable(a.exitPose?.id??a.work?.id))&&a.rescuing==null)
   .sort(([a],[b])=>Number(a)-Number(b));
 const index=Math.max(0,idle.findIndex(([id])=>id===slot));
 return ordered[index%ordered.length];
}
