import * as T from "three";
import { height, onStair, depth, START, RUN, RISE } from "./stairs.js";
import {hospitalTreadHeight} from "./hospital-treads.js";
import {isHospitalFloor} from "./hospital-plan.js";
import { stairAt, run, storey } from "./dorm-plan.js";
import { heartbeatGlow, heartbeatBpm } from "./heartbeat.js";
import { bloodMarksFor } from "./blood-trail.js";

// Anatomical left is +X on these +Z-facing survivor models. The effect is
// painted into the actual opaque shirt fragments, not an overlay, point
// light, billboard or x-ray marker. It follows the animated spine exactly.
export function bindHeartGlow(obj) {
  const {spine,p}=obj.userData.rig;
  const row=p.torso.reduce((a,b)=>Math.abs(b[0]-p.shoulder-40)<Math.abs(a[0]-p.shoulder-40)?b:a);
  const heart=new T.Vector4(row[1]*p.unit*.32,(p.waist-row[0])*p.unit,(row[2]+(row[3]||0))*p.unit*.80,0);
  const clones=new Map();
  for(const mesh of spine.children) {
    if(!mesh.isMesh||!mesh.material?.isShaderMaterial)continue;
    const source=mesh.material;
    if(!clones.has(source)){
      const mat=source.clone();
      mat.uniforms={...source.uniforms,heart:{value:heart}};
      mat.vertexShader=source.vertexShader.replace("void main() {","varying vec3 heartLocal;\nvoid main() {\nheartLocal=position;");
      mat.fragmentShader=source.fragmentShader.replace("void main(){","varying vec3 heartLocal;\nuniform vec4 heart;\nvoid main(){")
        .replace("gl_FragColor = vec4(result*exposure,1.);",`
          // Soft and localized: a pulsing red reflection through the chest,
          // still governed by normal surface depth and atmospheric distance.
          float heartMask=1.-smoothstep(.012,.132,length((heartLocal-heart.xyz)*vec3(1.,1.,1.5)));
          if(blind<.5) result+=vec3(.36,.017,.014)*heartMask*heartMask*heart.w/(1.+.035*actorDist*actorDist);
          gl_FragColor = vec4(result*exposure,1.);`);
      clones.set(source,mat);
      (obj.userData.ownedMaterials??=[]).push(mat);
    }
    mesh.material=clones.get(source);
  }
  obj.userData.heartGlow=heart;
}
export function updateHeartGlow(obj,p,dt,visible,presentation=null){
  const heart=obj.userData.heartGlow;if(!heart)return;
  if(!visible||!Number.isFinite(p?.heartbeatProximity)||p.heartbeatProximity<=0||!Number.isFinite(p?.heartbeatPhase)){
    heart.w=0;delete obj.userData.heartPhase;return;
  }
  if(presentation&&Number.isFinite(presentation.phase)){
    heart.w=heartbeatGlow(p.heartbeatProximity,presentation.phase);return;
  }
  const prior=obj.userData.heartPhase;
  const reported=p.heartbeatPhase;
  // Guest snapshots arrive at a lower rate than animation frames.
  // Continue the phase between samples; a new host sample anchors it.
  const phase=prior&&prior.reported===reported
    ? (prior.phase+Math.max(0,dt)*heartbeatBpm(p.heartbeat)/60)%1
    : reported;
  obj.userData.heartPhase={reported,phase};
  heart.w=Math.max(0,Math.min(1,heartbeatGlow(p.heartbeatProximity,phase)));
}

// A single *local* halo projects the self character's anatomical heart
// through their own mesh in third-person, even when facing away. It is
// never attached to another actor, a wall or a fixed screen coordinate.
// The caller must verify that the actual third-person camera can see self.
export function createOwnHeartAura(scene){
  const size=64, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot((x+.5-size/2)/(size/2),(y+.5-size/2)/(size/2));
    const outer=Math.max(0,Math.min(1,(1-r)/.27));
    const alpha=Math.min(1,(.76*Math.exp(-28*r*r)+.47*Math.exp(-5*r*r))*outer);
    const i=(y*size+x)*4;pixels[i]=255;pixels[i+1]=255;pixels[i+2]=255;pixels[i+3]=Math.round(alpha*255);
  }
  const texture=new T.DataTexture(pixels,size,size,T.RGBAFormat);
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  const material=new T.SpriteMaterial({map:texture,color:0xff2925,transparent:true,opacity:0,
    blending:T.NormalBlending,depthWrite:false,depthTest:false,toneMapped:false});
  const sprite=new T.Sprite(material);sprite.name="own-heart-aura";sprite.visible=false;sprite.renderOrder=100;
  scene.add(sprite);
  const at=new T.Vector3();
  function hide(){sprite.visible=false;material.opacity=0;}
  function update(obj,p,allowed,presentation=null){
    const heart=obj?.userData?.heartGlow,spine=obj?.userData?.rig?.spine;
    const intensity=p?.heartbeatProximity,phase=presentation?.phase??p?.heartbeatPhase;
    if(!allowed||!heart||!spine||p?.hidden||p?.eliminated||!Number.isFinite(intensity)||intensity<.025||!Number.isFinite(phase)){
      hide();return;
    }
    const strength=Math.min(1,Math.max(0,intensity)),pulse=heartbeatGlow(strength,phase);
    // The shirt glow sits on its front surface. Position the local aura
    // slightly inside the ribcage, anatomical left, so it tracks the same
    // organ from either front or back instead of following the camera.
    at.set(heart.x,heart.y,heart.z*.42);
    spine.localToWorld(at);sprite.position.copy(at);
    sprite.scale.set(.29+.23*strength+.06*pulse,.29+.23*strength+.06*pulse,1);
    material.opacity=Math.min(.94,.25*strength+.8*pulse);
    sprite.visible=true;
  }
  return {sprite,hide,update};
}

