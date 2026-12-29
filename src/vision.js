import {dormPlan} from "./dorm-scope.js";
import { plans } from "./dorm-plan.js";
import { hospitalPlan,hospitalPlans,elevation,grounds,outlines } from "./hospital-plan.js";
import { listenPulse } from "./listen-perk.js";
import {isCloaked} from "./ghost-powers.js";
import {hunterRenderable,hunterVisible} from "./hearing.js";
import * as T from "three";
import { actorLayer, distance, together, walls, sight } from "./floor.js";
import { ECHO, revealed, wave, blindClarity } from "./echo.js";

function mapViewFar(parts){
  const minX=Math.min(...parts.map(q=>q.x-q.w/2)),maxX=Math.max(...parts.map(q=>q.x+q.w/2));
  const minZ=Math.min(...parts.map(q=>q.z-q.d/2)),maxZ=Math.max(...parts.map(q=>q.z+q.d/2));
  return Math.max(52,Math.ceil(Math.hypot(maxX-minX,maxZ-minZ)+16));
}
const CLASSIC_VIEW_FAR=mapViewFar(walls);
const V2_VIEW_FAR=mapViewFar(Object.values(plans).flatMap(p=>p.walls));

// Clip planes must enclose the finite authored map plus its scenery; they
// are not a gameplay sight radius. Preserve the original human/cane lens.
const extent=(points)=>{
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  return Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs));
};
const hospitalFar=Math.ceil(extent([...grounds,...Object.values(outlines).flat()])+64);
export function hunterRenderFar(game){return game?.hospital?hospitalFar:game?.dorm?V2_VIEW_FAR:CLASSIC_VIEW_FAR;}

