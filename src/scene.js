import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { texture, surfaces, surface, random } from "./materials.js";
import { walls, rows, sides } from "./game.js";
import { drawSignText } from "./sign-text.js";
import { createViewportSync } from "./viewport.js";

const PI = Math.PI;
const colors = [0xf3ad43, 0x6dc8ec, 0xe78276, 0x97cd6d, 0xb893f9];

// Batch all stationary shapes of a material into one draw call.
function builder(group, materials) {
  const batches = new Map();
  function part(geo, x, y, z, material, tint = 0xffffff, ry = 0, rz = 0, rx = 0) {
    geo.rotateX(rx);
    geo.rotateZ(rz);
    geo.rotateY(ry);
    geo.translate(x, y, z);
    const paint = new T.Color(tint).convertLinearToSRGB();
    const rgb = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) paint.toArray(rgb, i);
    geo.setAttribute("tint", new T.BufferAttribute(rgb, 3));
    const mat = materials[material] ?? material;
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geo);
  }
  function box(x, y, z, w, h, d, ...args) {
    part(new T.BoxGeometry(w, h, d), x, y, z, ...args);
  }
  function ball(x, y, z, w, h, d, ...args) {
    part(new T.SphereGeometry(1, 12, 10).scale(w, h, d), x, y, z, ...args);
  }
  function wire(points, width, color) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    part(new T.TubeGeometry(path, 18, width, 6, false), 0, 0, 0, "plain", color);
  }
  function finish() {
    for (const [mat, shapes] of batches) group.add(new T.Mesh(mergeGeometries(shapes), mat));
  }
  return { part, box, ball, wire, finish };
}

