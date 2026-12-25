import * as T from "three";
import { CONTROL_ROOM, feeds, terminal } from "./cameras.js";
import { RISE } from "./stairs.js";

export function buildSecurity(scene, build, sign, glow) {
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
  display("CCTV   /   "+CONTROL_ROOM,x+0.29,2.33,z,1.64,0.36,"#112e31","#a9ffe7");
  b.box(x+0.28,1.64,z,0.18,0.94,1.54,"plain",0x171f21);
  b.box(x+0.28,1.12,z,0.14,0.31,0.22,"plain",0x4b5251);
  b.box(x+0.24,1.003,z,0.46,0.065,0.74,"plain",0x313b3d);
  display("ไม่มีสัญญาณ",x+0.17,1.63,z,1.39,0.8,"#15181b","#b1b9b8");
  for (const dy of [-1,1]) for (const dz of [-1,1]) {
    const n = (dy === 1 ? 1 : 3) + Number(dz === 1);
    lamps.part(new T.PlaneGeometry(0.675,0.365),x+0.16,base+1.66+dy*0.198,z+dz*0.35,
      sign("0"+n+" / 0"+(n+4),"#0c3837","#acffec",true),0xffffff,-Math.PI/2);
  }
  b.box(x-0.27,1.01,z,0.34,0.073,0.94,"plain",0x2b3537);
  for (let i=0;i<4;i++) for(let j=0;j<12;j++)
    b.box(x-0.38+i*0.07,1.054,z+(j-5.5)*0.073,0.052,0.019,0.059,"plain",i%2?0x839193:0x5f7373);
  glow(indicators,x-0.1,base+1.64,z,2.3,1.8,0x85fff0,0.34);
  b.finish();
  lamps.finish();
  return (game) => { indicators.visible = !!game && game.stage !== "search"; };
}
