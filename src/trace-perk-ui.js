// The perk button owns one pointer. Its incremental drag is the same camera
// motion as normal orbit input, while a separate touch owns locomotion.
// Compare client coordinates with the rendered circle. This still works
// under pointer capture, viewport scaling and a rotated portrait playfield.
export function insideTraceCancel({left,top,width,height},x,y){
 if(!(width>0&&height>0))return false;
 return ((x-left)/width-.5)**2+((y-top)/height-.5)**2<=.25;
}
export function createTraceGesture({overCancel=()=>false,onStart=()=>{},onMove=()=>{},onFinish=()=>{},onChange=()=>{}}={}){
 let held=null;
 function begin(source,id=null,x=0,y=0){
  if(held||!onStart())return false;
  held={source,id,x,y,cancel:false};onChange({active:true,source,cancel:false});return true;
 }
 function move(id,x,y){
  if(held?.source!=="pointer"||held.id!==id)return false;
  const dx=x-held.x,dy=y-held.y;held.x=x;held.y=y;
  const cancel=overCancel(x,y);
  if(held.cancel!==cancel){
   held.cancel=cancel;
   onChange({active:true,source:held.source,cancel});
  }else if(!cancel)onMove(dx,dy);
  return true;
 }
 function finish(source,id=null,forceCancel=false){
  if(!held||held.source!==source||held.id!==id)return false;
  const state=held;held=null;onChange({active:false,source:null,cancel:false});onFinish(forceCancel||state.cancel,state);return true;
 }
 function cancel(){return held?finish(held.source,held.id,true):false;}
 return {begin,move,finish,cancel,get active(){return !!held;},get source(){return held?.source;},get pointer(){return held?.id;}};
}
