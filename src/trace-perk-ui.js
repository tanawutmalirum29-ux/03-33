// Presentation-only hold gesture. One pointer owns the perk button; other
// pointers remain on the movement/view canvas and cannot release this hold.
export function createTraceGesture({toLocalDelta=(x,y)=>[x,y],onStart=()=>{},onFinish=()=>{},onChange=()=>{}}={}){
 let held=null;
 function begin(source,id=null,x=0,y=0){
  if(held||!onStart())return false;
  held={source,id,x,y,cancel:false};onChange({active:true,cancel:false,source});return true;
 }
 function move(id,x,y,threshold=42){
  if(held?.source!=="pointer"||held.id!==id)return false;
  const [dx,dy]=toLocalDelta(x-held.x,y-held.y);
  // Deliberately distinct from an orbit drag: move the holding thumb
  // upward far enough to reach the red X; move back to reconsider.
  const cancel=dy<=-Math.max(24,threshold)&&Math.abs(dx)<threshold*1.8;
  if(cancel!==held.cancel){held.cancel=cancel;onChange({active:true,cancel,source:held.source});}
  return true;
 }
 function finish(source,id=null,forceCancel=false){
  if(!held||held.source!==source||held.id!==id)return false;
  const state=held;held=null;onChange({active:false,cancel:false,source:null});
  onFinish(forceCancel||state.cancel,state);return true;
 }
 function cancel(){return held?finish(held.source,held.id,true):false;}
 return {begin,move,finish,cancel,get active(){return !!held;},get source(){return held?.source;},get pointer(){return held?.id;},get cancelling(){return !!held?.cancel;}};
}
