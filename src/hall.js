import { circuit } from "./power.js";
import * as T from "three";
import { exit, north, panel, radio, rows, sides, south, wings, exteriorFacing } from "./floor.js";
import { hideable } from "./storage.js";
import { CONTROL_ROOM } from "./cameras.js";
import { random } from "./materials.js";

const PI = Math.PI;

export function buildWing(wing, scene, { part, box, wire, finish }, glow, sign, floor, build, rig) {
  const lower = floor === 2;
  for (const [i,z] of [1.5, -5.5, -12.5, -19.35].entries()) {
    box(0, 3.21, z, 3.7, 0.28, 0.26, "wall");
    box(0, 3.034, z, 0.36, 0.078, 1.85, "plain", 0x323633);
    const lamp = new T.Group(); scene.add(lamp);
    const b = build(lamp);
    for (const x of [-0.09,0.09]) {
      box(x,2.98,z,.063,.05,1.67,"plain",0x737b72);
      b.box(x,2.974,z,.064,.052,1.67,"neon",lower ? 0xb8efd2 : wing ? 0xffd295 : 0xceffff);
    }
    b.finish();
    glow(lamp,0,2.93,z+.45,2.3,1.24,wing ? 0xffa154 : 0x96fcff,.48);
    rig.lamps.push({lamp,circuit:circuit(i,floor,Number(!!wing))});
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
      const number = floor * 100 + (wing ? 7 : 1) + n * 2 + (side > 0 ? 1 : 0);
      if(number !== CONTROL_ROOM) {
        {
          // One ordinary wooden door, attached to a fixed jamb hinge.
          // Its closed centre is x=1.9,z=0; a quarter turn into the
          // room puts the panel at the authored open-leaf footprint
          // (x=2.72,z=-.61). No sliding into the wall, half-height
          // stand-in or floor/ceiling sliding rails.
          const hinge=new T.Group();scene.add(hinge);
          hinge.position.set(side*2.005,0,z-.715);
          const leaf=new T.Group();hinge.add(leaf);
          leaf.position.set(-side*.105,0,.715);
          leaf.rotation.y=PI/2;
          const b=build(leaf);
          b.box(0,1.20,0,1.48,2.38,.12,"wood",0xa69075);
          for(const y of [.48,1.61])b.box(0,y,0,1.31,.75,.135,"wood",0x8b795d);
          for(const face of [-1,1]){
            // The handle is at +Z in the closed doorway, opposite the hinge.
            b.box(-.55,1.03,face*.075,.11,.21,.024,"plain",0x665b48);
            b.box(-.49,1.04,face*.108,.22,.046,.06,"plain",0xab854a);
          }
          b.finish();
          for(const y of [.28,1.18,2.10]){
            part(new T.CylinderGeometry(.028,.028,.16,9),side*2.005,y,z-.715,"plain",0x615b4d);
            box(side*2.03,y,z-.755,.074,.12,.10,"plain",0x605b4c);
          }
          (rig.roomDoors??=[]).push({number,hinge,leaf,open:side*PI/2,closed:0});
        }
      } else {
        box(a,2.62,z,.38,.36,1.78,"plain",0x394743);
        for(const e of sides) box(a,1.25,z+e*.78,.36,2.5,.10,"plain",0x46534c);
      }
      if(number!==CONTROL_ROOM){
        box(side*4.4,3.06,z,.45,.11,.65,"plain",0x5a5d55);
        const lamp=new T.Group();scene.add(lamp);const bulb=build(lamp);bulb.box(side*4.4,2.99,z,.32,.06,.52,"neon",0xe6e2c1);bulb.finish();rig.lamps.push({lamp,roomNumber:number});
        box(side*2.07,1.22,z+1.22,.12,.20,.14,"plain",0x79786b);box(side*2.145,1.24,z+1.22,.035,.08,.07,"plain",0xe0d8c1);
      }
      const plate = sign(String(number), lower ? "#a5a99a" : "#a9a195", "#252b29");
      box(side * 1.77, 1.77, z + 1.16, 0.066, 0.29, 0.73, "plain", 0x6c7169);
      part(new T.PlaneGeometry(0.69, 0.26), side * 1.735, 1.77, z + 1.16, plate, 0xffffff, (-side * PI) / 2);
      box(side * 1.75, 1.26, z + 1.07, 0.11, 0.16, 0.09, "plain", 0x8a8c7e);
      if (side === 1 && n !== 1) {
        box(1.72, 2.32, z + 1.25, 0.2, 0.3, 0.23, "plain", 0x382520);
        box(1.59, 2.32, z + 1.25, 0.1, 0.21, 0.16, "neon", 0xb32c19);
        glow(scene, 1.45, 2.32, z + 1.3, 1.5, 1.62, 0xff200d, 0.30);
      }
      // Bed, table and barred window
      const x = side * 6.14;
      const frame = lower ? "plain" : "wood", tint = lower ? 0x516461 : 0xc6ac91;
      box(x + side * 0.46, 0.45, z, 0.08, 0.90, 1.42, frame, tint);
      for (const h of [0.04, 0.47, 0.93]) box(x, h, z, 1.04, 0.07, 1.5, frame, tint);
      for (const end of sides) box(x, 0.45, z + end * 0.714, 1, 0.9, 0.08, frame, tint);
      if (lower && wing) {
        // The moving steel trays and their labels are built with the props.
        for (let i = 0; i < 3; i++) {
          const bx = side * (4.68 + 0.87 * i);
          box(bx, 0.96, z + 2.59, 0.84, 1.92, 0.14, "plain", 0x243130);
          for (const end of sides) box(bx + end * 0.4, 0.96, z + 2.08, 0.04, 1.92, 1.16, "plain", 0x526563);
          for (let j = 0; j <= 4; j++) box(bx, 0.04 + j * 0.46, z + 2.08, 0.8, 0.04, 1.16, "plain", 0x526563);
        }
      } else if (lower) {
        // Infirmary cots, tubular rails and an IV bag.
        box(x - side * 0.58, 0.62, z + 2, 2.63, 0.24, 1.3, "plain", 0xacd1bf);
        box(x - side * 0.12, 0.77, z + 2, 1.43, 0.14, 1.34, "plaster", 0x587f77);
        for (const e of sides) {
          const cx = x - side * 0.58 + e * 1.26;
          for (const dz of sides) box(cx, 0.55, z + 2 + dz * 0.59, 0.06, 1.1, 0.06, "plain", 0xaabbbb);
          box(cx, 1.13, z + 2, 0.06, 0.06, 1.26, "plain", 0xaabbbb);
        }
        box(side * 4.6, 1.04, z + 1.57, 0.034, 2.08, 0.034, "plain", 0xe4ece3);
        box(side * 4.69, 1.81, z + 1.57, 0.18, 0.38, 0.09, "plain", 0x996146);
        wire([[side*4.7,1.65,z+1.57],[side*4.85,1.02,z+1.6],[side*5.3,0.84,z+1.8]],0.013,0xaaccc1);
      } else if (wing && number !== 312) {
        // Disused rooms in B are now storage for the dorm's records.
        for (let column = 0; column < 3; column++) {
          const bx = side * (4.69 + column * 0.86);
          for (let h = 0; h < 1 + (number + column) % 3; h++) {
            const y = 0.29 + h * 0.58;
            box(bx, y, z + 2, 0.82, 0.57, 1.16, "plain", h % 2 ? 0x937253 : 0xb99875);
            box(bx, y, z + 2, 0.11, 0.58, 1.17, "plain", 0x785d43);
            box(bx + 0.18, y + 0.06, z + 1.41, 0.2, 0.09, 0.01, "plain", 0xe6dbc9);
          }
        }
      } else {
        box(side * 5.56, 0.24, z + 2, 2.72, 0.44, 1.36, "wood", 0x776956);
        box(side * 5.56, 0.55, z + 2, 2.72, 0.24, 1.36, "plaster", 0xf8ece0);
        box(side * 6.44, 0.76, z + 2, 0.51, 0.2, 1.08, "plain", 0xbcb4a3);
        box(side * 4.98, 0.68, z + 2, 1.46, 0.08, 1.4, "plaster", n === 1 ? 0x834d47 : 0x4e7067);
      }
      if (number === 312) {
        // The clock above May's bed stopped at 03:33.
        const wall = 6.89, clockZ = z + 2.22;
        part(new T.CylinderGeometry(0.42, 0.42, 0.1, 32), wall, 2.13, clockZ, "plain", 0x392a1d, 0, PI / 2);
        part(new T.CircleGeometry(0.36, 32), wall - 0.055, 2.13, clockZ, "plain", 0xede3c0, -PI / 2);
        function hand(angle, length, width, color, depth) {
          const pivot = new T.Group();
          scene.add(pivot);
          pivot.position.set(wall - depth, 2.13, clockZ);
          const b = build(pivot);
          b.box(0, length / 2, 0, 0.01, length, width, "plain", color);
          b.finish();
          pivot.rotation.x = angle;
          rig.hands.push({ pivot, angle });
        }
        for (let k = 0; k < 12; k++) {
          const a = k * PI / 6;
          box(wall - 0.064, 2.13 + 0.31 * Math.cos(a), clockZ + 0.31 * Math.sin(a),
            0.01, 0.058, 0.015, "plain", 0x392b20, 0, 0, a);
        }
        hand(3.55 * PI / 6, 0.21, 0.039, 0x1a1717, 0.075);
        hand(33 * PI / 30, 0.31, 0.022, 0x9c1f13, 0.09);
        hand(0, 0.32, 0.009, 0x322426, 0.105);
        for (let i = 0; i < 7; i++)
          box(4.8 + random(), 0.73 + 0.006 * i, z + 1.7 + random() * 0.61, 0.28, 0.006, 0.36, "plain", 0xeee4bf, i * 0.4);
      }
      if (number === CONTROL_ROOM) {
        // Preserve the existing procedural sequence for the rest of the map.
        for (let k = 0; k < 12; k++) random();
        // Blackout shutter behind the CCTV rack instead of bedroom curtains:
        // security staff need a dark display wall without window glare.
        box(side * 6.96, 1.96, z, 0.08, 2.02, 2.92, "plain", 0x182628);
        box(side * 6.87, 1.96, z, 0.11, 2.08, 3.02, "plain", 0x3e4b49);
        for (let k = 0; k < 16; k++)
          box(side * 6.80, 1.0+k*0.125, z, 0.035, 0.10, 2.84, "plain", k%2 ? 0x263431 : 0x2e3f3b);
        for (const e of sides)
          box(side * 6.78, 1.96, z+e*1.48, 0.075, 2.12, 0.09, "plain", 0x52625d);
      } else if (exteriorFacing(wing,side)) {
        box(side * 6.96, 1.96, z, .06, 1.92, 2.9, "plain", 0x172024);
        part(new T.PlaneGeometry(2.90,1.92),side*6.922,1.96,z,"window",0xffffff,-side*PI/2);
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
      } else {
        // Interior rooms end at the shared concrete wall. No fake glass,
        // curtain or frame, and no opening in the map. Keep the procedural
        // random stream identical for the remaining furniture/architecture.
        for (let k = 0; k < 12; k++) random();
      }
      const lockerX = side * 3.4;
      box(lockerX, 1.03, z - 3.32, 1.65, 2.06, 0.08, "wood", 0x5f5142);
      for (const edge of sides) box(lockerX + edge * 0.79, 1.03, z - 3.1, 0.08, 2.06, 0.58, "wood");
      for (const y of [0.08, 2.05]) box(lockerX, y, z - 3.1, 1.65, 0.12, 0.64, "wood");
      if (!hideable(number)) {
        for (const y of [0.51, 1.01, 1.74]) box(lockerX, y, z - 3.1, 1.55, 0.055, 0.51, "wood");
        for (const dx of [-0.45, 0.06, 0.48])
          box(lockerX + dx, 0.71, z - 3.1, 0.38, 0.34, 0.3, "plain", 0x9d755b);
      }
    }
  }
  const notice = sign(lower ? (wing ? "ห้องแฟ้ม" : "พยาบาล") : wing ? "ปีก B" : "ปีก A", "#34372d", "#ffe9bc");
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
  finish();
}

