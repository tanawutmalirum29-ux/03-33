import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame} from "../src/game.js";
import {scareLayout,impactFrame} from "../src/impact.js";
import {poseScare,scareMotion} from "../src/scare-visual.js";
import {makeGhostModel} from "../src/ghost-models.js";
import {sight} from "../src/floor.js";
import {sequence,director} from "../src/cinema.js";
import {RISE} from "../src/stairs.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const types=["warden","doll","blackout","cursedDoll"];
test("all model eyes stay in frame for final-heart scares and caught ending, including portrait and lower floor",()=>{
 for(const floor of [2,3])for(const type of types){
  const game=newGame([0,1],{ghostSlot:1,ghostType:type});
  game.installed=2;game.stage="bells";
  const cue={x:0,z:-7,floor,gx:0,gz:-8,gyaw:0,type,age:0};
  game.lastCatch=cue;game.result="lost";game.lossReason="lives";
  const layout=scareLayout(game,cue);
  assert(layout.far>=layout.near&&sight(cue,layout.point,game));
  const root=new T.Group(),model=makeGhostModel(mats,type);root.add(model);
  for(const aspect of [16/9,390/844])for(const death of [false,true]){
   const cam=new T.PerspectiveCamera(70,aspect,.045,52);
   for(const t of death?[0,.4,.8,1.4,3]:[0,.14,.3,.6,.85]){
    const frame=death?director(sequence(game),()=>{})(t):impactFrame(game,cue,t);
    const [x,y,z]=frame.lens;cam.position.set(x,y+(floor===2?-RISE:0),z);
    const old=cam.position.clone(),face=poseScare(root,model,cam,frame).clone();
    const ndc=face.clone().project(cam);
    assert(old.equals(cam.position),"victim's camera stays still");
    assert(Math.abs(ndc.x)<.03&&Math.abs(ndc.y)<.2&&ndc.z>-1&&ndc.z<1,`${type} face projection ${ndc.toArray()}`);
    assert(face.distanceTo(cam.position)>.30,`${type} cannot clip head into lens`);
    assert(Math.abs(new T.Vector3(1,0,0).applyQuaternion(cam.quaternion).y)<1e-7,"no camera roll");
    assert(sight(cue,{x:root.position.x,z:root.position.z,floor},game));
   }
  }
 }
});
test("point-blank catch chooses a clear staging ray; separate timings and no repeat loops",()=>{
 const game=newGame();game.installed=2;game.stage="bells";
 const cue={x:0,z:-7,gx:0,gz:-7,floor:3,gyaw:Math.PI,type:"blackout"};
 const s=scareLayout(game,cue);assert(s.far>=.65);assert(sight(cue,s.point,game));
 const strikes=types.map(type=>scareMotion(type,.25,true).attack.phase);
 assert(new Set(strikes).size>=2);
 for(const type of types){
  const first=scareMotion(type,0,false),last=scareMotion(type,1.52,false),held=scareMotion(type,4,false);
  assert.equal(first.advance,0);assert(last.advance>0);assert.deepEqual(held,last);
 }
});
