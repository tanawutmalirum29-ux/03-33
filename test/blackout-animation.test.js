import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { newGame, stateFor } from "../src/game.js";
import { beginAttack, tickAttack } from "../src/ghost-combat.js";
import { makeGhostModel, poseGhost } from "../src/ghost-models.js";
import { blackoutMaterials } from "../src/blackout-weave.js";
import { createVeilFX, veilCue } from "../src/blackout-veil.js";

const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
function hall(){
  const game=newGame([0,1],{ghostSlot:1,ghostType:"blackout"});
  Object.assign(game.ghost,{active:true,delay:0,x:0,z:-9,yaw:0,floor:3});
  Object.assign(game.players[0],{job:"runner",x:0,z:-5,floor:3,shield:0});
  return game;
}

test("the full Blackout rig hovers at 2.30 m including the floor gap and folds a hand over the hood on stun",()=>{
  const materials=blackoutMaterials({exposure:{value:1},glowGain:{value:1}},new T.Texture());
  const root=makeGhostModel(materials,"blackout"),r=root.userData.rig;
  const box=()=>new T.Box3().setFromObject(root,true);
  assert(Math.abs(box().max.y-2.30)<.015);
  const hem=new T.Box3().setFromObject(r.cloak,true).min.y;
  assert(hem>.12&&hem<.19);
  poseGhost(root,{active:true,hopeExtinguished:true,hopeEyesVisible:true,frozen:true},0,0);
  let calls=0,tris=0;
  root.traverse(o=>{if(o.isMesh){calls++;tris+=o.geometry.index.count/3;}});
  assert.equal(r.hopeEyes.children.length,1,"single merged pupil mesh");
  assert(r.hopeEyes.children[0].geometry.index.count/3<=128);
  assert(calls<=31&&tris<30000+128,"30 base draw calls including ash plus one bounded pupil mesh");
  for(const a of r.arms){
    assert.equal(a.shoulder.parent,a.clavicle);
    assert.equal(a.thumb.parent,a.wrist);
  }
  for(let i=0;i<35;i++)poseGhost(root,{active:true,stun:1.5,lookYaw:.3},1/60);
  const guard=r.head.worldToLocal(r.arms[1].wrist.getWorldPosition(new T.Vector3()));
  assert(guard.z>.19&&guard.z<.3&&Math.abs(guard.y)<.13);
  assert(box().max.y<2.23&&box().min.y>.07);
  const cloth=r.blackoutGlide.cloak.attr.array,ash=r.ash.position.array;
  const before=[cloth.slice(),ash.slice()];
  poseGhost(root,{frozen:true,moving:5.8,power:4},.1);
  assert.deepEqual([cloth,ash],before);
  assert.equal(r.veil.uniform.value.w,0);
});

test("Blackout dives from overhead to abdomen height and follows a late contact without snapping",()=>{
  const game=hall(),g=game.ghost;
  const root=makeGhostModel(mats,"blackout"),r=root.userData.rig;
  const advance=dt=>{
    tickAttack(game,dt);
    poseGhost(root,g,0);
    // End of the longest nail, in the attacking knuckle frame.
    return r.arms[0].fingers.localToWorld(new T.Vector3(.013,-.229,.148));
  };
  assert(beginAttack(g));
  assert(advance(.135).y>2);
  const tip=advance(.115);
  assert(Math.abs(tip.x)<.12&&tip.y>.90&&tip.y<1.16&&tip.z>1.30);
  const late=advance(.06);
  game.players[0].z=-7.8;
  assert(advance(.005).distanceTo(late)<1e-6);
  assert.equal(g.attack.outcome,"hit");
  assert(Math.abs(g.attack.strikeElapsed-.06)<1e-6);
  assert.equal(root.position.length(),0);
});

