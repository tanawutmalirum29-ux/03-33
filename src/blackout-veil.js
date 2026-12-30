import * as T from "three";
import { isCloaked } from "./ghost-powers.js";
import { height } from "./stairs.js";
import { sight } from "./floor.js";
import { ashCloud } from "./blackout-ash.js";

const {clamp,smoothstep}=T.MathUtils;
const vanishTime=.45,returnTime=.32,burstTime=.65;

// Visual dissolve only. The host owns the six-second ability, and an
// attack or ward must reveal the whole windup or stagger immediately.
export function poseVeil(root,r,state,dt){
  const v=r.veil,hidden=!!state.power||state.cloaked;
  const forced=(!hidden&&(state.attack||state.stun))||state.active===false;
  if(forced)v.amount=0;
  else v.amount=clamp(v.amount+(hidden?dt/vanishTime:-dt/returnTime),0,1);
  const passive=hidden?0:clamp(state.autoVeil||0,0,1);
  if(v.whole)v.whole.value=passive;
  // All body pieces fade together via shared alpha; no vertical burn
  // threshold for the automatic cloak. Restore opaque depth when revealed.
  if(v.whole)for(const mat of v.materials||[]){
    const blend=passive>.001;
    if(mat.transparent!==blend){mat.transparent=blend;mat.depthWrite=!blend;mat.needsUpdate=true;}
  }
  r.motion.visible=v.amount<1;
  if(v.uniform){
    root.getWorldPosition(v.origin);
    v.uniform.value.set(v.origin.x,v.origin.y,v.origin.z,v.amount);
  }
  if(!v.amount||!r.motion.visible)return;
  const surge=Math.sin(v.amount*Math.PI),fold=hidden?surge:-surge;
  r.spine.position.y-=.105*surge;
  r.spine.rotation.x+=.24*surge;
  r.spine.rotation.y+=.21*fold;
  r.head.rotation.x-=.22*surge;
  for(const arm of r.arms){
    arm.shoulder.rotation.z-=arm.side*.35*fold;
    arm.shoulder.rotation.x-=.52*surge;
    arm.elbow.rotation.x-=.61*surge;
    arm.fingers.rotation.x-=.28*surge;
  }
  if(r.glowGain)r.glowGain.value+=.78*surge;
}

// A short burst at a known visible point, independent of the moving rig.
// Never read a cloaked actor's transform, even on the host's own screen.
export function veilCue(cue,game,self,visible,hunting,dt){
  const g=game?.ghost;
  if(g?.type!=="blackout"||!g.active||!self){
    cue.hidden=null;cue.seen=false;cue.life=0;return;
  }
  const hidden=isCloaked(g),observer=!hunting&&self.job!=="blind"&&!self.hidden&&!self.downed&&self.camera==null;
  const seen=observer&&!hidden&&visible&&sight(self,g,game);
  cue.life=Math.max(0,cue.life-dt/burstTime);
  if(cue.hidden!=null&&cue.hidden!==hidden){
    cue.life=0;
    if(hunting||(hidden?observer&&cue.seen:seen)){
      cue.life=1;
      cue.entering=hidden;
    }
  }
  cue.hidden=hidden;
  cue.seen=seen;
  if(cue.seen){cue.x=g.x;cue.z=g.z;cue.floor=g.floor;cue.y=height(g);}
  if(!hunting&&cue.life&&(!observer||!sight(self,cue,game)))cue.life=0;
}

export function createVeilFX(scene,camera,materials){
  const cue={hidden:null,seen:false,life:0};
  const cloud=ashCloud(scene,materials.ash),burst=cloud.pivot;
  const lens=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{image:materials.ash.uniforms.image,progress:{value:0},direction:{value:1}},
    vertexShader:`
      varying vec2 coord;
      void main(){coord=position.xy;gl_Position=vec4(coord,0.,1.);}`,
    fragmentShader:`
      uniform float progress,direction;
      uniform sampler2D image;
      varying vec2 coord;
      void main(){
        vec2 p=coord*(.67+.17*direction*progress);
        float n=texture2D(image,p+vec2(.0,.23*progress)).b;
        float rim=max(abs(coord.x),abs(coord.y))+.18*(n-.5);
        float wave=sin(3.14159*progress);
        float edge=smoothstep(.83,1.08,rim)*wave;
        vec3 ash=mix(vec3(.016,.012,.02),vec3(.89,.22,.036),smoothstep(.61,.92,n));
        gl_FragColor=vec4(ash,.43*edge);
      }`
  }));
  lens.frustumCulled=false;lens.renderOrder=9;camera.add(lens);
  function hide(){burst.visible=lens.visible=false;}
  hide();
  function update(game,self,model,visible,hunting,third,dt,reduced){
    hide();
    veilCue(cue,game,self,visible,hunting,dt);
    if(cue.hidden&&!visible)model.userData.rig.veil.amount=1;
    if(!cue.life||reduced)return;
    const t=1-cue.life;
    if(hunting&&!third){
      lens.visible=true;
      lens.material.uniforms.progress.value=t;
      lens.material.uniforms.direction.value=cue.entering?1:-1;
      return;
    }
    burst.visible=true;
    if(hunting)burst.position.copy(model.parent.position);
    else burst.position.set(cue.x,cue.y,cue.z);
    const {particles,position,tint}=cloud;
    const spread=cue.entering?t:1-t;
    for(let i=0;i<particles.length;i++){
      const p=particles[i],a=p.angle+spread*2.41;
      const radius=.07+p.radius*.13+spread*.30;
      const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
      const y=.23+p.phase*1.57+spread*.23;
      const spark=i%3===0;
      const width=spark?.018+.029*p.size:.23+.13*p.size+spread*.12;
      const alpha=Math.sin(t*Math.PI)*(spark?-.85:.58);
      for(let j=i*4;j<i*4+4;j++){
        position.setXYZ(j,x,y,z);
        tint.setXYZ(j,width,a,alpha);
      }
    }
    position.needsUpdate=tint.needsUpdate=true;
  }
  return {hide,update};
}
