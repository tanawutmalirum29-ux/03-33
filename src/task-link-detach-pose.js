import * as T from "three";
// Visual-only .8s reach, grasp and unplug. The ghost model has already
// evaluated its ordinary gait/combat pose; no physics, weapon or cooldown
// fields are changed here. The same pose is driven by the replicated
// scalar on all observers and works with the model's existing rig.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=(x,a,b)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
export const taskLinkFreeArm=r=>r.type==="cursedDoll"?r.arms.find(a=>!a.weapon):r.arms[1];
export function poseTaskLinkDetach(r,state,dt=0){
  const p=clamp(Number(state.taskLinkDetach)||0,0,1);
  const active=p>0&&state.active!==false&&state.hearts!==0&&!state.stun&&!state.frozen&&!state.attack&&!state.dash&&!state.shadowActive&&!state.cursedSwapRemaining;
  const target=active?ease(p,0,.21)*(1-ease(p,.80,1)):0;
  const pull=active?ease(p,.48,.70):0;
  const k=dt>0?1-Math.exp(-dt*22):1;
  const amount=r.linkDetachPose=(r.linkDetachPose||0)+(target-(r.linkDetachPose||0))*k;
  // Never override an attack or stun if the interaction was interrupted.
  if(!active&&(state.stun||state.frozen||state.attack||state.hearts===0)){r.linkDetachPose=0;return;}
  if(amount<.001)return;
  const yaw=state.modelYaw??state.yaw??0;
  const aim=Number.isFinite(state.taskLinkDetachYaw)?Math.atan2(Math.sin(state.taskLinkDetachYaw-yaw),Math.cos(state.taskLinkDetachYaw-yaw)):0;
  const short=r.type==="cursedDoll";
  const arm=taskLinkFreeArm(r);
  if(!arm)return;
  const side=arm.side||1,turn=clamp(aim,-1.2,1.2);
  if(r.spine){
    r.spine.rotation.x+=amount*(short?.21:.19);
    r.spine.rotation.y=mix(r.spine.rotation.y,turn*.48,amount);
  }
  if(r.head){r.head.rotation.x+=amount*(short?.1:.19);r.head.rotation.y=mix(r.head.rotation.y,turn*.30,amount);}
  if(arm.clavicle)arm.clavicle.rotation.y=mix(arm.clavicle.rotation.y,-side*.12,amount);
  const reach=short?-1.25:-.92;
  arm.shoulder.rotation.x=mix(arm.shoulder.rotation.x,reach+.28*pull,amount);
  arm.shoulder.rotation.y=mix(arm.shoulder.rotation.y,-side*.11+turn*.44,amount);
  arm.shoulder.rotation.z=mix(arm.shoulder.rotation.z,side*.14,amount);
  arm.elbow.rotation.x=mix(arm.elbow.rotation.x,-.33-.96*pull,amount);
  if(arm.wrist){
    arm.wrist.rotation.x=mix(arm.wrist.rotation.x,.04-.26*pull,amount);
    arm.wrist.rotation.y=mix(arm.wrist.rotation.y,-side*.52,amount);
  }
  if(arm.fingers)arm.fingers.rotation.x=mix(arm.fingers.rotation.x,.08+.66*ease(p,.24,.42),amount);
}


// Camera-relative view of the *same* free-arm bones during a first-person
// detach. Cache one articulated copy per actual model rig; materials and
// geometry are shared. Normal depth, no camera override, no hand position
// is networked, and no mesh is created in the per-frame update.
export function createTaskLinkDetachView(camera){
  const root=new T.Group();root.name="taskLinkDetachArms";root.visible=false;camera.add(root);
  let current=null,currentRig=null;
  function init(r){
    const arm=taskLinkFreeArm(r);if(!arm)return null;
    const links=[],frame=new T.Group();root.add(frame);
    function copy(node,parent){
      const out=node.isMesh?new T.Mesh(node.geometry,node.material):new T.Group();
      parent.add(out);links.push([node,out]);for(const child of node.children)copy(child,out);
    }
    copy(arm.clavicle||arm.shoulder,frame);return {frame,links};
  }
  return {hide(){root.visible=false;},show(r){
    if(currentRig!==r){current?.frame.removeFromParent();current=init(r);currentRig=r;}
    const entry=current;if(!entry)return;entry.frame.visible=true;
    for(const [source,out] of entry.links){out.position.copy(source.position);out.quaternion.copy(source.quaternion);out.scale.copy(source.scale);out.visible=source.visible;}
    // Position shoulder just below the lens. The rig's +Z points forward;
    // the camera looks along -Z. Rotate the whole copied arm accordingly.
    const shoulder=entry.frame.children[0];shoulder.position.y=0;shoulder.position.x*=.72;
    root.position.set(0,r.type==="cursedDoll"?-.20:-.30,.035);root.rotation.set(0,Math.PI,0);root.visible=true;
  }};
}