export function createScene(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "low-power" });
  const scene = new T.Scene();
  scene.background = new T.Color(0x101d1e);
  const camera = new T.PerspectiveCamera(70, 1, 0.045, 36);
  camera.rotation.order = "YXZ";
  const u = { lamp: { value: 0 }, time: { value: 0 }, power: { value: 1 }, exposure: { value: 1.05 } };
  const tex = surfaces();
  const materials = {};
  for (const [name, mode] of Object.entries({ plain: 0, wall: 1, tile: 2, plaster: 3, wood: 0, neon: 4 })) {
    materials[name] = surface(tex[name] || tex.plain, mode, u);
  }
  function glow(group, x, y, z, w, h, color, opacity) {
    const obj = new T.Sprite(
      new T.SpriteMaterial({
        map: tex.glow,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    obj.position.set(x, y, z);
    obj.scale.set(w, h, 1);
    group.add(obj);
    return obj;
  }

  const { part, box, wire, finish } = builder(scene, materials);
  const sign = (text, background, color, lit = false) =>
    surface(
      texture(256, 96, (c) => {
        c.fillStyle = background;
        c.fillRect(0, 0, 256, 96);
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.strokeRect(6, 6, 244, 84);
        c.fillStyle = color;
        drawSignText(c, text, 256, 96);
      }),
      lit ? 4 : 0,
      u,
    );

  // Corridor, doorways and windows
  for (const w of walls) box(w.x, 1.675, w.z, w.w, 3.35, w.d, "wall");
  box(0, -0.05, -9, 14.4, 0.1, 23, "tile");
  box(0, 3.4, -9, 14.4, 0.1, 23, "plaster");
  for (const z of [1.5, -5.5, -12.5, -19.35]) {
    box(0, 3.21, z, 3.7, 0.28, 0.26, "wall");
    box(0, 3.034, z, 0.36, 0.078, 1.85, "plain", 0x323633);
    for (const x of [-0.09, 0.09]) box(x, 2.974, z, 0.063, 0.05, 1.67, "neon", 0xceffff);
    glow(scene, 0, 2.93, z + 0.45, 2.3, 1.24, 0x96fcff, 0.48);
    for (const side of sides) {
      box(side * 1.735, 1.5, z, 0.17, 3, 0.32, "wall");
      box(side * 1.67, 0.07, z, 0.15, 0.14, 0.36, "plain", 0x31352f);
    }
  }
  for (const side of sides) {
    for (const x of [1.29, 1.45, 1.59]) {
      part(
        new T.CylinderGeometry(0.044, 0.044, 21.6, 9),
        side * x,
        2.94,
        -8.65,
        "plain",
        x > 1.4 ? 0x56534b : 0x784633,
        0,
        0,
        PI / 2,
      );
    }
    for (let z = -18; z <= 2; z += 2) box(side * 1.49, 2.885, z, 0.64, 0.033, 0.055, "plain", 0x2d3330);
    for (const [n, z] of rows.entries()) {
      const a = side * 1.9;
      box(a, 2.93, z, 0.2, 0.86, 1.6, "wall");
      for (const e of sides) {
        box(a, 1.25, z + 0.8 * e, 0.36, 2.5, 0.115, "wood", 0x735f53);
        box(a, 1.24, z + 0.75 * e, 0.28, 2.48, 0.03, "plain", 0x171b19);
      }
      box(a, 2.51, z, 0.36, 0.14, 1.72, "wood", 0x735f53);
      // Inner face of the half-open door
      box(side * 2.72, 1.2, z - 0.61, 1.5, 2.4, 0.09, "wood", 0xb2a299, -side * 0.14);
      box(side * 3.29, 1.02, z - 0.43, 0.084, 0.19, 0.12, "plain", 0xab854a);
      const number = 301 + n * 2 + (side > 0 ? 1 : 0);
      const plate = sign(String(number), "#251f1b", "#ffe4af");
      box(side * 1.76, 1.77, z + 1.16, 0.065, 0.22, 0.58, "plain", 0x35251b);
      part(new T.PlaneGeometry(0.54, 0.2), side * 1.72, 1.77, z + 1.16, plate, 0xffffff, (-side * PI) / 2);
      box(side * 1.75, 1.26, z + 1.07, 0.11, 0.16, 0.09, "plain", 0x8a8c7e);
      if (side === 1 && n !== 1) {
        box(1.72, 2.32, z + 1.25, 0.2, 0.3, 0.23, "plain", 0x382520);
        box(1.59, 2.32, z + 1.25, 0.1, 0.21, 0.16, "neon", 0xff3c19);
        glow(scene, 1.45, 2.32, z + 1.3, 1.8, 1.92, 0xff200d, 0.85);
      }
      // Bed, table and barred window
      const x = side * 6.14;
      box(x, 0.45, z, 1, 0.9, 1.5, "wood", 0xbeb19a);
      box(x, 0.93, z, 1.1, 0.07, 1.6, "wood");
      for (const y of [0.26, 0.62]) {
        box(x - side * 0.5, y, z, 0.06, 0.32, 1.36, "wood");
        box(x - side * 0.56, y, z, 0.075, 0.05, 0.25, "plain", 0x30261c);
      }
      box(side * 5.56, 0.24, z + 2, 2.72, 0.44, 1.36, "wood", 0x776956);
      box(side * 5.56, 0.55, z + 2, 2.72, 0.24, 1.36, "plaster", 0xf8ece0);
      box(side * 6.44, 0.76, z + 2, 0.51, 0.2, 1.08, "plain", 0xbcb4a3);
      box(side * 4.98, 0.68, z + 2, 1.46, 0.08, 1.4, "plaster", n === 1 ? 0x834d47 : 0x4e7067);
      box(side * 6.96, 1.96, z, 0.06, 1.92, 2.9, "neon", 0x315973);
      for (let k = -4; k <= 4; k++) box(side * 6.88, 1.95, z + k * 0.35, 0.08, 2, 0.04, "plain", 0x151817);
      for (const y of [1, 1.98, 2.92]) box(side * 6.88, y, z, 0.15, 0.07, 2.97, "plain", 0x201a16);
      for (const e of sides)
        for (let k = 0; k < 6; k++) {
          box(
            side * (6.73 + 0.052 * (k % 2)),
            1.76,
            z + e * (1.42 - k * 0.1),
            0.08,
            2.56 + random() * 0.1,
            0.14,
            "wood",
            0x838f82,
          );
        }
      box(side * 3.4, 1.03, z - 3.1, 1.65, 2.06, 0.52, "wood", 0x978373);
      for (const delta of [-0.4, 0.4])
        box(side * 3.4 + delta, 1.08, z - 2.81, 0.76, 1.9, 0.05, "wood", 0xb5a187);
    }
  }
  const notice = sign("ชั้น 3", "#34372d", "#ffe9bc");
  for (const z of [-4.8, -11.8]) {
    part(new T.PlaneGeometry(0.8, 0.34), 1.78, 1.81, z, notice, 0xffffff, -PI / 2);
    box(1.65, 1.18, z, 0.26, 0.65, 0.51, "plain", 0x7f2013);
    box(1.49, 1.21, z, 0.06, 0.42, 0.35, "plain", 0x222621);
    box(1.455, 1.24, z, 0.025, 0.28, 0.21, "plain", 0xbc3927);
  }
  for (const z of [-4.8, -11.8, -18]) {
    wire(
      [
        [-1.55, 2.91, z],
        [0.2, 2.49, z + 0.29],
        [1.45, 2.92, z],
      ],
      0.018,
      0x100f0d,
    );
    wire(
      [
        [-1.61, 2.96, z + 0.08],
        [-0.58, 2.56, z + 0.18],
        [1.48, 2.92, z + 0.05],
      ],
      0.013,
      0x151613,
    );
  }
  wire(
    [
      [-1.58, 2.91, -1.8],
      [-1.64, 1.64, -3.2],
      [-1.75, 0.09, -4.3],
      [-0.67, 0.025, -4.8],
      [1.6, 0.03, -4.3],
      [1.64, 1.17, -4.8],
    ],
    0.021,
    0x151514,
  );
  for (let i = 0; i < 57; i++) {
    box(
      (random() - 0.5) * 3.42,
      0.009 + random() * 0.008,
      1 - random() * 20,
      0.1 + random() * 0.18,
      0.009,
      0.28,
      "plain",
      i % 3 ? 0xb6b3a0 : 0x594839,
      random() * PI,
    );
  }
  for (const z of [2.2, -19.49]) {
    const dir = z > 0 ? -1 : 1;
    for (const side of sides) {
      box(side * 0.58, 1.24, z + dir * 0.06, 1.138, 2.48, 0.1, "plain", z > 0 ? 0x30544c : 0x272c2c);
      box(side * 0.53, 1.85, z + dir * 0.14, 0.42, 0.55, 0.064, "plain", 0x101914);
      box(side * 0.54, 1.01, z + dir * 0.17, 0.84, 0.068, 0.13, "plain", 0xa09780);
    }
    const plate =
      z > 0 ? sign("ทางออก", "#00663b", "#daffd0", true) : sign("ปิด", "#78100b", "#ffb48c", true);
    part(new T.PlaneGeometry(1.14, 0.4), 0, 2.72, z + dir * 0.13, plate, 0xffffff, z > 0 ? PI : 0);
    glow(scene, 0, 2.65, z + dir * 0.19, 2.15, 1.6, z > 0 ? 0x37ff91 : 0xff4d23, 0.31);
  }
  finish();

  const fuses = rows.map(() => {
    const group = new T.Group();
    const b = builder(group, materials);
    b.box(0, 0, 0, 0.14, 0.39, 0.14, "neon", 0xffc044);
    for (const y of [-0.19, 0.19]) b.box(0, y, 0, 0.18, 0.09, 0.18, "plain", 0xe2ae45);
    b.box(0, 0, 0, 0.152, 0.23, 0.152, "neon", 0xffef9a);
    glow(group, 0, 0, 0, 1.28, 1.28, 0xffae2a, 0.7);
    b.finish();
    scene.add(group);
    return group;
  });
  const ghost = makeGhost(materials);
  scene.add(ghost);
  const friends = colors.map((color, slot) => {
    const obj = makeFriend(materials, color, slot);
    scene.add(obj);
    return obj;
  });
  const dust = new T.BufferGeometry();
  const xyz = [];
  for (let i = 0; i < 480; i++) xyz.push(random() * 3.6 - 1.8, random() * 3.3, 2 - random() * 21);
  dust.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xc3eee4,
      size: 0.013,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
    }),
  );
  scene.add(motes);

  let lowQuality = false;
  const syncViewport = createViewportSync(canvas, renderer, camera, () => document.hidden);
  function resize(low) {
    lowQuality = low;
    return syncViewport(lowQuality);
  }
  function render(time, game, me, view) {
    // Recheck the real element right before each draw. Some WebKit resume
    // paths change its geometry without dispatching a window resize.
    if (!syncViewport(lowQuality)) return false;
    const t = time * 0.001;
    u.time.value = t;
    const g = game?.ghost;
    const hunting = g?.slot === me;
    const self = hunting ? g : game?.players[me];
    u.exposure.value = view.exposure * (hunting ? 1.55 : 1);
    u.lamp.value = self && !hunting && view.light ? 1 : 0;
    u.power.value = self ? 1 : 1.4;
    if (self) {
      camera.position.set(self.x, 1.57 + 0.029 * Math.sin(view.bob), self.z);
      camera.rotation.set(view.pitch, view.yaw, 0, "YXZ");
    } else {
      camera.position.set(0.16, 1.29 + Math.sin(t * 0.53) * 0.018, 1.09);
      camera.rotation.set(
        0.045,
        Math.min(0.39, camera.aspect * (camera.aspect < 1 ? 0.463 : 0.23)) + 0.006 * Math.sin(t * 0.35),
        -0.029,
        "YXZ",
      );
    }
    ghost.visible = !g || (!hunting && g.active && g.delay === 0);
    ghost.position.set(g?.x ?? -0.1, 0.033 + 0.046 * Math.sin(t * 2.3), g?.z ?? -5.86);
    ghost.rotation.y = g?.yaw ?? 0.06;
    ghost.rotation.z = 0.019 * Math.sin(t * 1.5);
    for (const [i, f] of fuses.entries()) {
      const fuse = game?.fuses[i];
      f.visible = !!fuse && !fuse.taken;
      if (f.visible) {
        f.position.set(fuse.x, 1.36 + 0.065 * Math.sin(3 * t), fuse.z);
        f.rotation.y = t * 1.8;
      }
    }
    for (const [i, obj] of friends.entries()) {
      const p = game?.players[i];
      obj.visible = !!p && i !== me;
      if (obj.visible) {
        obj.position.set(p.x, 0, p.z);
        obj.rotation.y = p.yaw + PI;
        obj.children.at(-1).visible = p.light;
      }
    }
    motes.position.y = 0.11 * Math.sin(t * 0.61);
    renderer.render(scene, camera);
    return true;
  }

  // Photograph the actual models once, using the same renderer and hallway as the game.
  let portraits;
  function lobbyPortraits() {
    if (portraits) return portraits;
    const lens = new T.PerspectiveCamera(42, 4 / 5, 0.045, 36);
    const models = [...friends, ghost];
    renderer.setSize(320, 400, false);
    for (const obj of [...models, ...fuses]) obj.visible = false;
    portraits = models.map((obj, i) => {
      const spirit = obj === ghost;
      const x = spirit ? 0.83 : -0.32;
      lens.position.set(x, spirit ? 1.4 : 1.3, -0.95);
      obj.position.set(x, 0, -2.57);
      obj.rotation.set(0, spirit ? 0.08 : i % 2 ? -0.36 : 0.36, 0);
      obj.visible = true;
      u.lamp.value = spirit ? 0.42 : 0.58;
      u.exposure.value = 1.14;
      renderer.render(scene, lens);
      obj.visible = false;
      return canvas.toDataURL("image/webp", 0.94);
    });
    render(performance.now(), null, 0, { exposure: 1.05 });
    return portraits;
  }
  return { resize, render, lobbyPortraits };
}

