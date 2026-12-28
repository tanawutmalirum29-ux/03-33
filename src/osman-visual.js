// Geometry and original textures are reused. Luminance is calculated in the
// surface fragment shader; real actor meshes retain their original material.
// Only the small, single-exposure photographs use offscreen targets.
import * as T from 'three';
import {makeOsmanCameraModel,poseOsmanCamera,disposeOsmanCameraModel,setOsmanPlate,OSMAN_CAMERA_MODEL} from './osman-camera-model.js';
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
export function createOsmanVisual(scene,materials,releaseModel,colors,lighting={}){
 const {lens,portal}=OSMAN_CAMERA_MODEL;
 const stillCamera=new T.PerspectiveCamera(85,portal.width/portal.height,.045,52);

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
   const fx=obj.userData.osmanCamera;
   if(fx.plate&&(!open||fx.worldId!==status.portal.worldId)){
     for(const m of [fx.paneMaterial,fx.beamMaterial]){
       gray.get(m)?.dispose();gray.delete(m);
     }
     setOsmanPlate(obj,null,null);
   }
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
 // Only expose the current floor, using the scene already scoped to this
 // viewer. Freeze each plate once per world. Never re-render a live feed
 // through a portal or send other-world positions to the client.
 function expose(renderer,cam,portal){
  const pending=[];
  for(const obj of cameras.values()){
   const f=obj.userData.osmanCamera;
   if(obj.visible&&f.group.visible&&!f.plate)pending.push(obj);
  }
  if(!pending.length)return;
  const target=renderer.getRenderTarget(),hidden=[],saved=[];
  try{
   // Exclude the player camera, first-person hands, UI and all projectors
   // from the pass. A floor seen late must not add moving actors to a still.
   scene.traverseVisible(o=>{
    if(o===cam||o.isSprite||o.material?.depthTest===false||o.name==="osman-camera"||
       (!portal.flash&&o.userData.osmanLiveColor)){
      o.visible=false;hidden.push(o);
    }
   });
   for(const [key,value] of Object.entries({playerView:0,lamp:.55,blind:0,ghostSight:0,exposure:1.35})){
    const u=lighting[key];if(u){saved.push([u,u.value]);u.value=value;}
   }
   for(const obj of pending){
    obj.updateWorldMatrix(true,false);
    stillCamera.position.set(lens.x,lens.y,lens.z).applyMatrix4(obj.matrixWorld);
    // The wooden camera points down local +Z, Three cameras look down -Z.
    obj.getWorldQuaternion(stillCamera.quaternion);
    stillCamera.rotateY(Math.PI);
    const plate=new T.WebGLRenderTarget(224,352);
    setOsmanPlate(obj,plate,portal.worldId);
    renderer.setRenderTarget(plate);
    renderer.render(scene,stillCamera);
   }
  }finally{
   renderer.setRenderTarget(target);
   for(const o of hidden)o.visible=true;
   for(const [u,value] of saved)u.value=value;
  }
 }
 function render(renderer,cam,status){
  if(status?.portal)expose(renderer,cam,status.portal);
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
