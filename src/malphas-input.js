// Capture only discrete input edges, never client time, positions, damage
// or charge progress. The host measures the hold in simulation seconds.
const kinds=new Set(["start","release","cancel","bind"]);
export function sanitizeMalphasAction(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||!Object.keys(raw).every(k=>["kind","revision","yaw","pitch"].includes(k))||
   !kinds.has(raw.kind)||!Number.isSafeInteger(raw.revision)||raw.revision<0||![raw.yaw,raw.pitch].every(Number.isFinite))return null;
 return {kind:raw.kind,revision:raw.revision,yaw:raw.yaw%(2*Math.PI),pitch:Math.max(-1.24,Math.min(1.24,raw.pitch))};
}
export function mergeMalphasActions(old,added){
 const out=[];for(const raw of [...(Array.isArray(old)?old:[]),...(Array.isArray(added)?added:[added])]){
   const a=sanitizeMalphasAction(raw);if(!a||out.some(q=>q.kind===a.kind&&q.revision===a.revision))continue;
   if(out.length<4)out.push(a);
 }
 return out;
}
export function takeMalphasAction(input){
 if(!input)return null;
 const a=input.malphasActions?.shift()??input.malphasAction;
 delete input.malphasAction;if(!input.malphasActions?.length)delete input.malphasActions;
 return sanitizeMalphasAction(a);
}
export function discardMalphasActions(input){if(input){delete input.malphasAction;delete input.malphasActions;}}
export function validMalphasAction(g,a){
 if(!a||g?.type!=="malphas")return false;
 if(a.kind==="bind")return a.revision===(g.malphasBindSeq||0);
 return a.revision===(g.malphasChargeSeq||0);
}
