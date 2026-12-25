import test from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, PerspectiveCamera, Scene, Vector4 } from "three";
import { activate } from "../src/abilities.js";
import { newGame } from "../src/game.js";
import { createVision } from "../src/vision.js";

test("a cane pulse paints the other floor's ghost but never the viewer's own body", () => {
  const scene = new Scene(), camera = new PerspectiveCamera();
  const vision = createVision(scene, camera, { pulse: { value: new Vector4() }, blind: { value: 0 } });
  const game = newGame([0, 1], { careers: { 0: "blind" } });
  const [blind, ally] = Object.values(game.players);
  const ghost = game.ghost;
  Object.assign(ghost, { active: true, x: -4.4, z: -12, floor: 2 });
  const model = new Mesh();
  const original = model.material;
  const body = new Group();
  vision.actor(model, game, blind, ghost, true);
  assert.equal(model.visible, false);
  activate(game, blind);
  blind.power -= 1;
  for (const viewer of [blind, ally]) {
    vision.update(viewer);
    vision.actor(body, game, viewer, viewer, false);
    assert.equal(body.visible, false);
    for (const floor of [2, 3, 2]) {
      ghost.floor = floor;
      vision.actor(model, game, viewer, ghost, true);
      assert.equal(model.visible, true);
      assert.equal(model.material.depthTest, false);
    }
  }
  blind.power -= 4;
  vision.actor(model, game, blind, ghost, true);
  assert.equal(model.visible, true);
  vision.actor(model, game, ally, ghost, true);
  assert.equal(model.visible, false);
  assert.equal(model.material, original);
  blind.power = 0;
  vision.actor(model, game, blind, ghost, true);
  assert.equal(model.visible, false);
});

test("player ghost sees only nearby silhouettes, never distant, concealed or cross-floor players",()=>{
  const scene=new Scene(),camera=new PerspectiveCamera();
  const u={pulse:{value:new Vector4()},blind:{value:0},ghostSight:{value:0}};
  const vision=createVision(scene,camera,u);
  const game=newGame([0,1],{ghostSlot:1}),p=game.players[0],g=game.ghost;
  Object.assign(g,{x:0,z:-4,active:true});
  Object.assign(p,{x:0,z:-6,floor:3});
  const obj=new Mesh(),original=obj.material;
  vision.update(g);assert.equal(u.ghostSight.value,1);
  vision.actor(obj,game,g,p,false);assert(obj.visible&&obj.material!==original);
  p.z=-9;vision.actor(obj,game,g,p,false);assert(!obj.visible);
  p.z=-6;p.floor=2;vision.actor(obj,game,g,p,false);assert(!obj.visible);
  p.floor=3;p.hidden=301;vision.actor(obj,game,g,p,false);assert(!obj.visible);
  p.hidden=0;vision.update(p);assert.equal(u.ghostSight.value,0);
});

test("blind perception uses a soft anonymous impression and restores actual model for normal sight",()=>{
  const scene=new Scene(),camera=new PerspectiveCamera();
  const vision=createVision(scene,camera,{pulse:{value:new Vector4()},blind:{value:0}});
  const game=newGame([0,1],{careers:{0:"blind"}}),p=game.players[0],ally=game.players[1];
  Object.assign(p,{x:0,z:-5,floor:3});Object.assign(ally,{x:0,z:-7,floor:3});
  const obj=new Group(),body=new Mesh(),original=body.material;obj.add(body);
  vision.actor(obj,game,p,ally,false);
  assert(obj.visible);
  const haze=obj.getObjectByName("blind-impression");
  assert(haze.visible&&haze.material.transparent&&haze.material.depthTest);
  assert.equal(body.material.colorWrite,false);
  vision.appearance(obj,null);
  assert.equal(body.material,original);assert.equal(haze.visible,false);
  vision.actor(obj,game,p,ally,false);
  assert.equal(obj.children.filter(x=>x.name==="blind-impression").length,1);
  ally.z=-15;vision.actor(obj,game,p,ally,false);assert(!obj.visible);
});
