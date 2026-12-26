import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame} from "../src/game.js";
import {impactFrame,scareLayout} from "../src/impact.js";
import {poseScare} from "../src/scare-visual.js";
import {makeGhostModel} from "../src/ghost-models.js";
import {sequence,director} from "../src/cinema.js";
import {dormClear,dormSight} from "../src/dorm-path.js";
import {sites,storey} from "../src/dorm-plan.js";

const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
test("main's face-tracked scare works on all four Dorm V2 floors without moving victim camera",()=>{
  const pts=[sites["ล็อบบี้"].stand,sites[207].stand,sites[303].stand,sites["ปั๊มน้ำ"].stand];
  for(const type of ["warden","doll","blackout"]){
    const root=new T.Group(),model=makeGhostModel(mats,type);root.add(model);
    for(const p of pts){
      const game=newGame([0],{dormV2:true,ghostType:type});
      game.dorm.power=63;game.dorm.done.push("unlock","fireKey");
      assert.ok(dormClear(game,p.x,p.z,p.floor));
      const cue={...p,gx:p.x,gz:p.z,gyaw:0,type,age:0,v2:true};
      const layout=scareLayout(game,cue);
      assert.ok(layout,`${type} floor ${p.floor}`);
      assert.ok(layout.near<=layout.far&&dormSight(game,p,layout.point));
      const frame=impactFrame(game,cue,.5);
      assert.ok(frame&&frame.floor===p.floor);
      const cam=new T.PerspectiveCamera(70,390/844,.045,52);
      cam.position.set(frame.lens[0],frame.lens[1]+(p.floor-3)*storey,frame.lens[2]);
      const eye=cam.position.clone(),face=poseScare(root,model,cam,frame).clone(),ndc=face.project(cam);
      assert.ok(eye.equals(cam.position));
      assert.ok(Math.abs(ndc.x)<.04&&Math.abs(ndc.y)<.24&&ndc.z>-1&&ndc.z<1);
      assert.ok(dormSight(game,p,{x:root.position.x,z:root.position.z,floor:p.floor,v2:true}));
      game.result="lost";game.lossReason="lives";game.lastCatch=cue;
      const death=director(sequence(game),()=>{})(.5);
      assert.equal(death.action,"caught");assert.equal(death.floor,p.floor);
    }
  }
});
test("Dorm endings follow the physical exit on every route and keep Thai evidence narration",()=>{
  for(const route of ["front","rear","fire"]){
    const g=newGame([0],{dormV2:true});g.result="won";g.dorm.exit=route;
    const shots=sequence(g),site=sites[({front:"ประตูหน้า",rear:"รั้วหลัง",fire:"หนีไฟ"})[route]];
    assert.equal(shots[0].floor,site.floor);
    assert.ok(Math.abs(shots[0].from[0]-site.stand.x)<1);
    assert.ok(shots[0].captions.length&&shots[0].action==="escape");
  }
});
