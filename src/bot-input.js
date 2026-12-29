// Only actors in a local exhibition have a recorder. Sample before step
// consumes one-shot requests. Nothing is attached to the network state.
const pending=new WeakMap();
export function listenBot(actor){pending.set(actor,null);}
export function recordBot(actor,input){
  if(pending.has(actor)&&input){
    const {forward,right,crouch,light,skill,photoHold,ward,use,work}=input;
    pending.set(actor,{forward,right,crouch,light,skill:skill||photoHold,ward,use,button:work?.button,
      symbol:actor.work?.buttons?.[work?.button]});
  }
}
export function takeBotInput(actor){
  const input=pending.get(actor);
  pending.set(actor,null);
  return input;
}
