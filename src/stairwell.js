import * as T from "three";
import { texture } from "./materials.js";

// An enclosed concrete flight and a steel fire escape share the same rise.
export function createStairwell(fire) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x091115);
  scene.add(new T.HemisphereLight(0xb6dcec, 0x634532, 1.15));
  const light = new T.PointLight(fire ? 0xff5524 : 0xe4faff, 30, 10);
  light.position.set(-0.8, 4.5, -2.8);
  scene.add(light);
  const cube = new T.BoxGeometry();
  const finishes = new Map();
  function block(x, y, z, w, h, d, color, pitch = 0) {
    if (!finishes.has(color)) finishes.set(color, new T.MeshLambertMaterial({ color }));
    const part = new T.Mesh(cube, finishes.get(color));
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.x = pitch;
    scene.add(part);
  }
  const accent = fire ? 0xdb3921 : 0x427f8f;
  const pitch = -Math.atan2(3.2, 5.6);
  for (let n = 0; n < 16; n++) {
    const y = 3.1 - n * 0.2, z = -n * 0.35;
    block(0, y, z, 2.62, fire ? 0.07 : 0.21, 0.36, fire ? 0x50565d : 0x88897f);
    block(0, y + (fire ? 0.04 : 0.11), z - 0.14, 2.58, 0.01, 0.046, 0xdbb164);
    if (!(n % 2)) for (const s of [-1, 1]) block(s * 1.11, y + 0.55, z, 0.053, 1.1, 0.053, 0x3b4140);
  }
  for (const side of [-1,1]) {
    block(side * 1.32, 3, -2.67, 0.13, 8, 10, fire ? 0x414953 : 0x85928d);
    block(side * 1.1, 2.65, -2.65, 0.086, 0.082, 6.65, accent, pitch);
    block(side * 1.23, 3.21, -2.65, 0.04, 0.18, 6.65, accent, pitch);
    const z = side < 0 ? -6.89 : 1.56, y = side < 0 ? 0 : 3.2;
    block(0, y - 0.09, z - side * 0.7, 2.6, 0.19, 1.7, 0x575955);
    block(0, y + 1.21, z, 2.57, 2.44, 0.1, accent);
    block(0, y + 0.98, z - side * 0.09, 2.4, 0.076, 0.1, 0x9c9685);
    const number = texture(256, 128, (ctx) => {
      ctx.fillStyle = fire ? "#721f12" : "#123344"; ctx.fillRect(0,0,256,128);
      ctx.fillStyle = "#ffe9c8"; ctx.textAlign = "center"; ctx.font = "bold 72px monospace";
      ctx.fillText(side < 0 ? "02" : "03",128,88);
    });
    const sign = new T.Mesh(new T.PlaneGeometry(1.16, 0.58), new T.MeshBasicMaterial({ map: number }));
    sign.position.set(0,y + 1.75,z - side * 0.066);
    sign.rotation.y = side < 0 ? 0 : Math.PI;
    scene.add(sign);
  }
  return scene;
}

export function ride(camera, actor) {
  const down = actor.floor === 3;
  const fraction = actor.trip.time / actor.trip.duration;
  const t = down ? fraction : 1 - fraction;
  const bob = Math.sin(t * Math.PI * 16);
  camera.position.set(bob * 0.038, 4.76 - 3.2 * t + 0.035 * Math.abs(bob), 0.39 - t * 6.1);
  camera.rotation.set((down ? -0.5 : 0.34) * Math.sin(fraction * Math.PI), down ? 0 : Math.PI, 0, "YXZ");
}
