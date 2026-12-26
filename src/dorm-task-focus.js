// Display-only coordination. No reservation here can block, complete or
// otherwise change a host quest. Real active boards take priority; bots
// publish an intention only from the tick that actually follows a job.
const botIntent=new WeakMap();
const live=p=>!!p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&p.camera==null;
export function clearDormBotIntent(p){botIntent.delete(p);}
export function markDormBotIntent(p,id){if(p?.bot&&typeof id==="string")botIntent.set(p,id);}

// Compact, advisory survivor-only state. Never serialize bot brain/path,
// puzzle answers or other private actor data.
export function dormTaskClaims(game,isAvailable=()=>true){
 const projected=Array.isArray(game.dormTaskClaims)?game.dormTaskClaims:[];
 const result=[];
 for(const [slot,p] of Object.entries(game.players||{})){
   if(!live(p)||p.rescuing!=null)continue;
   if(p.work?.id&&isAvailable(p.work.id)){
     result.push([Number(slot),p.work.id,1]);continue;
   }
   if(!p.bot)continue;
   const key=botIntent.get(p)??projected.find(row=>Array.isArray(row)&&row[0]===Number(slot)&&row[2]===0)?.[1];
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

export function recommendDormTask(game,p,ids,isAvailable,preferred=null){
 const list=[...new Set(ids)].filter(isAvailable);
 // A viewer actually working keeps that task, even if it is an optional
 // board outside the usual suggested list.
 if(live(p)&&p.work?.id&&isAvailable(p.work.id))return p.work.id;
 const claims=dormTaskClaims(game,isAvailable);
 const slot=Object.entries(game.players||{}).find(([,a])=>a===p)?.[0];
 const mine=claims.find(([owner])=>String(owner)===slot);
 if(p?.bot&&mine)return mine[1];
 const occupied=new Set(claims.filter(([owner])=>String(owner)!==slot).map(([,id])=>id));
 const free=list.filter(id=>!occupied.has(id));
 // The user's own journal selection is helpful only while it remains a
 // real free task, or no other unclaimed available objective remains.
 if(preferred&&isAvailable(preferred)&&(!occupied.has(preferred)||!free.length))return preferred;
 if(!list.length)return null;
 // Stable distribution among human slots without creating a fake claim.
 // At scarcity, reuse an available recommendation rather than a blank
 // HUD. A single final task is correctly shown to everyone who needs it.
 const idle=Object.entries(game.players||{}).filter(([,a])=>live(a)&&!a.bot&&!(a.work?.id&&isAvailable(a.work.id))&&a.rescuing==null)
   .sort(([a],[b])=>Number(a)-Number(b));
 const index=Math.max(0,idle.findIndex(([id])=>id===slot));
 const options=free.length?free:list;
 return options[index%options.length];
}
