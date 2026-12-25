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
