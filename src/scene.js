import { powerLevel } from "./power.js";
import { createStage } from "./staging.js";
import { buildSecurity, cctvTexture } from "./security-models.js";
import { feeds, watching } from "./cameras.js";
import { buildDrops } from "./loot.js";
import { carrying } from "./inventory.js";
import { createVision } from "./vision.js";
import { buildStairwells } from "./stairwell.js";
import { RISE, depth, height, onStair } from "./stairs.js";
import { dark } from "./abilities.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { texture, surfaces, surface, random } from "./materials.js";
import { walls, sides, wings } from "./floor.js";
import { buildWing, buildCrossings } from "./hall.js";
import { closetThreat } from "./storage.js";
import { buildProps } from "./props.js";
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
  const camera = new T.PerspectiveCamera(70, 1, 0.045, 52);
  camera.rotation.order = "YXZ";
  const u = { lamp: { value: 0 }, time: { value: 0 }, restored: { value: 0 }, power: { value: 1 }, exposure: { value: 1.05 } };
  u.shadowPass = { value: -1 };
  u.blind = { value: 0 };
  u.pulse = { value: new T.Vector4() };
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

  const shell = new T.Group();
  const architecture = builder(shell, materials);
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

  for (const w of walls) architecture.box(w.x, 1.675, w.z, w.w, 3.35, w.d, "wall");
  architecture.box(7.1, -0.05, -9, 28.6, 0.1, 29, "tile");
  architecture.box(7.1, 3.4, -9, 28.6, 0.1, 29, "plaster");
  architecture.finish();
  const rig = { hands: [], doors: [], lamps: [] };
  const floors = new Map();
  const build = (group) => builder(group, materials);
  // Keep both layouts resident. Share the static building shell and draw
  // just the current floor outside a stairwell.
  for (const number of [3, 2]) {
    const level = new T.Group();
    level.position.y = number === 2 ? -RISE : 0;
    level.add(number === 2 ? shell.clone() : shell);
    scene.add(level);
    const sections = wings.map((wing) => {
      const group = new T.Group();
      group.position.x = wing;
      level.add(group);
      buildWing(wing, group, build(group), glow, sign, number, build, rig);
      return group;
    });
    const links = build(level);
    buildCrossings(level, links, glow, sign, number, build, rig);
    links.finish();
    const props = new T.Group();
    level.add(props);
    floors.set(number, { level, sections, props, update: buildProps(props, build, glow, sign, number) });
  }
  const security = buildSecurity(scene, build, sign, glow, surface(cctvTexture(texture), 4, u));
  const drops = buildDrops(scene, build, glow, sign);
  const gates = buildStairwells(scene, build, sign, glow);
  function showFloor(self, game, t, hunting, shot) {
    const step = onStair(self), current = self?.floor || 3;
    const turn = step && depth(step,self) > 3.4;
    for (const [id, f] of floors) {
      f.level.visible = id === current || !!turn;
      if (!f.level.visible) continue;
      for (const [index, part] of f.sections.entries())
        part.visible = !step || wings[index] === step.x;
      f.props.visible = id === current;
      if (f.props.visible) f.update(game,t,hunting,shot);
    }
    for (const {lamp,circuit} of rig.lamps) lamp.visible = powerLevel(game) >= circuit;
    security(game);
    gates(game);
    drops(shot ? null : game, self, t);
  }
  const vision = createVision(scene, camera, u);
  // Only the occupant sees the spirit, at arm's length inside the wardrobe.
  const spirit = makeClosetSpirit({ ...materials, porcelain: surface(tex.plaster, 4, u) });
  spirit.visible = false;
  camera.add(spirit);
  scene.add(camera);
  const ghost = makeGhost(materials);
  scene.add(ghost);
  const cap = new T.Group();
  const hat = build(cap);
  hat.box(-0.055,1.91,0.042,0.37,0.19,0.29,"plain",0xeee0cb,0,0.2);
  hat.box(-0.057,1.91,0.195,0.042,0.12,0.01,"neon",0xc73119);
  hat.box(-0.057,1.91,0.195,0.12,0.042,0.01,"neon",0xc73119);
  hat.finish();
  ghost.add(cap);
  const embers = glow(ghost,0,1.52,0.32,0.93,1.24,0xff370f,0.62);
  const wardGlow = glow(ghost, 0, 1.1, 0, 1.86, 2.78, 0xff9944, 0.72);
  wardGlow.visible = false;
  const friends = colors.map((color, slot) => {
    const obj = makeFriend(materials, color, slot);
    scene.add(obj);
    return obj;
  });
  const stage = createStage({ scene, build, glow, sign, rig, camera, u, vision, ghost, cap, embers, wardGlow, friends, tex });
  let filming = false;
  const dust = new T.BufferGeometry();
  const xyz = [];
  for (const x of wings) for (let i = 0; i < 440; i++) xyz.push(x + random() * 3.6 - 1.8, random() * 3.3, 4 - random() * 26);
  dust.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xc3eee4,
      map: tex.glow,
      size: 0.013,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
    }),
  );
  scene.add(motes);

  let lowQuality = false;
  const syncViewport = createViewportSync(canvas, renderer, camera, () => document.hidden,
    () => document.documentElement.classList.contains("turned"));
  function resize(low) {
    lowQuality = low;
    return syncViewport(lowQuality);
  }
  function render(time, game, me, view, shot) {
    // Recheck the real element right before each draw. Some WebKit resume
    // paths change its geometry without dispatching a window resize.
    if (!syncViewport(lowQuality)) return false;
    const t = time * 0.001;
    u.time.value = t;
    u.shadowPass.value = -1;
    if (shot) {
      canvas.classList.remove("blind", "surveillance");
      vision.update(null);
      spirit.visible = false;
      const [x,,z] = shot.lens;
      const self = { floor: shot.floor, x, z };
      showFloor(self,game,t,false,shot);
      if (shot.action === "outside") {
        const lower = floors.get(2);
        lower.level.visible = true;
        lower.props.visible = false;
        for (const part of lower.sections) part.visible = true;
      }
      motes.position.y = (self.floor === 2 ? -RISE : 0) + .11*Math.sin(t*.61);
      stage.pose(shot,game,view.exposure);
      renderer.render(scene, camera);
      filming = true;
      return true;
    }
    if (filming) {
      stage.reset();
      filming = false;
    }
    const g = game?.ghost;
    const hunting = g?.slot === me;
    const player = hunting ? g : game?.players[me];
    const blind = player?.job === "blind";
    const feed = watching(player) && feeds[player.camera];
    // Reuse one renderer. The active lens sees the actual scene and actors,
    // while the simulation leaves the observer standing at the terminal.
    const self = feed ? (blind ? { ...feed, job: "blind", camera: player.camera } : feed) : player;
    canvas.classList.toggle("surveillance", !!feed);
    canvas.classList.toggle("blind", blind);
    showFloor(self,game,t,hunting);
    vision.update(self);
    u.exposure.value = view.exposure * (feed ? 1.65 : hunting ? 1.55 : 1);
    u.lamp.value = self && !feed && !self.hidden && !hunting && view.light && carrying(self, "light") && !dark(g,self) ? 1 : 0;
    u.power.value = self ? 1 : 1.4;
    u.restored.value = powerLevel(game);
    const since = (time - view.effect?.at) / 1000;
    if (game && since >= 0 && since < 2.1) {
      const strength = Math.sin(PI * since / 2.1);
      u.shadowPass.value = since / 2.1;
      u.exposure.value *= 1 + strength * (view.effect.power ? .35 : -.21);
      rig.paper.position.y = 2 + (view.effect.fax ? .18 * strength : 0);
    } else rig.paper.position.y = 2;
    if (feed) {
      camera.position.set(feed.x, height(feed) + feed.y, feed.z);
      camera.rotation.set(feed.pitch, feed.yaw, 0, "YXZ");
    } else if (self) {
      camera.position.set(self.x, height(self) + 1.57 + 0.029 * Math.sin(view.bob), self.z);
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
    const threat = closetThreat(self);
    spirit.visible = threat > 0;
    if (spirit.visible) {
      const approach = 1 - (1 - threat) ** 2;
      spirit.position.set((1 - approach) * 0.53, -0.055 + Math.sin(t * 2) * 0.009, -0.67 + 0.31 * approach);
      spirit.rotation.set(-0.14, -0.33 * (1 - approach), 0.26 * Math.sin(t * 1.5));
    }
    const masked = g && vision.actor(ghost, game, self, g, true);
    if (!g) {
      ghost.visible = true;
      vision.appearance(ghost, null);
    }
    cap.visible = g?.type === "doll";
    embers.visible = g?.type === "blackout" && !masked;
    ghost.position.set(g?.x ?? -0.1, (g ? height(g) : 0) + 0.033 + 0.046 * Math.sin(t * 2.3), g?.z ?? -5.86);
    ghost.rotation.y = g?.yaw ?? 0.06;
    wardGlow.visible = !!g?.stun && !masked;
    ghost.rotation.z = 0.019 * Math.sin(t * 1.5);
    ghost.rotation.x = g?.windup ? g.windup * 0.31 : 0;

    for (const [i, obj] of friends.entries()) {
      const p = game?.players[i];
      const shadow = self && vision.actor(obj,game,self,p,false);
      if (!self) obj.visible = false;
      if (obj.visible) {
        obj.position.set(p.x, height(p), p.z);
        obj.rotation.y = p.yaw + PI;
        obj.children.at(-1).visible = p.light && !shadow;
      }
    }
    motes.position.y = (self?.floor === 2 ? -RISE : 0) + 0.11 * Math.sin(t * 0.61);
    if (blind) {
      // Sprites use a built-in material and do not inherit the fog shader.
      // Hide distant halos so they cannot give away rooms beyond the cane.
      const sprites = [];
      const point = new T.Vector3();
      scene.traverseVisible((obj) => {
        if (obj.isSprite && obj.getWorldPosition(point).distanceTo(camera.position) > 5.5) {
          sprites.push(obj);
          obj.visible = false;
        }
      });
      renderer.render(scene, camera);
      for (const obj of sprites) obj.visible = true;
    } else renderer.render(scene, camera);
    return true;
  }

  // Photograph the actual models once, using the same renderer and hallway as the game.
  let portraits;
  function lobbyPortraits() {
    if (portraits) return portraits;
    const lens = new T.PerspectiveCamera(42, 4 / 5, 0.045, 52);
    const models = [...friends, ghost];
    renderer.setSize(320, 400, false);
    for (const obj of models) obj.visible = false;
    showFloor(null,null,0,false);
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

// A cracked, elongated porcelain mask with black sockets and hooked fingers.
// This is a local encounter and has no position in the hallway simulation.
function makeClosetSpirit(mats) {
  const group = new T.Group();
  const { ball, wire, finish } = builder(group, mats);
  ball(0, 0.014, -0.042, 0.147, 0.203, 0.117, "plain", 0x120d0e);
  ball(0, 0.012, 0.001, 0.115, 0.163, 0.097, "porcelain", 0xe3dcc9);
  ball(0, -0.069, 0.011, 0.083, 0.119, 0.073, "porcelain", 0xc2b29a);
  ball(0, -0.09, 0.078, 0.038, 0.065, 0.02, "plain", 0x1c0708);
  ball(0, -0.009, 0.096, 0.013, 0.029, 0.012, "porcelain", 0x998477);
  for (const s of sides) {
    ball(0.048 * s, 0.042, 0.088, 0.038, 0.029, 0.016, "plain", 0x0c080a, 0, s * 0.21);
    ball(0.044 * s, 0.039, 0.104, 0.005, 0.006, 0.003, "neon", 0xffd499);
    for (let i = 0; i < 4; i++) {
      const x = s * (0.03 + 0.009 * i);
      wire([[x, 0.03, 0.097], [x, 0.001, 0.095], [x * 1.24, -0.027 - i * 0.007, 0.082]], 0.0024, 0x280b08);
      const dx = s * (0.16 + i * 0.024);
      wire([[dx, -0.26, 0], [dx * 1.08, -0.08, 0.018], [dx * 0.87, 0.014 - i * 0.012, 0.045],
        [dx * 0.78, -0.009 - i * 0.012, 0.083]], 0.01, 0xa6a184);
    }
    for (let i = 0; i < 15; i++) {
      const x = s * (0.088 + random() * 0.062);
      wire([[s * 0.01, 0.194, -0.021], [x * 0.83, 0.133, 0.073], [x, 0.025, 0.081],
        [x * 0.87, -0.25 - random() * 0.2, 0.044]], 0.005, 0x161113);
    }
  }
  wire([[0.02, 0.147, 0.059], [-0.004, 0.119, 0.078], [0.019, 0.094, 0.087],
    [-0.022, 0.065, 0.096], [-0.014, 0.046, 0.098]], 0.002, 0x221211);
  finish();
  return group;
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
  // The work lights, masks and packs come off for the memory at the exit.
  const gear = new T.Group();
  group.add(gear);
  gear.name = "gear";
  const equipment = builder(gear, mats);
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
  equipment.box(0, 1.065, -0.206, 0.34, 0.41, 0.145, "plain", 0x383d37);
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
  equipment.ball(0, 1.472, 0.087, 0.149, 0.106, 0.105, "plain", 0x25282b);
  equipment.ball(0, 1.664, -0.01, 0.192, 0.055, 0.189, "plain", 0x191b1c);
  equipment.box(0, 1.667, 0.17, 0.135, 0.092, 0.056, "plain", strap);
  equipment.ball(0, 1.667, 0.2, 0.047, 0.047, 0.017, "plain", 0x797974);
  equipment.finish();
  finish();
  const b = builder(group, mats);
  b.ball(0, 1.667, 0.211, 0.036, 0.036, 0.014, "neon", 0xfff7bf);
  b.finish();
  return group;
}
