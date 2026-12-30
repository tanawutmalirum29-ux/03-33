// One-shot aim captured at the button edge. This message is intent only;
// the host rechecks the current stage, revision, body position and map.
const stages=new Set(["a","b","launch","attack"]);
const LIMIT=3;
export const riftStage=g=>g?.velcrossDash?"attack":g?.velcrossRift?.b?"launch":g?.velcrossRift?"b":"a";
export function sanitizeRiftAction(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||!Object.keys(raw).every(k=>["stage","revision","yaw","pitch"].includes(k))||
   !stages.has(raw.stage)||!Number.isSafeInteger(raw.revision)||raw.revision<0||![raw.yaw,raw.pitch].every(Number.isFinite))return null;
 return {stage:raw.stage,revision:raw.revision,yaw:raw.yaw%(2*Math.PI),pitch:Math.max(-1.24,Math.min(1.24,raw.pitch))};
}
export function captureRiftAction(g,aim){
 if(g?.type!=="velcross"||!aim)return null;
 return sanitizeRiftAction({stage:riftStage(g),revision:g.velcrossNotice?.seq||0,yaw:aim.yaw,pitch:aim.pitch});
}
export function riftActionMatches(g,action){
 return !!action&&g?.type==="velcross"&&action.stage===riftStage(g)&&action.revision===(g.velcrossNotice?.seq||0);
}
export function mergeRiftActions(previous,incoming){
 const out=[];
 for(const item of [...(Array.isArray(previous)?previous:[]),incoming]){
   const a=sanitizeRiftAction(item);if(!a||out.some(q=>q.revision===a.revision&&q.stage===a.stage))continue;
   if(out.length<LIMIT)out.push(a);
 }
 return out;
}
export function takeRiftAction(input){
 if(!input)return null;
 const action=input.riftActions?.shift()??input.riftAction;
 delete input.riftAction;if(!input.riftActions?.length)delete input.riftActions;
 return sanitizeRiftAction(action);
}
export function discardRiftActions(input){if(input){delete input.riftActions;delete input.riftAction;}}
