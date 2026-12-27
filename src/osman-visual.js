// Geometry and original textures are reused. Luminance is calculated in the
// surface fragment shader; real actor meshes retain their original material.
// No full-screen grayscale filter, second render target, or copy of the map.
import * as T from 'three';
import {makeOsmanCameraModel,poseOsmanCamera,disposeOsmanCameraModel} from './osman-camera-model.js';
import {makeHuman,poseHuman} from './human-models.js';
import {visualHuman} from './actor-motion.js';
import {height} from './stairs.js';
import {actorLayer} from './floor.js';
const luminance=c=>.2126*c.r+.7152*c.g+.0722*c.b;
const grayCode='float photoLuma=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722)); gl_FragColor.rgb=vec3(photoLuma);';
const liveRoot=o=>{for(let p=o;p;p=p.parent)if(p.userData?.osmanLiveColor)return true;return false;};
function appendMain(shader,code){return shader.replace(/}\s*$/,'\n{'+code+'}\n}');}
export function photoMaterial(original,uniforms){
 const m=original.clone();
 if(m.isShaderMaterial){
  // Share environment uniforms and textures, never clone their mutable values.
  m.uniforms={...original.uniforms,...uniforms};
  const world=original.fragmentShader.includes('worldPos');
  const decay=world?'float osmanDistance=length(worldPos.xz-osmanCenter);float osmanRadius=140.0*(1.0-osmanCollapse);float osmanGrain=fract(sin(dot(floor(worldPos.xz*17.0),vec2(12.9898,78.233)))*43758.5453);if(osmanCollapse>0.0 && osmanDistance>osmanRadius+osmanGrain*.65)discard;':'';
  m.fragmentShader='uniform float osmanCollapse; uniform vec2 osmanCenter;\n'+appendMain(original.fragmentShader,decay+grayCode);
 }else{
  const old=original.onBeforeCompile;
  m.onBeforeCompile=(shader,renderer)=>{old?.call(m,shader,renderer);shader.fragmentShader=appendMain(shader.fragmentShader,grayCode);};
  m.customProgramCacheKey=()=>`${original.customProgramCacheKey?.()||''}:osman-luma`;
 }
 return m;
}
export function createOsmanVisual(scene,materials,releaseModel,colors){
 const cameras=new Map(),echoes=new Map(),gray=new Map();
 const uniforms={osmanCollapse:{value:0},osmanCenter:{value:new T.Vector2()}};
 function hide(){for(const obj of cameras.values())obj.visible=false;for(const obj of echoes.values())obj.visible=false;}
 function clear(){hide();for(const obj of cameras.values())disposeOsmanCameraModel(obj);cameras.clear();for(const obj of echoes.values())releaseModel(obj);echoes.clear();for(const m of gray.values())m.dispose();gray.clear();}
 function update(game,self,t,dt){
  const status=game?.osman;if(!status||!self){if(cameras.size||echoes.size||gray.size)clear();return;}
  if(!status.inside&&gray.size){for(const m of gray.values())m.dispose();gray.clear();}
  const ids=new Set();
  for(const c of status.cameras||[]){ids.add(c.id);let obj=cameras.get(c.id);
   if(!obj){obj=makeOsmanCameraModel(materials);obj.position.set(c.x,height(c),c.z);obj.rotation.y=c.yaw;scene.add(obj);cameras.set(c.id,obj);}
   obj.visible=actorLayer(game,self,{...c,worldId:self.worldId||0});
   const open=!!status.portal&&(status.portal.cameraIds?.includes(c.id)??status.portal.cameraId===c.id);
   poseOsmanCamera(obj,{open,flash:open?status.portal?.flash:0,collapse:status.inside&&status.collapsing?1-status.remaining/5:0},dt,t);
  }
  for(const [id,obj] of cameras)if(!ids.has(id)){disposeOsmanCameraModel(obj);cameras.delete(id);}
  const shown=new Set();
  if(status.inside)for(const p of status.echoes||[]){
   if(p.hidden||!actorLayer(game,self,p))continue;
   shown.add(p.id);let obj=echoes.get(p.id);if(!obj){
    obj=makeHuman(materials,p.job,colors[Number(p.echoOwner)%colors.length]);scene.add(obj);echoes.set(p.id,obj);
    obj.rotation.y=p.yaw+Math.PI;
    poseHuman(obj,visualHuman(p),0,p.shutterTime);
    const lamp=obj.getObjectByName('lamp');if(lamp)lamp.visible=!!p.light;
   }
   obj.visible=true;obj.position.set(p.x,p.y??height(p),p.z);
   if(obj.userData.echoDowned!==p.echoDowned){poseHuman(obj,visualHuman(p),0,p.shutterTime);obj.userData.echoDowned=p.echoDowned;}
   obj.rotation.z=0;obj.scale.setScalar(1);
  }
  for(const [id,obj] of echoes)if(!shown.has(id)){releaseModel(obj);echoes.delete(id);}
 }
 function render(renderer,cam,status){
  if(!status?.inside){renderer.render(scene,cam);return;}
  uniforms.osmanCollapse.value=status.collapsing?Math.min(1,Math.max(0,1-status.remaining/5)):0;
  uniforms.osmanCenter.value.set(status.collapseCenter?.x||0,status.collapseCenter?.z||0);
  const modified=[],background=scene.background;
  if(background?.isColor){const l=luminance(background);scene.background=new T.Color(l,l,l);}
  function convert(m){if(!m)return m;if(!gray.has(m))gray.set(m,photoMaterial(m,uniforms));return gray.get(m);}
  try{
   scene.traverseVisible(o=>{if(!o.material||liveRoot(o))return;const original=o.material;o.material=Array.isArray(original)?original.map(convert):convert(original);modified.push([o,original]);});
   renderer.render(scene,cam);
  }finally{for(const [o,m] of modified)o.material=m;scene.background=background;}
 }
 return {hide,clear,update,render};
}
