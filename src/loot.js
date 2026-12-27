import * as T from "three";
import { together } from "./floor.js";
import { height } from "./stairs.js";

import { paintItemModel } from "./item-models.js";

// Furniture, installed fuses, dropped items and inventory thumbnails all
// reference the same authored 3D geometry. Discovery stays a subtle
// separate halo, never an emissive block masquerading as the object.
const halos={
  key:[1.32,0xffc254,.65],
  fuse:[1.28,0xffae2a,.70],
  medkit:[1.18,0xc1f5c7,.48],
  ward:[1.22,0xff6024,.54],
  log:[1,0x80ffd0,.48],
  film:[1,0xffcf6e,.58],
};
export function paintItem(type,b,obj,glow,sign){
  if(!paintItemModel(type,b,sign))return;
  const halo=halos[type];
  if(halo)glow(obj,0,0,type==="log"?.05:0,halo[0],halo[0],halo[1],halo[2]);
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