// The north and south service passages form a loop around the rooms.
export function buildCrossings(scene, { part, box, wire }, glow, sign, floor, build, rig) {
  const lower = floor === 2;
  function plate(label, x, y, z, facing, bg, width = 1.6) {
    const ry = facing > 0 ? 0 : PI;
    box(x, y, z, width + 0.07, 0.54, 0.07, "plain", 0x2f2c26);
    part(new T.PlaneGeometry(width, 0.48), x, y, z + facing * 0.04, sign(label, bg, "#e9dfc6"), 0xffffff, ry);
  }
  for (const z of [north, south]) {
    const dir = -Math.sign(z);
    const wall = z - dir * 1.74;
    for (const [i,x] of [0, 3.55, 7.1, 10.65, 14.2].entries()) {
      box(x, 3.19, z, 0.25, 0.3, 3.6, "wall");
      box(x, 2.98, z, 1.64, 0.12, 0.25, "plain", 0x272824);
      box(x,2.92,z,1.53,.04,.13,"plain",0x737b72);
      const lamp = new T.Group(); scene.add(lamp);
      const b=build(lamp); b.box(x,2.91,z,1.53,.04,.13,"neon",0xc9ffe5); b.finish();
      const halo=glow(lamp,x,2.88,z,2.5,1.36,0xa9ffde,.43);
      rig.lamps.push({lamp,circuit:circuit(i,floor,0),halo,x,z,floor,opacity:.43});
    }
    for (const side of sides) {
      box(7.1, 2.93, z + 1.45 * side, 17.8, 0.1, 0.1, "plain", 0x603426);
      box(7.1, 0.007, z + 1.27 * side, 17.8, 0.01, 0.075, "plain", 0xd4a358);
      for (let i = 0; i < 29; i++) {
        box(-1.32 + i * 0.6, 0.012, z + 1.27 * side, 0.18, 0.008, 0.077, "plain", 0x292a27);
      }
      const x = 7.1 + 3.56 * side;
      // Cork notice boards with curled, overlapping missing-person flyers.
      box(x, 1.63, wall, 2.32, 1.39, 0.09, "wood", 0x876f56);
      for (let i = 0; i < 19; i++) {
        const px = x + random() * 1.93 - 1, py = 1.23 + 0.77 * random();
        const pz = wall + dir * (0.06 + 0.008 * i);
        box(px, py, pz, 0.28, 0.42, 0.008, "plain", i % 4 ? 0xc5b999 : 0xb56446, 0, random() * 0.28 - 0.14);
        box(px, py + 0.12, pz + dir * 0.005, 0.17, 0.026, 0.003, "plain", 0x36271b);
        box(px, py, pz + dir * 0.005, 0.09, 0.11, 0.003, "plain", 0x735848);
      }
    }
    for (const x of wings) {
      plate(lower ? (x ? "B   207–212" : "A   201–206") : x ? "B   307–312" : "A   301–306", x, 2.72, z + dir * 1.83, -dir, x ? "#61453a" : "#3c4c47", 1.92);
    }
  }
  plate(lower ? "ปั๊มน้ำ  →" : "ตู้ไฟ  →", 0, 1.8, north - 1.74, 1, "#854819");
  if (!lower) plate("← เสียงตามสาย", 14.2, 1.8, south + 1.74, -1, "#284a50", 2.22);
  if (lower) {
    const at = exit.z - 0.06;
    plate("★ ทางหนีไฟ", exit.x, 2.73, at, -1, "#27533b", 2.2);
    for (const side of sides) {
      const leaf = new T.Group();
      leaf.position.set(exit.x + side * 1.15, 0, at);
      scene.add(leaf);
      rig.doors.push({ leaf, side });
      const b = build(leaf);
      b.box(-side * 0.57, 1.24, 0, 1.138, 2.48, 0.1, "plain", 0x30544c);
      b.box(-side * 0.62, 1.85, -0.064, 0.42, 0.55, 0.064, "plain", 0x101914);
      b.box(-side * 0.61, 1.01, -0.11, 0.84, 0.068, 0.13, "plain", 0xa09780);
      if (side === 1) {
        const star = new T.Shape();
        for (let i = 0; i < 10; i++) {
          const a = i * PI / 5, r = i % 2 ? 0.085 : 0.22;
          if (!i) star.moveTo(0,r);
          else star.lineTo(Math.sin(a)*r, Math.cos(a)*r);
        }
        b.part(new T.ShapeGeometry(star),-1.15,1.69,-0.13,"plain",0xdfd1aa,PI);
      }
      b.finish();
    }
    glow(scene, exit.x, 2.65, at - 0.21, 2.15, 1.6, 0x37ff91, 0.42);
  }

  // Breaker cabinet and tape deck, each with a physical footprint in floor.js.
  const { x, z } = panel;
  plate(lower ? "ปั๊มดับเพลิง" : "ตู้ไฟ", x, 2.53, z - 0.34, 1, "#854819");
  box(x, 1.03, z, 1.78, 2.06, 0.87, "plain", 0x596964);
  box(x, 1.36, z + 0.441, 1.59, 1.16, 0.02, "plain", 0x182528);
  for (const dx of lower ? [-.47,0,.47] : [-.32,.32]) {
    box(x + dx, 1.38, z + 0.47, 0.27, 0.63, 0.05, "plain", 0x53524c);
    for (const y of [1.14, 1.62]) box(x + dx, y, z + 0.51, 0.22, 0.09, 0.08, "plain", 0xbf9764);
    wire([[x + dx, 2, z], [x + dx, 2.36, z], [x + dx * 2.3, 2.85, z - 0.15], [x + dx * 4, 2.94, z - 0.05]], 0.035, 0x191415);
  }
  plate(lower ? "ส่งแฟกซ์" : "เสียงตามสาย", x, 2.48, radio.z + 0.35, -1, "#284a50", 2);
  box(x, 0.52, radio.z, 1.8, 1.04, 0.9, "wood");
  box(x, 1.41, radio.z, 1.72, 0.69, 0.59, "plain", 0xb5a282);
  if (lower) {
    box(x, 1.83, radio.z, 0.8, 0.12, 0.54, "plain", 0x2a2d2d);
    rig.paper = new T.Group();
    scene.add(rig.paper);
    rig.paper.position.set(x, 2, radio.z);
    const paper = build(rig.paper);
    paper.box(0, 0, 0, 0.6, 0.4, 0.018, "plain", 0xe7ebd8, 0, 0, 0.48);
    paper.finish();
    for (const s of sides) {
      box(x + s * 1.06, 1.47, z + 0.34, 0.18, 2.94, 0.22, "plain", 0xa53325);
      part(new T.CylinderGeometry(0.16,0.16,0.1,16), x + s * 0.43, 1.46, z + 0.54, "plain", 0xe5dbc1, 0, 0, PI/2);
      box(x + s * 0.43, 1.46, z + 0.61, 0.022, 0.21, 0.02, "plain", 0xbf1a12, 0, s * 0.68);
    }
    return;
  }
  const face = radio.z - 0.31;
  for (const side of sides) {
    for (let i = 0; i < 9; i++) box(x + side * 0.6, 1.18 + i * 0.056, face, 0.36, 0.027, 0.033, "plain", 0x130e0d);
    part(new T.CylinderGeometry(0.059, 0.059, 0.04, 12), x + side * 0.28, 1.18, face, "plain", 0x222323, 0, 0, PI / 2);
  }
  box(x, 1.48, face, 0.64, 0.3, 0.04, "plain", 0x202423);
  box(x, 1.48, face - 0.025, 0.46, 0.055, 0.014, "plain", 0x8c8058);
  wire([[x + 0.62, 1.72, radio.z], [x + 0.62, 2.03, radio.z], [x + 0.49, 2.12, face]], 0.022, 0x272829);
  box(x + 0.49, 2.12, face, 0.12, 0.13, 0.19, "plain", 0x262327);
}