function makeGhost(mats) {
  const group = new T.Group();
  const { part, ball, wire, finish } = builder(group, mats);
  // Torn nightdress, sloped shoulders and long strands of hair.
  const dress = new T.CylinderGeometry(0.155, 0.365, 1.25, 40, 8, true);
  const pos = dress.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getX(i), pos.getZ(i));
    const ripple = 1 + 0.095 * Math.sin(a * 14 + pos.getY(i) * 0.51);
    pos.setXYZ(
      i,
      pos.getX(i) * ripple,
      pos.getY(i) + (pos.getY(i) < -0.61 ? random() * 0.155 : 0),
      pos.getZ(i) * ripple * 0.71,
    );
  }
  dress.computeVertexNormals();
  part(dress, 0.016, 0.792, 0, "plaster", 0xa59e91);
  ball(0, 1.45, 0, 0.218, 0.159, 0.136, "plaster", 0xaaa197);
  for (const s of sides) {
    wire(
      [
        [s * 0.17, 1.46, 0],
        [s * 0.295, 1.16, -0.025],
        [s * 0.329, 0.74, 0.105],
      ],
      0.043,
      0x745b51,
    );
    ball(s * 0.325, 0.69, 0.113, 0.053, 0.11, 0.046, "plain", 0x59453b);
    for (let k = 0; k < 4; k++)
      wire(
        [
          [s * 0.32, 0.66, 0.105],
          [s * (0.31 + k * 0.021), 0.57, 0.14],
          [s * (0.3 + k * 0.024), 0.51 + random() * 0.04, 0.16],
        ],
        0.008,
        0x503327,
      );
    ball(s * 0.114, 0.13, 0, 0.05, 0.148, 0.062, "plain", 0x564335);
  }
  ball(-0.035, 1.7, 0.083, 0.163, 0.228, 0.167, "plain", 0x100e0e, 0, 0.3);
  ball(-0.05, 1.65, 0.166, 0.092, 0.132, 0.089, "plain", 0x534a49, 0, 0.32);
  for (const s of sides) {
    ball(-0.05 + s * 0.041, 1.66 + s * 0.013, 0.242, 0.029, 0.024, 0.017, "plain", 0x1b1012);
    ball(-0.05 + s * 0.041, 1.66 + s * 0.013, 0.256, 0.009, 0.008, 0.006, "neon", 0xffc9a3);
  }
  for (let i = 0; i < 56; i++) {
    const a = (i * PI * 2) / 56;
    const x = 0.155 * Math.cos(a),
      z = 0.168 * Math.sin(a);
    const l = 0.97 + random() * 0.46;
    // Part the hair slightly around the eyes.
    let parting = x;
    if (z > 0.08) {
      if (x < -0.015) parting = Math.min(-0.116, x);
      else if (x > 0.01) parting = Math.max(0.077, x);
    }
    wire(
      [
        [x * 0.32 - 0.07, 1.9, 0.1],
        [parting - 0.043, 1.745, z + 0.105],
        [x * 1.16 - 0.01, 1.49, z + 0.125],
        [x * 1.28 - 0.036, l, z + 0.16],
      ],
      0.009 + random() * 0.014,
      0x110e0d,
    );
  }
  finish();
  return group;
}

