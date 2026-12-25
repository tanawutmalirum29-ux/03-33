import { cctvUnlocked } from "./power.js";
import * as T from "three";
import { CONTROL_ROOM, feeds, terminal } from "./cameras.js";
import { RISE } from "./stairs.js";
import { cctvAtlas, screenFeeds } from "./cctv-atlas.js";

// A single static atlas, decoded once; no camera renders, timers or render targets at runtime.
export function cctvTexture(texture) {
  const map = texture(768, 432, (c, w, h) => {
    c.fillStyle = "#071715"; c.fillRect(0, 0, w, h);
  });
  if (cctvAtlas) {
    const image = new Image();
    image.onload = () => {
      const canvas = map.image;
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      map.needsUpdate = true;
    };
    image.src = cctvAtlas;
  }
  return map;
}

// Four non-overlapping atlas tiles. UVs keep the photo upright on each display.
export function screenGeometry(tile) {
  const geo = new T.PlaneGeometry(1.28, 0.72);
  const uv = geo.attributes.uv;
  const col = tile % 2, row = Math.floor(tile / 2);
  // Half-texel guard prevents the adjacent photo bleeding into the bezel.
  const insetX = 0.5 / 768, insetY = 0.5 / 432;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, col / 2 + insetX + uv.getX(i) * (0.5 - 2 * insetX),
      (1 - row) / 2 + insetY + uv.getY(i) * (0.5 - 2 * insetY));
  }
  return geo;
}

export function buildSecurity(scene, build, sign, glow, screenMaterial) {
  const indicators = new T.Group();
  scene.add(indicators);
  const lamps = build(indicators);
  for (const [i, f] of feeds.entries()) {
    const mount = new T.Group();
    const y = f.y - (f.floor === 2 ? RISE : 0);
    mount.position.set(f.x,y,f.z);
    mount.rotation.set(f.pitch,f.yaw,0,"YXZ");
    scene.add(mount);
    const b = build(mount);
    b.box(0,0,0.26,0.34,0.28,0.41,"plain",0xb9c2b9);
    b.box(0,0.15,0.19,0.38,0.035,0.5,"plain",0x737f79);
    b.box(0,0,0.052,0.31,0.24,0.02,"plain",0x182124);
    for (const [r,z,color] of [[0.103,0.031,0x394349],[0.076,0.012,0x07131b]])
      b.part(new T.CylinderGeometry(r,r,0.025,16),0,0,z,"plain",color,0,0,Math.PI/2);
    b.box(0,0.36,0.29,0.075,0.64,0.08,"plain",0x292c2c);
    b.box(0,0.66,0.29,0.26,0.055,0.26,"plain",0x455150);
    const tag = sign("CAM 0" + (i+1), "#131c1e", "#eff2dc",true);
    for (const side of [-1,1])
      b.part(new T.PlaneGeometry(0.36,0.14),side*0.172,0,0.26,tag,0xffffff,side*Math.PI/2);
    b.finish();
    const led = mount.localToWorld(new T.Vector3(0.123,0.057,0.024));
    lamps.box(led.x,led.y,led.z,0.043,0.043,0.043,"neon",0xff381c);
    glow(indicators,led.x,led.y,led.z,0.34,0.34,0xff4020,0.84);
  }

  const consoleModel = new T.Group();
  consoleModel.position.y = -RISE;
  scene.add(consoleModel);
  const b = build(consoleModel);
  const x = terminal.x, z = terminal.z, base = -RISE;
  function display(text, px, py, pz, w, h, bg, color) {
    b.part(new T.PlaneGeometry(w,h),px,py,pz,sign(text,bg,color,true),0xffffff,-Math.PI/2);
  }
  display("ห้องกล้อง",terminal.wing+1.715,2.15,z+1.18,0.95,0.29,"#164c58","#beffef");
  // Rack-mounted 2 x 2 wall of large 16:9 monitors above the existing console.
  // Keep the cabinet drawers, wardrobe, door and interaction footprint intact.
  const wallX = x + 0.63, centerZ = z - 0.74;
  display("CCTV   /   " + CONTROL_ROOM, wallX - 0.14, 3.07, centerZ, 1.65, 0.23, "#112e31", "#a9ffe7");
  b.box(wallX + 0.13, 2.06, centerZ, 0.12, 1.82, 2.98, "plain", 0x242d2e);
  for (const [i, feed] of screenFeeds.entries()) {
    const py = i < 2 ? 2.52 : 1.65, pz = centerZ + (i % 2 ? 0.72 : -0.72);
    b.box(wallX, py, pz, 0.19, 0.84, 1.4, "plain", 0x202a2a);
    b.box(wallX - 0.101, py, pz, 0.018, 0.745, 1.305, "plain", 0x0b1111);
    // The powered screen plane hides this standby face after the puzzle restores power.
    display("CAM " + String(feed + 1).padStart(2, "0") + " / NO SIGNAL", wallX - 0.114, py, pz,
      1.28, 0.72, "#11191a", "#728682");
    lamps.part(screenGeometry(i), wallX - 0.12, base + py, pz, screenMaterial, 0xffffff, -Math.PI / 2);
    lamps.box(wallX - 0.108, base + py - 0.395, pz + 0.58, 0.022, 0.032, 0.045, "neon", 0x65e8aa);
    b.box(wallX + 0.055, py - 0.46, pz, 0.18, 0.065, 1.17, "plain", 0x555c59);
    b.wire([[wallX+0.08,py-0.42,pz],[wallX+0.08,py-0.49,pz-0.13],[wallX+0.08,1.07,pz-0.13]],0.022,0x16191a);
  }
  // Existing desk and drawers remain usable. Recorder, keyboard and trackball
  // are on the top of the original desk, not in the player's walking aisle.
  b.box(x+0.15,1.055,z-0.29,0.69,0.17,0.77,"plain",0x303d3d);
  b.box(x-0.201,1.055,z-0.29,0.016,0.13,0.68,"plain",0x121c1d);
  for (let i=0;i<6;i++) b.box(x-0.213,1.058,z-0.54+i*0.09,0.016,0.025,0.043,"plain",0x5a6c69);
  lamps.box(x-0.224,base+1.08,z-0.53,0.016,0.024,0.044,"neon",0x64e7ab);
  b.box(x-0.26,1.006,z+0.19,0.39,0.058,0.97,"plain",0x273236);
  for (let i=0;i<4;i++) for(let j=0;j<12;j++)
    b.box(x-0.39+i*0.075,1.047,z+0.19+(j-5.5)*0.073,0.055,0.018,0.058,"plain",i%2?0x839193:0x5f7373);
  b.ball(x-0.23,1.075,z+0.69,0.11,0.065,0.11,"plain",0x818c88);
  glow(indicators,wallX-0.38,base+2.0,centerZ,3.0,2.1,0x85fff0,0.24);
  b.finish();
  lamps.finish();
  return (game) => { indicators.visible = cctvUnlocked(game); };
}
