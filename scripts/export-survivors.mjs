// Optional authoring export. Run from the repo root with Node.
// The game itself uses the smaller procedural rig in src/human-models.js.
import { mkdirSync, writeFileSync } from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { paintSurvivor } from "../src/survivors/paint.js";
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { makeHuman, poseHuman } from "../src/human-models.js";
import { lengths } from "../src/actor-motion.js";
import { HUMAN_WALK, HUMAN_FAST_GAIT, HUMAN_SNEAK, HUMAN_CRAWL } from "../src/movement-speeds.js";
import { ROMAN_WALL, vaultLift } from "../src/roman-wall-geometry.js";
import { RESCUE_RULES } from "../src/rescue.js";
import { KAIROS } from "../src/kairos.js";
import { watchAction } from "../src/survivors/kairos-motion.js";
import { patterns } from "../src/survivors/patterns.js";

globalThis.FileReader??=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer();
    this.onloadend();
  }
};

const output="dist/survivors";
mkdirSync(output,{recursive:true});
const only=process.argv.find(arg=>arg.startsWith("--only="))?.slice(7);
if(only&&!Object.hasOwn(patterns,only))throw Error("Unknown survivor: "+only);
for(const job of only?[only]:Object.keys(patterns))await exportActor(job);

async function exportActor(job){
  const plain=new T.MeshBasicMaterial();
  const model=makeHuman({plain,[job]:plain,neon:new T.MeshBasicMaterial()},job);
  const r=model.userData.rig;
  const scene=new T.Scene();
  const joints=[],boneOf=new Map(),updates=[];
  function addBone(name,parent,update){
    const bone=new T.Bone();
    bone.name=name;
    parent.add(bone);
    joints.push(bone);
    updates.push(()=>update(bone));
    return bone;
  }
  model.traverse(node=>{
    if(node.isMesh)return;
    let name=node.name;
    if(node===model)name="Root";
    if(name==="thumb"||name==="fingers")name+=node.parent.name.slice(-2);
    const joint=addBone(name,boneOf.get(node.parent)||scene,b=>{
      b.position.copy(node.position);
      b.quaternion.copy(node.quaternion);
    });
    boneOf.set(node,joint);
  });
  // Preserve volume at the shared rings of articulated limbs.
  const hinges=new Map();
  for(const {joint:node,inverse} of r.seams){
    if(inverse)continue;
    hinges.set(node,addBone("Fold_"+node.name,boneOf.get(node.parent),b=>{
      b.position.copy(node.position);
      b.quaternion.identity().slerp(node.quaternion,.5);
    }));
  }
  // Nine independently animated skirt bones approximate the continuous
  // drape field used in the game. Each vertex interpolates up to four.
  const panels=[];
  if(r.hem)for(let i=0;i<9;i++){
    const side=(i%3)/2,front=Math.floor(i/3)/2;
    panels.push(addBone("Hem_"+i,boneOf.get(r.hem),b=>{
      const [a,c]=r.limbs.map(l=>l.thigh.rotation.x);
      const edge=T.MathUtils.lerp(Math.max(a,c),Math.min(a,c),front);
      const bend=T.MathUtils.lerp(T.MathUtils.lerp(a,c,side),edge,.36+.57*(1-Math.abs(2*side-1)));
      const {phase,weight,run}=r.motion;
      const flutter=(.008+run*.019)*weight;
      const wave=Math.sin(phase*2*Math.PI-1.12+(side-.5)*3);
      b.rotation.x=T.MathUtils.clamp(bend,-1.68,.94);
      b.position.set(wave*flutter*.44,Math.abs(wave)*flutter*.5,(wave+front-1.5)*flutter);
    }));
  }
  // The live fob bends on the CPU. Bake each cross-section's centre
  // as a joint so a standard GLB player can follow the moving crown.
  const chain=r.timepiece?.chain,links=[];
  if(chain){
    const {position,ringSize,group}=chain,point=new T.Vector3();
    for(let i=0;i<position.count;i+=ringSize){
      const bone=addBone("Fob_"+links.length,boneOf.get(group),b=>{
        b.position.set(0,0,0);
        for(let j=0;j<ringSize-1;j++)b.position.add(point.fromBufferAttribute(position,i+j));
        b.position.divideScalar(ringSize-1);
      });
      links.push(joints.indexOf(bone));
    }
  }
  const update=()=>updates.forEach(fn=>fn());
  update();
  scene.updateMatrixWorld(true);
  model.updateMatrixWorld(true);
  const parts=[];
  model.traverse(node=>{
    if(!node.isMesh||node.parent===r.lamp)return;
    const g=node.geometry.clone().applyMatrix4(node.matrixWorld);
    const {position,uv,tint}=g.attributes;
    const weights=new Float32Array(position.count*4),ids=new Uint16Array(weights.length);
    const main=joints.indexOf(boneOf.get(node.parent));
    const color=new T.Color();
    for(let i=0;i<position.count;i++){
      weights[i*4]=1;ids[i*4]=main;
      uv.setY(i,1-uv.getY(i));
      color.fromBufferAttribute(tint,i).convertSRGBToLinear();
      tint.setXYZ(i,Math.min(1,color.r),Math.min(1,color.g),Math.min(1,color.b));
    }
    for(const s of r.seams){
      if(s.g!==node.geometry)continue;
      const helper=hinges.get(s.joint);
      const target=joints.indexOf(helper||boneOf.get(s.joint.parent));
      for(const [i,w] of s.weights){
        const t=helper?2*w:w;
        ids[i*4+1]=target;
        weights[i*4]=1-t;
        weights[i*4+1]=t;
      }
    }
    if(chain&&node.parent===chain.group){
      for(let i=0;i<position.count;i++)ids[i*4]=links[Math.floor(i/chain.ringSize)];
    }
    if(node.geometry===r.cloth?.g){
      r.cloth.weights.forEach(({side,front,flex},i)=>{
        const col=side*2,row=front*2;
        // Two triangles per cell leave one influence for the pinned waist.
        const x=Math.min(1,Math.floor(col)),y=Math.min(1,Math.floor(row));
        const u=col-x,v=row-y,first=x+3*y;
        const tri=u>v?[[0,1-u],[1,u-v],[4,v]]:[[0,1-v],[3,v-u],[4,u]];
        weights[i*4]=1-flex;
        tri.forEach(([offset,w],j)=>{
          ids[i*4+j+1]=joints.indexOf(panels[first+offset]);
          weights[i*4+j+1]=w*flex;
        });
      });
    }
    g.setAttribute("skinIndex",new T.Uint16BufferAttribute(ids,4));
    g.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
    g.setAttribute("color",tint);
    g.deleteAttribute("tint");
    parts.push(g);
  });
  const geometry=mergeGeometries(parts);
  const mesh=new T.SkinnedMesh(geometry,new T.MeshStandardMaterial({
    name:job+" uniform",vertexColors:true,side:T.DoubleSide,roughness:.79
  }));
  mesh.name=job;
  scene.add(mesh);
  mesh.bind(new T.Skeleton(joints));
  const clips=[];
  function bake(name,seconds,stateAt,loop=false,start=0){
    const count=Math.max(12,Math.ceil(seconds*30)),times=[];
    const frames=joints.map(()=>({position:[],quaternion:[]}));
    for(let i=0;i<=count;i++){
      const u=i/count;
      times.push(seconds*u);
      const frame=loop&&i===count?0:u;
      r.motion.phase=frame;
      const state=stateAt(frame);
      poseHuman(model,state,0,start+frame*seconds);
      update();
      // The scene normally lifts the whole model above the obstacle.
      if(state.vault)boneOf.get(model).position.y+=vaultLift(state);
      joints.forEach((b,j)=>{
        const {position,quaternion}=frames[j];
        position.push(...b.position.toArray());
        if(r.timepiece&&b===boneOf.get(r.timepiece.remainingHand)){
          const scale=r.timepiece.remainingHand.visible?1:.0001;
          (frames[j].scale??=[]).push(scale,scale,scale);
        }
        // A change of quaternion sign must not spin the joint on import.
        const q=b.quaternion.toArray(),prev=quaternion.length-4;
        const flip=prev>=0&&q.reduce((sum,n,k)=>sum+n*quaternion[prev+k],0)<0;
        quaternion.push(...(flip?q.map(v=>-v):q));
      });
    }
    const tracks=[];
    joints.forEach((b,i)=>{
      for(const key of Object.keys(frames[i])){
        const values=frames[i][key];
        const Type=key==="quaternion"?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;
        tracks.push(new Type(b.uuid+"."+key,times,values).optimize());
      }
    });
    clips.push(new T.AnimationClip(name,seconds,tracks));
  }
  bake("Idle",2*Math.PI/2.45,()=>({}),true);
  for(const [name,state] of [
    ["Walk",{moving:HUMAN_WALK}],["Run",{moving:HUMAN_FAST_GAIT,running:true}],
    ["Sneak",{moving:HUMAN_SNEAK,crouch:true}],["Backpedal",{moving:2,motionX:0,motionZ:-2}],
    ["Strafe_L",{moving:2,motionX:2,motionZ:0}],["Strafe_R",{moving:2,motionX:-2,motionZ:0}],
    ["Crawl",{moving:HUMAN_CRAWL,downed:true,hurt:1}]
  ]){
    poseHuman(model,state,0,0);
    bake(name,r.motion.stride/state.moving,()=>state,true);
  }
  bake("Crouch",2.55,()=>({crouch:true}),true);
  bake("Fear",1.5,()=>({fear:1}),true);
  bake("Downed",2.55,()=>({downed:true,hurt:1}),true);
  for(const patient of [false,true]){
    bake(patient?"GetUp":"Rescue",RESCUE_RULES.help,progress=>({
      downed:patient,hurt:patient?1-progress:0,
      rescuePair:{patient,helperJob:job,progress,distance:1.13,level:0}
    }));
  }
  const duration=ROMAN_WALL.humanVault;
  bake("Vault",duration,u=>({vault:{duration,remaining:(1-u)*duration,
    fromX:0,fromZ:-.85,toX:0,toZ:.85,sill:ROMAN_WALL.height,crest:.5,edge:0}}));
  bake("Repair",2*Math.PI/9,()=>({repairing:true}),true);
  if(r.timepiece){
    bake("AdjustLoupe",1.7,()=>({}),false,5.9);
    bake("AnchorCountdown",KAIROS.duration,u=>({kairosRemaining:(1-u)*KAIROS.duration}));
  }
  for(const [action,seconds] of Object.entries(lengths)){
    if(watchAction(action)&&!r.timepiece)continue;
    if(r.timepiece&&["skill","taskLink","romanBuild","guardDaze","photo"].includes(action))continue;
    bake(action[0].toUpperCase()+action.slice(1),seconds,u=>({
      action,actionProgress:u,kairosRemaining:action==="kairosArm"?KAIROS.duration-u*seconds:0,
      hurt:action==="caught"||action==="injured"?Math.sin(Math.PI*u):0
    }));
  }
  const exporter=new GLTFExporter();
  // The researcher's tailoring and hair are painted with vertex colours.
  if(!r.timepiece)exporter.register(writer=>({afterParse(){
    const png=paintSurvivor(createCanvas(1536,1536),job).toBuffer("image/png");
    writer.pending.push(writer.processBufferViewImage(new Blob([png])).then(bufferView=>{
      const j=writer.json;
      j.images=[{bufferView,mimeType:"image/png"}];
      j.textures=[{source:0}];
      j.materials[0].pbrMetallicRoughness.baseColorTexture={index:0};
    }));
  }}));
  const binary=await exporter.parseAsync(scene,{binary:true,animations:clips});
  writeFileSync(output+"/"+job+".glb",Buffer.from(binary));
  console.log(job,joints.length,"joints",geometry.index.count/3,"triangles",clips.length,"clips");
}