// The projected edges stay behind the actor silhouettes, even through walls.
export function createVision(scene, camera, u) {
  u.voicePulses??={value:Array.from({length:4},()=>new T.Vector4())};
  u.voiceFloors??={value:new T.Vector4()};
  u.time??={value:0};
  const group = new T.Group();
  function outlineGeometry(boxes){
  const points = [];
  for (const { x,z,w,d,cos=1,sin=0 } of boxes) {
    const corners = [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([u,v])=>[x+cos*u-sin*v,z+sin*u+cos*v]);
    corners.forEach(([a,b], i) => {
      const [c,e] = corners[(i+1)%4];
      for (const y of [0.03, 2.6]) points.push(a,y,b,c,y,e);
      points.push(a,0,b,a,2.6,b);
    });
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  return geometry;
  }
  const geometry=outlineGeometry(walls),dormWires={},hospitalWires={};
  const wire = new T.LineSegments(geometry, new T.ShaderMaterial({
    uniforms: { pulse: u.pulse, voicePulses:u.voicePulses, voiceFloors:u.voiceFloors, viewerFloor:{value:0}, time:u.time }, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: `varying vec2 at;
      void main(){ at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec4 pulse, voicePulses[4], voiceFloors; uniform float viewerFloor, time; varying vec2 at;
      void main(){
        float wave = pulse.z - distance(at, pulse.xy);
        float a=wave>=0.?pulse.w*(0.18+0.72*exp(-wave*1.4)):0.;
        for(int i=0;i<4;i++){
          vec4 v=voicePulses[i];
          if(v.w<=0.||abs(viewerFloor-voiceFloors[i])>.5)continue;
          float d=distance(at,v.xy),mask=v.w*(1.-smoothstep(v.z*.48,v.z,d));
          a=max(a,mask*(.22+.65*pow(.5+.5*cos(d*5.-time*10.),4.)));
        }
        if(a<.005)discard;
        gl_FragColor=vec4(0.89,0.97,1.,a);
      }`,
  }));
  wire.renderOrder = 2;
  group.add(wire);
  scene.add(group);
  const scanRing=new T.Mesh(new T.RingGeometry(.97,1,64),new T.MeshBasicMaterial({color:0x8bcbe0,transparent:true,opacity:.43,depthTest:false,depthWrite:false,side:T.DoubleSide}));
  scanRing.rotation.x=-Math.PI/2;scanRing.renderOrder=3;scanRing.visible=false;scene.add(scanRing);

  const cane = new T.Group();
  for (const [y,length,r,color] of [[0,0.75,0.011,0xd8d8d8],[0.4,0.11,0.019,0x4a4a4a],[-0.45,0.16,0.012,0x5d5d5d]]) {
    const part = new T.Mesh(new T.CylinderGeometry(r,r,length,9),new T.MeshBasicMaterial({color,depthTest:false,transparent:true}));
    part.position.y = y;
    part.renderOrder = 6;
    cane.add(part);
  }
  camera.add(cane);
  const ghostColor=Symbol("visible ghost-perspective actor");
  const actorMaterials=new WeakMap();
  function originalColor(mat){
    if(Array.isArray(mat))return mat.map(originalColor);
    if(!mat?.uniforms?.actorVision)return mat;
    if(!actorMaterials.has(mat)){
      const copy=mat.clone();copy.uniforms={...mat.uniforms,actorVision:{value:1}};
      actorMaterials.set(mat,copy);
    }
    return actorMaterials.get(mat);
  }
  const ally = new T.MeshBasicMaterial({ color: 0xb2cbd2, transparent: true, opacity: 0.90, depthTest: false, depthWrite: false });
  const spectre = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94, depthTest: false, depthWrite: false });
  // Blind perception is a soft, anonymous impression rather than a
  // fully detailed character painted gray. A single camera-facing shader
  // replaces the detailed body (including equipment and face).
  const muted = new T.MeshBasicMaterial({colorWrite:false, depthWrite:false, depthTest:false});
  // A cane hit reveals the actual animated geometry as a crisp, uniform
  // silhouette, not the ordinary soft impression. No textures or labels.
  const blindMaterials=new Map();
  function blindMaterial(ghost,echo,alpha){
    // Quantize the distance fade into shared materials; no allocations per
    // frame or per actor. Passive models still respect real wall depth.
    const level=Math.max(1,Math.min(16,Math.round(alpha*16))),key=[ghost,echo,level].join(":");
    if(!blindMaterials.has(key))blindMaterials.set(key,new T.MeshBasicMaterial({
      color:ghost?0xffffff:0xb2cbd2,transparent:true,opacity:level/16,depthTest:!echo,depthWrite:false
    }));
    return blindMaterials.get(key);
  }
  const hazeMaterial = new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,uniforms:{strength:{value:1}},
    vertexShader:`varying vec2 v;
      void main(){
        v=uv*2.-1.;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(center+vec4(position.xy,0.,0.));
      }`,
    fragmentShader:`uniform float strength; varying vec2 v;
      float form(vec2 p,vec2 c,vec2 r){
        return 1.-smoothstep(.68,1.28,length((p-c)/r));
      }
      void main(){
        // Broad, diffused head and body with indistinct shoulders/legs.
        float head=form(v,vec2(0.,.53),vec2(.32,.24));
        float body=form(v,vec2(0.,.02),vec2(.58,.48));
        float lower=form(v,vec2(0.,-.48),vec2(.37,.43));
        float mask=max(head,max(body,lower*.84));
        float depthFade=1.-.46*smoothstep(2.,5.5,gl_FragCoord.w>0.?1./gl_FragCoord.w:8.);
        gl_FragColor=vec4(vec3(.47),mask*depthFade*.37*strength);
      }`,
  });
  const original = new WeakMap(), impressions=new WeakMap();
  function appearance(obj, material) {
    const existing=impressions.get(obj);
    if(existing)existing.visible=false;
    if (obj.userData.mode === material) return;
    obj.userData.mode = material;
    obj.traverse((part) => {
      if (!part.isMesh || part.userData.blindImpression || part.userData.hopeEye) return;
      if (!original.has(part)) original.set(part, part.material);
      part.material = material===ghostColor?originalColor(original.get(part)):material || original.get(part);
      part.renderOrder = material&&material!==ghostColor ? 4 : 0;
    });
  }
  function impression(obj,ghost,shape,hazeStrength) {
    appearance(obj,shape>0.04?blindMaterial(ghost,false,shape):muted);
    let haze=impressions.get(obj);
    if(!haze) {
      const [w,h,y]=obj.userData.blindSize??(ghost?[1.7,2.65,1.20]:[1.3,2.16,.94]);
      haze=new T.Mesh(new T.PlaneGeometry(w,h),hazeMaterial);
      haze.userData.blindImpression=true;
      haze.name="blind-impression";
      haze.position.y=y;
      haze.frustumCulled=false;
      haze.onBeforeRender=()=>{hazeMaterial.uniforms.strength.value=haze.userData.strength;hazeMaterial.uniformsNeedUpdate=true;};
      obj.add(haze);impressions.set(obj,haze);
    }
    haze.renderOrder=0;
    haze.userData.strength=hazeStrength;haze.visible=hazeStrength>.02;
  }
  let thirdPerson=false;
  function update(self, voices=[], third=false, hospital, dorm) {
    thirdPerson=third;
    const blind = self?.job === "blind";
    if(u.ghostSight)u.ghostSight.value=Number(!!self?.type&&!self?.job);
    const scan=!blind&&self?.type?listenPulse(self):null;
    const pulse = (blind && wave(self, self))||scan;
    scanRing.visible=!!scan&&scan.radius>.1;
    if(scanRing.visible){scanRing.position.set(scan.x,(hospitalPlans[scan.floor]?elevation(scan.floor):(scan.floor-3)*3.8)+.06,scan.z);scanRing.scale.setScalar(scan.radius);}
    group.visible = !!pulse || !!(blind&&voices.some(v=>v.floor===self.floor));
    wire.geometry=hospitalPlans[self?.floor]?(hospitalWires[(hospital?.profileId??"full")+self.floor]??=outlineGeometry(hospitalPlan(hospital,self.floor).walls)):self?.v2?(dormWires[(dorm?.profileId??"full")+self.floor]??=outlineGeometry(dormPlan(dorm,self.floor).walls)):geometry;
    wire.material.uniforms.viewerFloor.value=(self?.v2||hospitalPlans[self?.floor])?self.floor:Number(self?.floor===2);
    for(let i=0;i<4;i++){
      const v=blind?voices[i]:null;
      u.voicePulses.value[i].set(v?.x||0,v?.z||0,v?.radius||0,v?.strength||0);
      u.voiceFloors.value.setComponent(i,(self?.v2||hospitalPlans[self?.floor])?(v?.floor||0):Number(v?.floor===2));
    }
    group.position.y = hospitalPlans[self?.floor]?elevation(self.floor):((self?.floor||3)-3)*3.8;
    u.blind.value = Number(blind);
    u.pulse.value.set(pulse?.x || 0, pulse?.z || 0, pulse?.radius || 0, pulse ? Math.min(1,pulse.remaining * 2) : 0);
    cane.visible = blind && !third && !self.hidden && self.camera == null;
    const strike = blind&&pulse ? Math.max(0,1 - (ECHO.duration - self.power) * 2.8) : 0;
    cane.position.set(0.29,-0.29 - strike*0.09,-0.69);
    cane.rotation.set(1.11 - strike * 0.42,0.24,-0.57);
  }
  function actor(obj, game, self, target, ghost, voiceEcho=false) {
    if ((ghost&&target!==self&&isCloaked(target))||target?.eliminated) { obj.visible = false; appearance(obj,null); return false; }
    const visible = !!target && !target.hidden && !target.obscured && target !== self &&
      (self.job==="blind"?together(self,target):actorLayer(game,self,target));
    // Only the timed cane echo is allowed to pass through walls or floors.
    const outline = !!target && target !== self && revealed(game,self,target);
    const blind = self.job === "blind";
    if(self===game.ghost){
      // In third person use the lens depth buffer for partial cover.
      // Applying a second eye-based test here pops the whole mesh away.
      obj.visible=!ghost&&target!==self&&(thirdPerson?hunterRenderable:hunterVisible)(self,target,game);
      appearance(obj,obj.visible?ghostColor:null);
      return true;
    }
    const voiceOutline=blind&&voiceEcho&&visible;
    obj.visible = outline || voiceOutline || (visible && ((!ghost || (target.active && (!target.delay||target.rescueRecovery))) &&
      (!blind || distance(self, target) <= (ghost?ECHO.ghostRange:ECHO.range) && sight(self,target,game))));
    if(blind&&obj.visible){
      const metres=outline?Math.hypot(self.x-target.x,self.z-target.z,(self.floor-target.floor)*3.8):distance(self,target);
      const clarity=blindClarity(metres,ghost,outline||voiceOutline);
      if(outline||voiceOutline)appearance(obj,blindMaterial(ghost,true,clarity.shape));
      else if(obj.userData.blindSize)impression(obj,ghost,0,1);
      else impression(obj,ghost,clarity.shape,clarity.haze);
    }
    else appearance(obj, outline ? (ghost ? spectre : ally) : null);
    return !!outline || blind;
  }
  // Actor-view shaders cloned from model-owned materials must be disposed
  // when that model is replaced. Shared world material clones stay cached.
  function releaseOwnedMaterials(obj){
    for(const source of obj.userData.ownedMaterials||[]){
      const copy=actorMaterials.get(source);
      if(copy){copy.dispose();actorMaterials.delete(source);}
    }
  }
  return { update, actor, appearance, ghostColor, releaseOwnedMaterials };
}
