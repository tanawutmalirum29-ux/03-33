import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,step,stateFor,RULES} from "../src/game.js";
import {clear} from "../src/floor.js";
import {OSMAN,osmanState,cameraControl,resetOsmanCooldown} from "../src/osman-world.js";
import {OSMAN_CAMERA_MODEL} from "../src/osman-camera-model.js";
import {createOsmanVisual} from "../src/osman-visual.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";

const dt=.025;
const tick=(game,extra={})=>step(game,{0:{yaw:.37,pitch:0,right:0,forward:0,...extra}},dt);
function setup(){
  const game=newGame([0,1],{map:"hospital",ghostType:"osman",ghostSlot:0,spawnRandom:()=>.5});
  const c=game.photoCameras.find(c=>c.yaw===Math.PI/2),h=game.ghost;
  Object.assign(h,{active:true,wakeRemaining:0,skillLock:0,floor:c.floor,x:c.x+1,z:c.z});
  resetOsmanCooldown(game,h);
  return {game,c,h};
}

test("a tap around the lens walks the host around the tripod before exposing the plate",()=>{
  for(let i=0;i<8;i++){
    const {game,c,h}=setup(),pad=cameraControl(c),s=osmanState(game);
    h.x=c.x+Math.cos(i*Math.PI/4);h.z=c.z+Math.sin(i*Math.PI/4);
    assert.equal(stateFor(game,0).osman.readyCamera,c.id);
    tick(game,{skill:true});
    assert(h.osmanPhoto.approaching);
    assert.equal(stateFor(game,0).osman.capture,0);
    for(let n=0;n<200&&h.osmanPhoto?.approaching;n++){
      const {x,z}=h;
      tick(game);
      assert.equal(s.world,null);
      assert(Math.hypot(h.x-x,h.z-z)<=RULES.ghostSpeed*OSMAN.speed*dt+1e-8);
      assert(clear(h.x,h.z,h.floor,false,false,game));
    }
    assert(Math.hypot(h.x-pad.x,h.z-pad.z)<.018);
    assert.equal(h.yaw,c.yaw);
    assert.equal(h.osmanPhoto.remaining,OSMAN.capture);
    for(let n=0;n<59;n++)tick(game);
    assert.equal(s.world,null);
    game.players[1].yaw=.123;
    tick(game);
    assert.equal(s.world.echoes.get("1").pose.yaw,.123);
  }
});

test("new movement, stun or leaving the pad cancels without opening a world",()=>{
  for(const cancel of ["walk","stun","displaced"]){
    const {game,c,h}=setup();
    if(cancel==="displaced")Object.assign(h,cameraControl(c));
    tick(game,{skill:true,forward:1});
    tick(game);
    assert(h.osmanPhoto);
    if(cancel==="stun")h.stun=.7;
    if(cancel==="displaced")h.z+=.11;
    tick(game,{forward:cancel==="walk"?1:0});
    assert.equal(h.osmanPhoto,undefined);
    assert.equal(osmanState(game).world,null);
    assert.equal(h.recharge,0);
  }
});

test("the shutter and rail meet the fingertips and the return turns the card in its grip",()=>{
  const root=makeGhostModel({plain:new T.MeshBasicMaterial()},"osman"),r=root.userData.rig;
  poseGhost(root,{osmanPhoto:{remaining:.01,duration:1.5}},0,1);
  for(const a of r.arms){
    const target=a.side<0?OSMAN_CAMERA_MODEL.release:OSMAN_CAMERA_MODEL.grip;
    const tip=a.wrist.localToWorld(new T.Vector3(0,-.201,.04));
    assert(tip.distanceTo(new T.Vector3(target.x,target.y,target.z+OSMAN.controlOffset))<.01);
  }
  poseGhost(root,{osmanReturnCard:true,osmanExitRecovery:.56},0,2);
  assert(r.slide.visible&&Math.abs(r.slide.rotation.y-Math.PI)<.01);
  poseGhost(root,{},0,3);
  assert.equal(r.slide.rotation.y,0);
});

test("each lens exposes one frozen front view per world and releases it on close",()=>{
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(),plain=new T.MeshBasicMaterial();
  const visual=createOsmanVisual(scene,{plain},()=>{},[]);
  const c={floor:3,x:5,z:-6,yaw:Math.PI/2,id:"a"};
  const status={cameras:[c],portal:{cameraIds:["a"],worldId:1,flash:1}};
  let target=null,count=0,disposed=0;
  const renderer={
    getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},
    render(scene,lens){
      if(lens===cam){assert.equal(target,null);return;}
      count++;
      assert(!scene.getObjectByName("osman-camera").visible);
      assert(lens.position.distanceTo(new T.Vector3(5.44,1.42,-6))<1e-6);
      assert(lens.getWorldDirection(new T.Vector3()).x>.999);
      target.addEventListener("dispose",()=>disposed++);
    }
  };
  const frame=()=>{visual.update({osman:status},c,1,dt);visual.render(renderer,cam,status);};
  frame();frame();assert.equal(count,1);
  const fx=scene.getObjectByName("osman-camera").userData.osmanCamera;
  assert.equal(fx.paneMaterial.map,fx.plate.texture);
  assert.equal(fx.beamMaterial.map,fx.plate.texture);
  status.portal.worldId=2;frame();assert.equal(count,2);assert.equal(disposed,1);
  status.portal=null;frame();assert.equal(disposed,2);assert.equal(fx.paneMaterial.map,null);
  visual.clear();plain.dispose();
});