function makeFriend(mats, color, slot) {
  const group = new T.Group();
  const { ball, box, finish } = builder(group, mats);
  const skin = [0xbd815c, 0xdba37b, 0xb37050, 0xd9976a, 0xca916f][slot];
  const hair = [0x231b17, 0x201b20, 0x40271f, 0x181915, 0x352528][slot];
  const strap = 0x242831;
  for (const s of sides) {
    box(s * 0.115, 0.43, 0, 0.171, 0.82, 0.2, "plain", 0x393d4a);
    box(s * 0.115, 0.066, 0.035, 0.195, 0.13, 0.32, "plain", 0x161412);
    box(s * 0.265, 1.13, 0.018, 0.141, 0.46, 0.22, "plain", color, 0, s * 0.09);
    box(s * 0.284, 0.88, 0.02, 0.14, 0.11, 0.21, "plain", strap);
    box(s * 0.284, 0.77, 0.03, 0.115, 0.13, 0.15, "plain", skin);
    box(s * 0.266, 1.16, 0.02, 0.148, 0.04, 0.23, "plain", 0xbfbc9f, 0, s * 0.09);
    // Backpack webbing, buckles and folded collar.
    box(s * 0.147, 1.17, 0.162, 0.062, 0.48, 0.04, "plain", strap, 0, -s * 0.095);
    box(s * 0.148, 1.18, 0.188, 0.069, 0.052, 0.019, "plain", 0x858477);
    box(s * 0.148, 1.18, 0.199, 0.047, 0.026, 0.01, "plain", strap);
    box(s * 0.069, 1.365, 0.149, 0.078, 0.145, 0.045, "plain", color, 0, -s * 0.48);
  }
  box(0, 1.085, 0, 0.43, 0.61, 0.32, "plain", color);
  box(0, 1.065, -0.206, 0.34, 0.41, 0.145, "plain", 0x383d37);
  box(0, 1.085, 0.163, 0.014, 0.61, 0.012, "plain", strap);
  box(0, 1.38, 0, 0.22, 0.15, 0.23, "plain", strap);
  ball(0, 1.57, 0, 0.164, 0.207, 0.165, "plain", skin);
  ball(0, 1.66, -0.038, 0.185, 0.15, 0.18, "plain", hair);
  if (slot === 1 || slot === 3) ball(0, 1.56, -0.1, 0.186, 0.235, 0.135, "plain", hair);
  for (const s of sides) {
    ball(s * 0.158, 1.55, 0, 0.03, 0.045, 0.025, "plain", skin);
    ball(s * 0.061, 1.572, 0.151, 0.017, 0.024, 0.012, "plain", 0x161517);
    box(s * 0.063, 1.608, 0.151, 0.052, 0.012, 0.014, "plain", hair, s * 0.39, s * 0.12);
  }
  ball(0, 1.472, 0.087, 0.149, 0.106, 0.105, "plain", 0x25282b);
  ball(0, 1.664, -0.01, 0.192, 0.055, 0.189, "plain", 0x191b1c);
  box(0, 1.667, 0.17, 0.135, 0.092, 0.056, "plain", strap);
  ball(0, 1.667, 0.2, 0.047, 0.047, 0.017, "plain", 0x797974);
  finish();
  const b = builder(group, mats);
  b.ball(0, 1.667, 0.211, 0.036, 0.036, 0.014, "neon", 0xfff7bf);
  b.finish();
  return group;
}
