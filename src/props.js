import { archiveRequired } from "./archive.js";
import { pendingClue } from "./investigation.js";
import { FUSE_TOTAL, cctvDoor, cctvUnlocked } from "./power.js";
import * as T from "three";
import { CONTROL_ROOM } from "./cameras.js";
import { drawSignText } from "./sign-text.js";
import { paintItem } from "./loot.js";
import { containerAt, fileDrawers, hideable, locker, occupied, opened, storageFor } from "./storage.js";
import { bells, desk, panel, radio, roomsOn, rows } from "./floor.js";
import { actionAt, lowerStory, noteDesk, records, valves } from "./story.js";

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
  const itemModel = (type) => prop((b, obj) => paintItem(type, b, obj, glow, sign));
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
    const drawers = ["drawers", "lowerDrawers"].map((type, low) => {
      const obj = prop((b) => {
        const steel = floor === 2;
        const mat = steel ? "plain" : "wood";
        b.box(0, 0, 0, 1.335, 0.35, 0.07, mat, steel ? 0x87a59e : 0xc8ae91);
        b.box(0, -0.15, -0.34, 1.3, 0.03, 0.66, mat);
        for (const dx of [-0.63, 0.63]) b.box(dx, 0, -0.34, 0.045, 0.29, 0.63, mat);
        b.box(0, 0, 0.058, steel ? 0.49 : 0.32, 0.047, 0.07, "plain", steel ? 0xa0aaa7 : 0xb59b6b);
        if (steel) b.box(-0.47, 0.047, 0.039, 0.21, 0.089, 0.016, "plain", 0xe4d6b6);
      });
      place(obj, room, low ? 0.255 : 0.69);
      return { obj, type, slide: 0, travel: low ? 0.61 : 0.43 };
    });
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
    return { room, doors, drawers, swing: 0 };
  });
  function reveal(obj, game, room, float) {
    const type = storageFor(room.number);
    obj.visible = opened(game, type, room.number);
    if (!obj.visible) return;
    if (type !== "cupboards") {
      const low = type === "lowerDrawers";
      place(obj, room, (low ? 0.52 : 0.97) + float);
      obj.position.x -= room.side * (low ? 1.04 : 0.79);
      obj.scale.setScalar(low ? 0.59 : 0.68);
    } else {
      const at = locker(room.number);
      obj.position.set(at.x, 1.37 + float, at.z + 0.14);
      obj.rotation.y = 0;
      obj.scale.setScalar(0.92);
    }
  }
  const questItems = [itemModel("key"), itemModel("ward"), itemModel("log"), itemModel("film")];
  const fieldNote=prop(b=>{
    b.box(0,0,0,.27,.34,.013,"plain",0xd3bb91,0,0,-.18);
    for(const y of [.09,.045,0,-.045])b.box(0,y,.008,.19,.009,.005,"plain",0x3d352a);
    b.box(.06,-.115,.009,.08,.035,.004,"plain",0x892d25);
  });
  const looseFuses = Array.from({length:FUSE_TOTAL}, () => itemModel("fuse"));
  const sockets = floor === 3 ? Array.from({length:FUSE_TOTAL}, () => itemModel("fuse")) : [];
  const gate = floor === 2 ? prop(b => {
    b.box(0,1.25,0,.17,2.5,1.60,"plain",0x374440);
    for (let i=0;i<7;i++) b.box(-.105,.19+i*.34,0,.045,.075,1.50,"plain",0x59645c);
    b.box(-.13,1.42,.48,.07,.26,.18,"neon",0xd65b35);
    b.part(new T.PlaneGeometry(1.03,.28),-.14,1.78,0,sign("CCTV · ล็อก", "#302c25","#ffe0a6",true),0xffffff,-Math.PI/2);
  }) : null;
  if (gate) gate.position.set(cctvDoor.x,0,cctvDoor.z);
  const outlineMaterial=new T.LineBasicMaterial({color:0xffd99c,transparent:true,opacity:.8,depthTest:true,depthWrite:false});
  const outline=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1,1,1)),outlineMaterial);
  outline.visible=false;group.add(outline);
  let selected=null;
  let lastTime = 0, gateOpen = 0;
  const updateItems = floor === 2 ? lowerItems() : upperItems();
  return function update(game, t, hunting, shot, viewer) {
    outline.visible=false;
    selected=viewer?.job&&!viewer.hidden&&viewer.camera==null&&!viewer.eliminated&&!hunting&&!shot&&viewer.floor===floor&&game
      ? containerAt(game,viewer):null;
    const action=selected&&actionAt(game,viewer);
    if(!action||!["toggle","clue","note","fuse","ward","collect","key","hide"].includes(action.kind))selected=null;
    group.visible = !!game;
    const k = !game || !lastTime ? 1 : 1 - Math.exp(-13 * Math.max(0, t - lastTime));
    lastTime = game ? t : 0;
    if (!game) {gateOpen=0;return;}
    for (const c of containers) {
      const { room, drawers, doors } = c;
      const n = room.number;
      // A ghost looking down the corridor sees identical wardrobe doors.
      const swing = hideable(n) ? (game.wardrobeOpened?.number===n?1.30:!hunting && occupied(game, n) ? 0 : 0.18) : opened(game, "cupboards", n) ? 1.48 : 0;
      c.swing += (swing - c.swing) * k;
      doors[0].rotation.y = -c.swing;
      doors[1].rotation.y = c.swing;
      if(selected?.number===n&&(selected.type==="cupboards"||selected.kind==="hide")){
        const at=locker(n);outline.position.set(at.x,1.06,at.z+.36);outline.rotation.set(0,0,0);
        outline.scale.set(1.55,1.86,.1);outline.visible=true;
      }
      for (const tray of drawers) {
        tray.slide += (Number(opened(game, tray.type, n)) - tray.slide) * k;
        tray.obj.position.x = room.x - room.side * (0.52 + tray.travel * tray.slide);
        if(selected?.number===n&&selected.type===tray.type){
          outline.position.copy(tray.obj.position);outline.rotation.copy(tray.obj.rotation);
          outline.scale.set(1.36,.38,.1);outline.visible=true;
        }
      }
    }
    if (gate) {
      gateOpen += (Number(cctvUnlocked(game))-gateOpen)*k;
      gate.scale.y = Math.max(.001,1-gateOpen);
      gate.position.y = 2.5*gateOpen;
      gate.visible = gateOpen < .995;
    }
    const bob = .046*Math.sin(t*3);
    looseFuses.forEach((obj,i) => {
      const f = game.fuses[i];
      obj.visible = false;
      if (f && !f.taken && Math.floor(f.room/100) === floor) {
        reveal(obj,game,desk(f.room),bob);
        obj.rotation.y = t*1.8;
      }
    });
    const clue=pendingClue(game);
    fieldNote.visible=false;
    if(!hunting&&clue&&Math.floor(clue.room/100)===floor){
      reveal(fieldNote,game,desk(clue.room),bob);
      if(fieldNote.visible)fieldNote.rotation.z=.10;
    }
    const quests = [
      [game.keyRoom,game.stage==="key"&&!pendingClue(game)],
      [game.wardRoom,!game.wardTaken],
      [game.evidenceRooms[0],game.stage==="evidence"&&!pendingClue(game)&&!game.found[0]],
      [game.evidenceRooms[1],game.stage==="evidence"&&!pendingClue(game)&&!game.found[1]],
    ];
    questItems.forEach((obj,i)=>{
      const [number,ready]=quests[i];
      obj.visible=false;
      if(ready&&Math.floor(number/100)===floor) reveal(obj,game,desk(number),bob);
    });
    sockets.forEach((obj,i) => {
      obj.visible = i < game.installed;
      obj.position.set(panel.x+(i-.5)*.64,1.38,panel.z+.54);
    });
    updateItems(game, t, k, shot);
  }
  function lowerItems() {
    // The 72 filing drawers share one geometry and one material.
    const template = prop((b) => {
      b.box(0, 0, 0, 0.755, 0.409, 0.08, "plain", 0x97a398);
      b.box(0, 0.06, -0.05, 0.28, 0.09, 0.03, "plain", 0xe9dabb);
      b.box(0, -0.04, -0.07, 0.22, 0.04, 0.08, "plain", 0x1a1d1b);
      b.box(0, -0.18, 0.32, 0.73, 0.042, 0.62, "plain", 0x3e5352);
      for (const side of [-1, 1]) b.box(side * 0.35, -0.01, 0.32, 0.028, 0.35, 0.62, "plain", 0x657571);
    });
    group.remove(template);
    const files = fileDrawers.map((file) => {
      const obj = template.clone();
      group.add(obj);
      obj.position.set(file.x, file.y, file.z);
      return { file, obj, slide: 0 };
    });
    const tabs = Array.from({ length: files.length / 12 }, () => prop((b) =>
      b.box(0, 0, 0, 0.20, 0.079, 0.009, "plain", 0xc7a05d)));
    const ward = itemModel("ward");
    ward.rotation.y = Math.PI;
    ward.scale.setScalar(0.62);
    const paper = (color, label) => prop((b, obj) => {
      b.box(0, 0, 0, 0.4, 0.46, 0.07, "plain", color);
      b.part(new T.PlaneGeometry(0.36, 0.14), 0, 0.05, 0.041, sign(label, "#313b39", "#f2ebd7", true));
      glow(obj, 0, 0, 0.05, 1, 1, 0x80ffd0, 0.48);
    });
    const pages = records.map(() => paper(0xdacaaa, "เมย์"));
    const wheels = valves.map((n) => {
      const wheel = prop((b) => {
        b.part(new T.TorusGeometry(0.28,0.047,8,22),0,0,0,"plain",0xe6391a);
        for (let i = 0; i < 3; i++) b.box(0,0,0,0.055,0.54,0.04,"plain",0xca241a,0,i*Math.PI/3);
        b.box(0,0,-0.08,0.12,0.12,0.23,"plain",0x76736d);
        b.box(0,0.23,0.04,0.04,0.098,0.03,"plain",0xc2b68b);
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
    return (game, t, k) => {
      const bob = 0.036 * Math.sin(t*3);
      for (const tray of files) {
        const { file, obj } = tray;
        const open = opened(game, "files", file.number, file.index);
        tray.slide += (Number(open) - tray.slide) * k;
        obj.position.z = file.z - 0.51 * tray.slide;
        if(selected?.type==="files"&&selected.number===file.number&&selected.index===file.index){
          outline.position.copy(obj.position);outline.rotation.set(0,0,0);
          outline.scale.set(.78,.43,.11);outline.visible=true;
        }
        const room = file.number - 207;
        if (game.markedFiles[room] !== file.index) continue;
        tabs[room].position.set(file.x, file.y + 0.06, obj.position.z - 0.07);
        if (file.number === CONTROL_ROOM) {
          ward.visible = open && !game.fileWardTaken;
          ward.position.set(file.x, file.y + 0.24 + bob, obj.position.z + 0.12);
        }
      }
      pages.forEach((item,i) => {
        reveal(item,game,desk(records[i]),bob);
        if (game.notes[i+3]) item.visible = false;
      });
      wheels.forEach(({wheel, light}, i) => {
        light.visible = game.stage === "water" || game.water[i];
        light.material.color.setHex(game.water[i] ? 0x66ffaa : 0xff5428);
        const spin = game.water[i] ? 4.2 : 0;
        wheel.rotation.z += (spin - wheel.rotation.z) * 0.16;
      });
      display.visible = game.stage === "pump";
      fax.visible = game.stage === "fax" || (game.stage === "evidence" && game.found.some(Boolean));
    };
  }
  function upperItems() {
    const notes = rows.map(() => prop((b, obj) => {
      b.box(0, 0, 0, 0.32, 0.43, 0.013, "neon", 0xd9ede1);
      b.box(-0.09, 0.14, 0.008, 0.085, 0.09, 0.005, "plain", 0xa35444);
      for (let i = 0; i < 6; i++)
        b.box(-0.02, 0.05 - 0.037 * i, 0.01, i % 2 ? 0.17 : 0.23, 0.01, 0.005, "plain", 0x262822);
      glow(obj, 0, 0, 0, 1.1, 1.1, 0x67dfde, 0.48);
    }));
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
    const tape = itemModel("tape");
    const spools = [-1, 1].map(side => {
      const reel = prop(b => {
        for (let i = 0; i < 3; i++)
          b.box(0,0,0,.006,.061,.003,"plain",0xb5a389,0,i*Math.PI/3);
      });
      reel.position.set(side*.127,.025,.038);
      tape.add(reel);
      return reel;
    });
    // Repaint one label on the breaker when a new combination is revealed.
    // The order is the host's, including on guests and rematches.
    const label = sign("", "#262820", "#f7de9b", true);
    const orderCard = prop(b => b.part(new T.PlaneGeometry(1.39,.31),
      panel.x,.54,panel.z+.45,label));
    let combination;
    const power = glow(group, panel.x, 1.43, panel.z + 0.56, 2.83, 2.1, 0xffae2a, 0.6);
    const playerLight = glow(group, radio.x, 1.44, radio.z - 0.51, 1.64, 1.64, 0xffae2a, 0.65);

    return (game, t, k, shot) => {
      const { stage } = game;
      const rattle = shot?.action === "chest" ? Math.max(0, 1-Math.abs(shot.elapsed-3.5)*4) : 0;
      tapeBox.position.z = desk(312).z + .016 * rattle * Math.sin(t*59);
      const rolling = shot?.action === "rewind" ? Math.max(0, shot.elapsed-5.4) : lowerStory(game) ? t : 0;
      for (const reel of spools) reel.rotation.z = rolling*3.2;
      orderCard.visible = stage !== "search" && !(stage==="bells"&&(pendingClue(game)||archiveRequired(game)));
      if (orderCard.visible && !combination?.every((n,i) => game.order[i] === n)) {
        combination = [...game.order];
        const map = label.uniforms.image.value;
        const ctx = map.image.getContext("2d");
        ctx.fillStyle = "#262820";
        ctx.fillRect(8,8,240,80);
        ctx.fillStyle = "#f7de9b";
        drawSignText(ctx,game.order.join(" › "),256,96);
        map.needsUpdate = true;
      }
      const float = 0.046 * Math.sin(3 * t);
      for (const i of notes.keys()) {
        reveal(notes[i], game, noteDesk(game, i), float);
        if (game.notes[i]) notes[i].visible = false;
        notes[i].rotation.z = 0.12;
        const ringing = game.order.indexOf(bells[i]) < game.rung;
        switches[i].visible = stage !== "search";
        switches[i].material.color.setHex(ringing ? 0x49ff9e : 0xff4020);
      }
      tapeLight.visible = stage === "case";
      tape.visible = stage === "case" || lowerStory(game);
      if (stage === "case") place(tape, desk(312), 1.58 + float);
      else if (lowerStory(game)) {
        tape.position.set(radio.x, 1.48, radio.z - 0.36);
        tape.rotation.y = Math.PI;
      }
      power.visible = stage === "search" && game.fuses.some((f) => f.taken);
      playerLight.visible = stage === "radio" || lowerStory(game);
      playerLight.material.opacity = lowerStory(game) ? .19 + .07*Math.sin(t*4.2) : .65;
      playerLight.material.color.setHex(lowerStory(game) ? 0x52ffbf : 0xffae2a);
    };
  }
}
