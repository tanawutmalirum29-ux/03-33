// The perk button owns one pointer. Its incremental drag is the same camera
// motion as normal orbit input, while a separate touch owns locomotion.
export function createTraceGesture({onStart=()=>{},onMove=()=>{},onFinish=()=>{},onChange=()=>{}}={}){
 let held=null;
 function begin(source,id=null,x=0,y=0){
  if(held||!onStart())return false;
  held={source,id,x,y};onChange({active:true,source});return true;
 }
 function move(id,x,y){
  if(held?.source!=="pointer"||held.id!==id)return false;
  const dx=x-held.x,dy=y-held.y;held.x=x;held.y=y;onMove(dx,dy);return true;
 }
 function finish(source,id=null,forceCancel=false){
  if(!held||held.source!==source||held.id!==id)return false;
  const state=held;held=null;onChange({active:false,source:null});onFinish(forceCancel,state);return true;
 }
 function cancel(){return held?finish(held.source,held.id,true):false;}
 return {begin,move,finish,cancel,get active(){return !!held;},get source(){return held?.source;},get pointer(){return held?.id;}};
}