test("only a hit stains the talons, then two passes clear separate pairs of fingers",()=>{
  const root=makeGhostModel(mats,"blackout"),r=root.userData.rig;
  const pose=(duration,progress,outcome="hit")=>poseGhost(root,{active:true,
    attack:{phase:"recovery",duration,remaining:duration*(1-progress),outcome}},1/60);
  for(const outcome of ["miss","blocked","interrupted"])pose(1.4,.3,outcome);
  assert(!r.clawStain);
  for(const duration of [3.5,5]){
    pose(duration,.04);
    const {tint,base}=r.clawStain;
    const changed=()=>tint.array.reduce((n,v,i)=>n+Number(v!==base[i]),0);
    const stained=changed();
    assert(stained>0);
    pose(duration,.42);
    assert(changed()>.35*stained&&changed()<.65*stained);
    pose(duration,.70);
    assert.deepEqual(tint.array,base);
  }
});

test("the veil animates both ways but never conceals the start of an attack or stun",()=>{
  const root=makeGhostModel(mats,"blackout"),r=root.userData.rig;
  const update=state=>poseGhost(root,{type:"blackout",active:true,...state},.10);
  update({power:6});
  assert(r.veil.amount>0&&r.veil.amount<1);
  for(let i=0;i<5;i++)update({power:5});
  assert(!r.motion.visible);
  update({power:0});
  assert(r.motion.visible&&r.veil.amount>0&&r.veil.amount<1);
  update({attack:{phase:"windup",remaining:.25}});
  assert.equal(r.veil.amount,0);
  update({power:5});
  update({stun:1});
  assert.equal(r.veil.amount,0);
});

test("cloak smoke stays at the last visible position, expires and only returns at a revealed point",()=>{
  const game=hall(),g=game.ghost,cue={hidden:null,life:0};
  const update=(visible,dt=.05)=>{
    const snapshot=stateFor(game,0);
    veilCue(cue,snapshot,snapshot.players[0],visible,false,dt);
  };
  update(true);
  g.power=6;g.z=-7;
  update(false);
  assert.equal(cue.life,1);
  assert.equal(cue.z,-9);
  g.z=-6;
  update(false,.7);
  assert.equal(cue.life,0);
  assert.equal(cue.z,-9);
  g.power=0;
  update(true);
  assert.equal(cue.life,1);
  assert.equal(cue.z,-6);
  assert.equal(cue.entering,false);
  game.players[0].job="blind";
  update(true);
  g.power=6;
  update(false);
  assert.equal(cue.life,0);
});

test("lighter Blackout smoke stays bounded and near-camera opacity is local presentation only",()=>{
 const material=blackoutMaterials({exposure:{value:1},glowGain:{value:1}},new T.Texture());
 const model=makeGhostModel(material,"blackout"),r=model.userData.rig;
 assert.equal(r.ash.particles.length,30);
 const v={active:true,moving:5.8,motionZ:5.8,type:"blackout"};
 for(let i=0;i<90;i++)poseGhost(model,v,1/60,i/60);
 for(let i=0;i<r.ash.tint.count;i++){
   assert(r.ash.tint.getX(i)<=.408,"no oversized smoke quad");
   assert(r.ash.tint.getZ(i)>=0&&r.ash.tint.getZ(i)<=.64);
   assert(r.ash.position.getY(i)<=1.69);
 }
 assert.equal(material.ash.uniforms.ownView.value,0);
 assert(material.ash.vertexShader.includes("closeFade*mix(1.,.32,ownView)"));
 assert(material.ash.vertexShader.includes("length(p.xyz)"));
 const scene=new T.Scene(),camera=new T.PerspectiveCamera();
 scene.add(model,camera);const fx=createVeilFX(scene,camera,material),lens=camera.children[0];
 assert(lens.material.fragmentShader.includes("smoothstep(.83,1.08,rim)"));
 assert(lens.material.fragmentShader.includes(".43*edge"));
 const game=hall(),g=game.ghost;
 fx.update(game,g,model,true,true,false,.016,false);
 g.power=6;fx.update(game,g,model,false,true,false,.016,false);
 assert(lens.visible,"first person still receives a narrow transition cue");
 fx.update(game,g,model,false,true,false,.7,false);
 assert(!lens.visible,"transition does not persist");
 assert.equal(g.power,6,"presentation did not change cloak duration");
});
