import * as T from "three";
import { together } from "./floor.js";
import { height } from "./stairs.js";

// Use the very same models in furniture and on the ground.
export function paintItem(type, b, obj, glow, sign) {
  switch (type) {
    case "light":
      b.part(new T.CylinderGeometry(0.062,0.069,0.34,14),0,-0.04,0,"plain",0x364248);
      b.part(new T.CylinderGeometry(0.108,0.062,0.12,14),0,0.18,0,"plain",0x90928c);
      b.part(new T.CylinderGeometry(0.092,0.092,0.012,14),0,0.245,0,"neon",0xffefca);
      b.box(0,0.05,0.065,0.042,0.066,0.02,"neon",0xe99952);
      break;
    case "key":
      b.part(new T.TorusGeometry(0.09, 0.024, 6, 18), 0, 0.11, 0, "neon", 0xffdc6c);
      b.box(0, -0.09, 0, 0.04, 0.25, 0.04, "neon", 0xffdc6c);
      for (const y of [-0.1, -0.18]) b.box(0.05, y, 0, 0.11, 0.035, 0.04, "neon", 0xffdc6c);
      glow(obj, 0, 0, 0, 1.32, 1.32, 0xffc254, 0.65);
      break;
    case "fuse":
      b.box(0, 0, 0, 0.14, 0.39, 0.14, "neon", 0xffc044);
      for (const y of [-0.19, 0.19]) b.box(0, y, 0, 0.18, 0.09, 0.18, "plain", 0xe2ae45);
      b.box(0, 0, 0, 0.152, 0.23, 0.152, "neon", 0xffef9a);
      glow(obj, 0, 0, 0, 1.28, 1.28, 0xffae2a, 0.7);
      break;
    case "ward":
      b.box(0, 0, 0, 0.22, 0.45, 0.018, "neon", 0xff8051);
      b.box(0, 0, 0.012, 0.16, 0.38, 0.004, "plain", 0xa71a12);
      for (const y of [-0.087, 0, 0.087])
        b.box(0, y, 0.019, 0.068, 0.068, 0.004, "neon", 0xffd683, 0, Math.PI / 4);
      glow(obj, 0, 0, 0, 1.22, 1.22, 0xff6024, 0.54);
      break;
    case "tape":
      b.box(0, 0, 0, 0.52, 0.25, 0.045, "plain", 0x171b1b);
      b.box(0, 0.024, 0.026, 0.45, 0.13, 0.012, "neon", 0xe2c090);
      for (const x of [-0.127, 0.127]) {
        b.part(new T.CircleGeometry(0.047, 16), x, 0.025, 0.034, "plain", 0x111212);
        b.part(new T.CircleGeometry(0.019, 12), x, 0.025, 0.036, "plain", 0xefe2b2);
      }
      b.box(0, -0.067, 0.023, 0.33, 0.04, 0.012, "plain", 0x9d2211);
      break;
    case "log":
      b.box(0, 0, 0, 0.4, 0.46, 0.07, "plain", 0x3e836c);
      b.part(new T.PlaneGeometry(0.36, 0.14), 0, 0.05, 0.041, sign("เวรดึก", "#313b39", "#f2ebd7", true));
      glow(obj, 0, 0, 0.05, 1, 1, 0x80ffd0, 0.48);
      break;
    case "film":
      b.part(new T.CylinderGeometry(0.128, 0.128, 0.33, 18), 0, 0, 0, "neon", 0xffbc47);
      for (const y of [-0.18, 0.18]) b.part(new T.CylinderGeometry(0.15,0.15,0.04,18), 0,y,0,"plain",0x171519);
      b.box(0.17, 0, 0, 0.21, 0.25, 0.02, "plain", 0x482217);
      glow(obj, 0, 0, 0, 1, 1, 0xffcf6e, 0.58);
      break;
  }
}

// Recycle meshes across pickups, re-drops and rematches. A ring shows the
// exact landing spot while the item's silhouette stays clear of the steps.
export function buildDrops(scene, build, glow, sign) {
  const pool = new Map();
  const group = new T.Group();
  scene.add(group);
  function model(type) {
    const obj = new T.Group();
    const b = build(obj);
    paintItem(type, b, obj, glow, sign);
    b.finish();
    const stand = new T.Group();
    stand.add(obj);
    const mark = build(stand);
    mark.part(new T.RingGeometry(0.205, 0.225, 28), 0, 0.016, 0, "neon", 0x70eee4, 0, 0, -Math.PI / 2);
    mark.finish();
    return stand;
  }
  return function update(game, viewer, t) {
    for (const obj of group.children) obj.visible = false;
    if (!game) return;
    for (const d of game.drops) {
      if (!together(viewer, d)) continue;
      const { type, id } = d.item;
      if (!pool.has(type)) pool.set(type, []);
      const models = pool.get(type);
      let stand = models.find((m) => !m.visible);
      if (!stand) {
        stand = models.length ? models[0].clone() : model(type);
        group.add(stand);
        models.push(stand);
      }
      stand.visible = true;
      stand.position.set(d.x, height(d), d.z);
      const obj = stand.children[0];
      obj.rotation.set(-0.48, Math.atan2(viewer.x - d.x, viewer.z - d.z), 0, "YXZ");
      obj.position.y = 0.31 + Math.sin(3 * t + id) * 0.025;
    }
  };
}