export const BLOOD_RENDER_CAP=128;
export const BLOOD_RENDER_SCALE=2.2; // Readable floor stains, unchanged host wire sizes and path.
// The locomotion height interpolates smoothly, but the physical treads
// have discrete tops. Paint on their real elevation rather than the slope.
export function bloodFloorY(mark,v2){
  if(isHospitalFloor(mark.floor))return hospitalTreadHeight(mark);
  if(v2){
    const stair=stairAt(mark);
    if(stair){
      const t=(stair.z-mark.z)/run;
      return (mark.floor-3-Number(t>=.5)+Math.min(22,Math.floor(t*22)+1)/22)*storey;
    }
  }else{
    const stair=onStair(mark);
    if(stair){
      const d=depth(stair,mark);
      if(d>=START+RUN)return -RISE/2;
      if(d>=START){
        const i=Math.min(9,Math.floor((d-START)/RUN*10));
        return (mark.floor===2?-RISE:0)+(mark.floor===2?1:-1)*RISE*(i+.5)/20;
      }
    }
  }
  return height({...mark,v2});
}
export function createBloodMarks(scene){
  const geometry=new T.PlaneGeometry(1,1);
  const alpha=new T.InstancedBufferAttribute(new Float32Array(BLOOD_RENDER_CAP),1);
  alpha.setUsage(T.DynamicDrawUsage);geometry.setAttribute("markAlpha",alpha);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`attribute float markAlpha;varying vec2 at;varying float fading;
      void main(){at=uv*2.-1.;fading=markAlpha;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 at;varying float fading;
      void main(){
        // Irregular crimson stain with visible contrast in dark rooms, no glow or x-ray.
        float edge=length(at)+.06*sin(at.x*15.+at.y*8.)+.06*sin(at.y*15.-at.x*7.);
        float shape=1.-smoothstep(.58,.96,edge);
        if(shape<.012)discard;
        gl_FragColor=vec4(.52,.025,.038,pow(clamp(fading,0.,1.),.68)*shape*.90);
      }`
  });
  const mesh=new T.InstancedMesh(geometry,material,BLOOD_RENDER_CAP);
  mesh.name="blood-trail";mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
  const tmp=new T.Object3D();
  function hide(){mesh.visible=false;mesh.count=0;}
  function update(game,viewer,allow){
    hide();
    if(!game||!viewer||!allow||viewer.hidden)return;
    let i=0;
    for(const mark of bloodMarksFor(game,viewer)||[]){
      if(i>=BLOOD_RENDER_CAP)break;
      if(![mark.x,mark.z,mark.alpha,mark.size].every(Number.isFinite)||mark.alpha<=0||mark.size<=0||mark.floor!==viewer.floor)continue;
      // Match the actual stair/floor height, not the viewer or victim's Y.
      const y=bloodFloorY(mark,!!game.dorm)+.012;
      const seed=((mark.x*13.7+mark.z*7.1)%6.28);
      tmp.position.set(mark.x,y,mark.z);
      tmp.rotation.set(-Math.PI/2,0,seed);
      tmp.scale.set(Math.min(.25,mark.size*1.35)*BLOOD_RENDER_SCALE,Math.min(.25,mark.size*.93)*BLOOD_RENDER_SCALE,1);
      tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);
      alpha.setX(i,Math.max(0,Math.min(1,mark.alpha)));i++;
    }
    mesh.count=i;mesh.visible=i>0;
    if(i){alpha.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true;}
  }
  return {mesh,hide,update};
}
