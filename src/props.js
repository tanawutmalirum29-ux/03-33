import * as T from "three";
import { hideable, locker, occupied, opened, storageFor } from "./storage.js";
import { bells, desk, panel, radio, roomsOn, rows } from "./floor.js";
import { fuseCount, lowerStory, noteDesk, records, valves, wardDesk } from "./story.js";

// Movable props have local coordinates, with the front facing +Z.
export function buildProps(scene, build, glow, sign, floor) {
  const rooms = roomsOn(floor);
  const group = new T.Group();
  scene.add(group);
  function prop(paint) {
    const obj = new T.Group();
    const b = build(obj);
    paint(b, obj);
    b.finish();
    group.add(obj);
    return obj;
  }
  function place(obj, room, y = 0.97) {
    obj.position.set(room.x, y, room.z);
    obj.rotation.y = -room.side * Math.PI / 2;
  }
  // A drawer slides towards the aisle. Only storage cabinets have swinging
  // doors. A vented wardrobe closes around its single occupant.
  const hideLabel = sign("หลบ", "#145941", "#b1ffdc", true);
  const searchLabel = sign("ค้น", "#83431c", "#ffda92", true);
  const containers = rooms.map((room) => {
    const { number } = room, at = locker(number);
    const drawer = prop((b) => {
      b.box(0, 0, 0, 1.34, 0.34, 0.07, "wood", 0xc8ae91);
      b.box(0, -0.15, -0.34, 1.3, 0.03, 0.66, "wood");
      for (const dx of [-0.63, 0.63]) b.box(dx, 0, -0.34, 0.045, 0.29, 0.63, "wood");
      b.box(0, 0, 0.058, 0.32, 0.047, 0.07, "neon", 0xd6a968);
    });
    place(drawer, room, 0.71);
    const doors = [-1, 1].map((side) => {
      const door = prop((b) => {
        const x = -side * 0.37;
        b.box(x, 1.06, 0, 0.733, 1.84, 0.05, "wood", 0xcdb9a0);
        b.box(x * 1.68, 1.02, 0.052, 0.052, 0.25, 0.06, "plain", 0xa78353);
        if (hideable(number)) {
          for (let i = 0; i < 5; i++) b.box(x, 1.36 + i * 0.06, 0.03, 0.43, 0.033, 0.015, "plain", 0x191914);
        }
      });
      door.position.set(at.x + side * 0.75, 0, at.z + 0.32);
      return door;
    });
    const tag = prop((b) => {
      b.part(new T.PlaneGeometry(0.65, 0.23), 0, 0, 0, hideable(number) ? hideLabel : searchLabel);
    });
    tag.position.set(at.x, 2.08, at.z + 0.34);
    return { room, doors, drawer, slide: 0, swing: 0 };
  });
  function reveal(obj, game, room, float) {
    const type = storageFor(room.number);
    obj.visible = opened(game, type, room.number);
    if (!obj.visible) return;
    if (type === "drawers") {
      place(obj, room, 0.98 + float);
      obj.position.x -= room.side * 0.79;
      obj.scale.setScalar(0.68);
    } else {
      const at = locker(room.number);
      obj.position.set(at.x, 1.37 + float, at.z + 0.14);
      obj.rotation.y = 0;
      obj.scale.setScalar(0.92);
    }
  }
  let lastTime = 0;
  const updateItems = floor === 2 ? lowerItems() : upperItems();
  return function update(game, t, hunting) {
    group.visible = !!game;
    const k = !game || !lastTime ? 1 : 1 - Math.exp(-13 * Math.max(0, t - lastTime));
    lastTime = game ? t : 0;
    if (!game) return;
    for (const c of containers) {
      const { room, drawer, doors } = c;
      const n = room.number;
      // A ghost looking down the corridor sees identical wardrobe doors.
      const swing = hideable(n) ? (!hunting && occupied(game, n) ? 0 : 0.18) : opened(game, "cupboards", n) ? 1.48 : 0;
      c.swing += (swing - c.swing) * k;
      doors[0].rotation.y = -c.swing;
      doors[1].rotation.y = c.swing;
      c.slide += (Number(opened(game, "drawers", n)) - c.slide) * k;
      drawer.position.x = room.x - room.side * (0.52 + 0.44 * c.slide);
    }
    updateItems(game, t);
  }
  function lowerItems() {
    const paper = (color, label) => prop((b, obj) => {
      b.box(0, 0, 0, 0.4, 0.46, 0.07, "plain", color);
      b.part(new T.PlaneGeometry(0.36, 0.14), 0, 0.05, 0.041, sign(label, "#313b39", "#f2ebd7", true));
      glow(obj, 0, 0, 0.05, 1, 1, 0x80ffd0, 0.48);
    });
    const proofs = [paper(0x3e836c, "เวรดึก"), prop((b, obj) => {
      b.part(new T.CylinderGeometry(0.128, 0.128, 0.33, 18), 0, 0, 0, "neon", 0xffbc47);
      for (const y of [-0.18, 0.18]) b.part(new T.CylinderGeometry(0.15,0.15,0.04,18), 0,y,0,"plain",0x171519);
      b.box(0.17, 0, 0, 0.21, 0.25, 0.02, "plain", 0x482217);
      glow(obj, 0, 0, 0, 1, 1, 0xffcf6e, 0.58);
    })];
    const pages = records.map(() => paper(0xdacaaa, "เมย์"));
    const wheels = valves.map((n) => {
      const wheel = prop((b) => {
        b.part(new T.TorusGeometry(0.28,0.047,8,22),0,0,0,"plain",0xe6391a);
        for (let i = 0; i < 3; i++) b.box(0,0,0,0.055,0.54,0.04,"plain",0xca241a,0,i*Math.PI/3);
        b.box(0,0,-0.08,0.12,0.12,0.23,"plain",0x76736d);
        b.box(0,0.23,0.04,0.04,0.098,0.03,"neon",0xffecb1);
      });
      const pipe = prop((b) => {
        b.part(new T.CylinderGeometry(0.103,0.103,1.85,16),0,0.89,0,"plain",0x973727);
        b.part(new T.PlaneGeometry(0.77,0.27),0,0.97,0.13,sign("วาล์วน้ำ", "#6a1a11","#f8e8cb",true));
      });
      place(pipe, desk(n));
      place(wheel, desk(n), 1.4);
      wheel.position.x -= desk(n).side * 0.24;
      return { wheel, light: glow(pipe,0,0.48,0.28,1.42,1.42,0xff3921,0.65) };
    });
    const display = glow(group,panel.x,1.5,panel.z+0.63,2,1.5,0xffd388,0.55);
    const fax = glow(group,radio.x,1.67,radio.z-0.42,2,1.6,0xffc955,0.65);
    return (game,t) => {
      const bob = 0.036 * Math.sin(t*3);
      pages.forEach((item,i) => {
        reveal(item,game,desk(records[i]),bob);
        if (game.notes[i+3]) item.visible = false;
      });
      proofs.forEach((item,i) => {
        reveal(item,game,desk(game.evidenceRooms[i]),bob);
        if (game.stage !== "evidence" || game.found[i]) item.visible = false;
      });
      wheels.forEach(({wheel, light}, i) => {
        light.visible = game.stage === "water" || game.water[i];
        light.material.color.setHex(game.water[i] ? 0x66ffaa : 0xff5428);
        const spin = game.water[i] ? 4.2 : 0;
        wheel.rotation.z += (spin - wheel.rotation.z) * 0.16;
      });
      display.visible = game.stage === "pump";
      fax.visible = game.stage === "fax";
    };
  }
  function upperItems() {
    function fuse(b) {
      b.box(0, 0, 0, 0.14, 0.39, 0.14, "neon", 0xffc044);
      for (const y of [-0.19, 0.19]) b.box(0, y, 0, 0.18, 0.09, 0.18, "plain", 0xe2ae45);
      b.box(0, 0, 0, 0.152, 0.23, 0.152, "neon", 0xffef9a);
    }
    const fuses = rows.map(() => prop((b, obj) => {
      fuse(b);
      glow(obj, 0, 0, 0, 1.28, 1.28, 0xffae2a, 0.7);
    }));
    const notes = rows.map(() => prop((b, obj) => {
      b.box(0, 0, 0, 0.32, 0.43, 0.013, "neon", 0xd9ede1);
      b.box(-0.09, 0.14, 0.008, 0.085, 0.09, 0.005, "plain", 0xa35444);
      for (let i = 0; i < 6; i++)
        b.box(-0.02, 0.05 - 0.037 * i, 0.01, i % 2 ? 0.17 : 0.23, 0.01, 0.005, "plain", 0x262822);
      glow(obj, 0, 0, 0, 1.1, 1.1, 0x67dfde, 0.48);
    }));
    const ward = prop((b, obj) => {
      b.box(0, 0, 0, 0.22, 0.45, 0.018, "neon", 0xff8051);
      b.box(0, 0, 0.012, 0.16, 0.38, 0.004, "plain", 0xa71a12);
      for (const y of [-0.087, 0, 0.087])
        b.box(0, y, 0.019, 0.068, 0.068, 0.004, "neon", 0xffd683, 0, Math.PI / 4);
      glow(obj, 0, 0, 0, 1.22, 1.22, 0xff6024, 0.54);
    });
    const key = prop((b, obj) => {
      b.part(new T.TorusGeometry(0.09, 0.024, 6, 18), 0, 0.11, 0, "neon", 0xffdc6c);
      b.box(0, -0.09, 0, 0.04, 0.25, 0.04, "neon", 0xffdc6c);
      for (const y of [-0.1, -0.18]) b.box(0.05, y, 0, 0.11, 0.035, 0.04, "neon", 0xffdc6c);
      glow(obj, 0, 0, 0, 1.32, 1.32, 0xffc254, 0.65);
    });
    const chest = (label) => prop((b) => {
      b.box(0, 0.16, 0, 0.78, 0.31, 0.58, "wood");
      b.box(0, 0.34, 0, 0.81, 0.06, 0.6, "plain", 0x614932);
      for (const dx of [-0.3, 0.3]) b.box(dx, 0.18, 0, 0.075, 0.38, 0.61, "plain", 0xb98a42);
      b.part(new T.PlaneGeometry(0.42, 0.16), 0, 0.17, 0.297, sign(label, "#38231a", "#ffd486", true));
    });
    const tapeBox = chest("312");
    place(tapeBox, desk(312));
    const tapeLight = glow(group, desk(312).x, 1.38, desk(312).z, 1.4, 1.4, 0xffc536, 0.76);
    const switches = bells.map((n) => {
      const box = prop((b) => {
        b.box(0, 0.36, 0, 0.65, 0.72, 0.34, "plain", 0xa99a7e);
        b.part(new T.PlaneGeometry(0.46, 0.17), 0, 0.56, 0.175, sign("กริ่ง " + n, "#39211e", "#f7e7ce", true));
        b.part(new T.CylinderGeometry(0.16, 0.16, 0.07, 14), 0, 0.25, 0.2, "plain", 0x271d19, 0, 0, Math.PI / 2);
        b.part(new T.CylinderGeometry(0.12, 0.12, 0.08, 14), 0, 0.25, 0.25, "neon", 0xe2462f, 0, 0, Math.PI / 2);
      });
      place(box, desk(n));
      return glow(box, 0, 0.25, 0.31, 1.05, 1.05, 0xff4321, 0.63);
    });
    const tape = prop((b) => {
      b.box(0, 0, 0, 0.52, 0.25, 0.045, "plain", 0x171b1b);
      b.box(0, 0.024, 0.026, 0.45, 0.13, 0.012, "neon", 0xe2c090);
      for (const x of [-0.127, 0.127]) {
        b.part(new T.CircleGeometry(0.047, 16), x, 0.025, 0.034, "plain", 0x111212);
        b.part(new T.CircleGeometry(0.019, 12), x, 0.025, 0.036, "plain", 0xefe2b2);
      }
      b.box(0, -0.067, 0.023, 0.33, 0.04, 0.012, "plain", 0x9d2211);
    });
    const power = glow(group, panel.x, 1.43, panel.z + 0.56, 2.83, 2.1, 0xffae2a, 0.6);
    const playerLight = glow(group, radio.x, 1.44, radio.z - 0.38, 1.64, 1.64, 0xffae2a, 0.65);

    return (game, t) => {
      const { stage } = game;
      const float = 0.046 * Math.sin(3 * t);
      for (const [i, obj] of fuses.entries()) {
        const f = game.fuses[i];
        obj.visible = !f.taken || stage !== "search";
        if (f.taken) {
          obj.scale.setScalar(1);
          obj.position.set(panel.x + (i - 1) * 0.47, 1.38, panel.z + 0.54);
          obj.rotation.y = 0;
        } else {
          reveal(obj, game, desk(301 + i * 2 + Number(f.x > 0)), float);
          obj.rotation.y = t * 1.8;
        }
        reveal(notes[i], game, noteDesk(game, i), float);
        if (game.notes[i]) notes[i].visible = false;
        notes[i].rotation.z = 0.12;
        const ringing = game.order.indexOf(bells[i]) < game.rung;
        switches[i].visible = stage !== "search";
        switches[i].material.color.setHex(ringing ? 0x49ff9e : 0xff4020);
      }
      reveal(ward, game, wardDesk(game), float);
      if (game.wardTaken) ward.visible = false;
      reveal(key, game, desk(game.keyRoom), float);
      if (stage !== "key") key.visible = false;
      key.rotation.y += Math.sin(t * 2) * 0.7;
      tapeLight.visible = stage === "case";
      tape.visible = stage === "case" || lowerStory(game);
      if (stage === "case") place(tape, desk(312), 1.58 + float);
      else if (lowerStory(game)) {
        tape.position.set(radio.x, 1.48, radio.z - 0.36);
        tape.rotation.y = Math.PI;
      }
      power.visible = stage === "search" && fuseCount(game) === 3;
      playerLight.visible = stage === "radio" || lowerStory(game);
      playerLight.material.color.setHex(lowerStory(game) ? 0x52ffbf : 0xffae2a);
    };
  }
}
