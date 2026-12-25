import { CONTROL_ROOM, atTerminal, watching } from "./cameras.js";
import { addItem, carrying, full, itemTypes, nearbyDrop, pickUpDrop } from "./inventory.js";
import { containerAt, opened, storageFor, useStorage } from "./storage.js";
import { bells, desk, distance, exit, panel, radio, rows, sight } from "./floor.js";

export const scenario = {
  map: "หอพักต้องห้าม", mode: "เนื้อเรื่อง", episode: "เสียงจากห้อง 312",
  seconds: 753, startingItems: ["light", "ward"],
  itemHints: {
    ward: "ใช้เมื่อผีอยู่ใกล้", fuse: "ตู้ไฟทางเหนือ", key: "กล่องห้อง 312",
    tape: "เครื่องเสียงทางใต้", log: "แฟกซ์ทางใต้", film: "แฟกซ์ทางใต้",
  },
};
export const records = [201, 208];
export const valves = [205, 212];
const evidenceTypes = ["log", "film"];
export const evidence = evidenceTypes.map((type) => itemTypes[type].name);
export const notes = [
  "แม่บอกให้หนีลงบันได ถ้าได้ยินกริ่งสามห้องดังต่อกัน แปลว่าแม่อยู่ที่ตู้ไฟ",
  "มีคนเอาโซ่คล้องประตูหนีไฟอีกแล้ว แม่แอบอัดเสียงคนสั่งไว้ในเทปของหนู",
  "ถ้าใครเจอสมุดเล่มนี้ ช่วยบอกคนข้างล่างที แม่กลับขึ้นมาปลุกทุกห้อง แม่ไม่ได้ทิ้งเรา",
  "พี่พยาบาลพาหนูลงมาถึงชั้นสองแล้ว บนสมุดเวรมีชื่อหนูอยู่จริง ทำไมเขาเอาปากกาขีดทับ",
  "แม่วาดดาวไว้ตรงประตูสีเขียว บอกว่าเปิดน้ำเมื่อไหร่ให้วิ่งไปหาดาว หนูจะรอแม่ตรงนั้น",
];
export const chapters = [
  ["03:33 · คืนครบรอบสิบปี", "สายจากห้อง 312 ดังขึ้นทั้งที่หอถูกปิดตาย “ช่วยเปิดเทปให้แม่ฟังที” แล้วไฟทั้งชั้นก็ดับลง"],
  ["01 · ตู้ไฟ", "ไฟติดแล้ว กริ่งที่เคยใช้ปลุกเด็กหอส่งเสียงทีละห้อง กดกริ่งตามลำดับเพื่อเปิดกล่องกุญแจ ระวังผีจะได้ยินด้วย"],
  ["02 · เสียงกริ่ง", "หลังเสียงกริ่งที่สาม ได้ยินผู้หญิงนับเลขห้อง เธอหยุดนับที่ 311 แล้วร้องเรียกลูก"],
  ["ป้ายกุญแจ", "“312 · เมย์ ลูกแม่บ้าน” ด้านหลังมีรอยเล็บขีดคำว่า อย่าลืมเปิดเสียงตามสาย"],
  ["ตลับเทปของเมย์", "บนฉลากมีวันที่เกิดไฟไหม้ ใต้วันที่เขียนว่า “ถ้าวันหนึ่งหนูออกไปไม่ได้ ให้ทุกคนรู้ว่าใครสั่งล็อกประตู”"],
  ["03 · เสียงตามสาย", "เสียงเจ้าของหอสั่งล่ามโซ่กันเด็กหนีเที่ยว แทรกด้วยเสียงพยาบาล “เมย์ลงมาชั้นสองแล้ว! ดูสมุดเวรกับฟิล์มกล้องหน้าหอสิ”"],
  ["04 · คนที่หายจากบัญชี", "ภาพเมย์ยืนกับแม่ที่ทางหนีไฟขัดกับรายงานว่าไม่มีคนติดค้าง ต้องส่งหลักฐานทั้งสองชิ้นออกไปก่อนสายโทรศัพท์จะถูกตัด"],
  ["05 · เสียงจากปลายสาย", "สถานีดับเพลิงตอบกลับ “ได้รับแล้ว เปิดวาล์วห้อง 205 และ 212 ทีละฝั่ง เราจะฉีดน้ำหล่อเย็นประตูให้”"],
  ["06 · เปิดทางให้น้ำ", "เกจทั้งสองฝั่งขึ้นสีเขียว แต่ไม่มีเสียงน้ำไหล ป้ายเขียนด้วยลายมือแม่บ้านชี้ไปที่ปั๊มตรงทางเชื่อมเหนือ"],
  ["07 · ดาวบนประตู", "น้ำพุ่งผ่านท่อดับเพลิง เสียงโซ่ตกกระทบพื้น เมย์ร้องเรียกแม่จากใต้ดาวสีขาวบนประตูหนีไฟปีก B"],
];
export const stages = ["search", "bells", "key", "case", "radio", "evidence", "fax", "water", "pump", "exit"];
export const lowerStory = (game) => stages.indexOf(game.stage) >= stages.indexOf("evidence");
export const fuseCount = (game) => game.fuses.filter((f) => f.taken).length;
export const noteCount = (game) => game.notes.filter(Boolean).length;
export const noteDesk = (game, i) => desk(301 + 2 * i + Number(game.fuses[i].x < 0));
export const wardDesk = (game) => desk(game.keyRoom === 307 ? 309 : 307);

export function story() {
  const order = [...bells];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    stage: "search", installed: 0, sent: [false, false],
    fuses: rows.map((z) => ({ x: Math.random() < 0.5 ? -6.14 : 6.14, z, taken: false })),
    notes: notes.map(() => false),
    evidenceRooms: [Math.random() < 0.5 ? 202 : 204, Math.random() < 0.5 ? 209 : 211],
    found: [false, false], water: [false, false],
    order, rung: 0, mistakes: 0,
    keyRoom: Math.random() < 0.5 ? 307 : 309,
    wardTaken: false,
  };
}

export function mission(game, actor) {
  // A dropped objective can be on the opposite floor, including when its
  // previous carrier left the room. Keep its location discoverable.
  const lost = game.drops.find((d) => !["light", "ward"].includes(d.item.type));
  if (lost && actor?.job && !full(actor)) return {
    title: "เก็บ" + itemTypes[lost.item.type].name + "ที่ตกอยู่",
    hint: "ชั้น " + lost.floor + " · ดูจุดสีฟ้าบนแผนที่",
    target: lost.floor === actor.floor ? "drop" : "stairs",
  };
  const floor = lowerStory(game) ? 2 : 3;
  if (actor && actor.floor !== floor) return {
    title: floor === 2 ? "04  ลงชั้น 2" : "กลับชั้น 3",
    hint: game.stage === "search" ? "บันไดหลัก · ใต้ปีก A" : "บันไดหลัก A หรือหนีไฟ B",
    target: "stairs",
  };
  const n = fuseCount(game);
  switch (game.stage) {
    case "search":
      if (n === 3 || (actor?.job && full(actor) && carrying(actor, "fuse")))
        return { title: "01  ติดตั้งฟิวส์ " + game.installed + " / 3", hint: "นำฟิวส์ไปใส่ที่ตู้ไฟทางเหนือ", target: "panel" };
      return { title: n ? "01  ฟิวส์ " + n + " / 3" : "01  คืนไฟให้หอ", hint: "ค้นลิ้นชักและตู้ 301–306", target: "fuses" };
    case "bells":
      return { title: "02  กริ่ง " + game.rung + " / 3", hint: "กดตามลำดับ " + game.order.slice(game.rung).join(" → "), target: game.order[game.rung] };
    case "key":
      return { title: "02  ตามหากุญแจ", hint: "ค้นกุญแจในห้อง " + game.keyRoom, target: game.keyRoom };
    case "case":
      return { title: "02  เทปของเมย์", hint: "ไขกล่องบนโต๊ะห้อง 312", target: 312 };
    case "radio":
      return { title: "03  เสียงตามสาย", hint: "เปิดเทปที่ทางเชื่อมใต้", target: "radio" };
    case "evidence": {
      if (actor?.job && full(actor) && actor.items.some((i) => evidenceTypes.includes(i.type)))
        return { title: "04  ส่งหลักฐาน", hint: "ส่งทีละชิ้นที่แฟกซ์ทางใต้ได้", target: "radio" };
      const missing = game.evidenceRooms.map((n, i) => game.found[i] ? "" : evidence[i] + " " + n).filter(Boolean);
      return { title: "04  หลักฐาน " + (2 - missing.length) + " / 2", hint: missing.join(" · "), target: "evidence" };
    }
    case "fax": return { title: "05  ส่งหลักฐาน " + game.sent.filter(Boolean).length + " / 2", hint: "ใช้แฟกซ์ที่ทางเชื่อมใต้", target: "radio" };
    case "water": return { title: "06  วาล์วน้ำ " + game.water.filter(Boolean).length + " / 2",
      hint: "หมุนวาล์ว " + valves.filter((n, i) => !game.water[i]).join(" และ "), target: "valves" };
    case "pump": return { title: "06  จ่ายน้ำ", hint: "เปิดปั๊มที่ทางเชื่อมเหนือ", target: "panel" };
    case "exit": return { title: "07  ทางหนีไฟ", hint: "ประตูดาว · ใต้ปีก B ชั้น 2", target: "exit" };
  }
}

export function ending(game) {
  return noteCount(game) === notes.length
    ? ["ปลายสายที่เงียบลง", "คุณพาบันทึกทั้งห้าหน้าของเมย์ออกมาพ้นประตู แม่บ้านหยุดตรงบันได “แม่ได้ยินแล้วลูก” นาฬิกาบนผนังเดินต่อเป็นครั้งแรกในรอบสิบปี"]
    : ["สายที่ไม่ได้รับ", "คุณหนีออกมาได้ แต่พอถึงบ้าน โทรศัพท์ก็ดังขึ้นอีกครั้ง สายจากห้อง 312 ยังรอให้อ่านบันทึกของเมย์ครบทั้งห้าหน้า"];
}

// The same context drives the visible prompt, suggested slot and host action.
export function actionAt(game, player) {
  if (watching(player)) return { kind: "stopCamera", text: "ออกจากจอกล้อง" };
  if (player.hidden) return { kind: "leave", text: "ออกจากตู้" };
  let action = sceneryAction(game, player);
  const drop = nearbyDrop(game, player);
  // Near a desk, aim down to deliberately choose the floor over the drawer.
  if (drop && (!action || action.kind === "locked" || (player.pitch < -0.78 && !full(player))))
    action = { kind: "pickup", id: drop.item.id, text: "เก็บ" + itemTypes[drop.item.type].name + "จากพื้น" };
  if (action && ["pickup", "collect", "ward", "fuse", "key"].includes(action.kind) && full(player))
    return { kind: "locked", text: "ของเต็ม 4 ช่อง · เลือกของแล้วกดทิ้ง" };
  return action;
}

// Use the same resolved interaction as the host and the on-screen prompt.
// Short verbs keep the fixed-size touch button readable.
export function actionButtonLabel(game, action, wardReady = false) {
  if (wardReady) return "ใช้ยันต์";
  if (!action) return "ใช้";
  if (action.kind === "toggle")
    return opened(game, action.type, action.number, action.index) ? "ปิด" : "เปิด";
  return ({
    pickup: "หยิบ", collect: "หยิบ", ward: "หยิบ", fuse: "หยิบ", key: "หยิบ",
    note: "อ่าน", hide: "เข้า", leave: "ออก", camera: "ดูกล้อง", stopCamera: "ออก",
    panel: "ใส่ฟิวส์", bell: "กดกริ่ง", case: "ไขกล่อง", radio: "เปิดเทป",
    fax: "ส่ง", water: "หมุน", pump: "เปิด", escape: "เปิด", locked: "ใช้ไม่ได้",
  })[action.kind] || "ใช้";
}

const fileMemos = {
  207: "สำเนาฟิล์มอยู่ที่ 209 หรือ 211",
  208: "ยามกะดึกเฝ้าจอห้อง 210",
  209: "กล้องเห็นแม่วิ่งกลับขึ้นบันได",
  211: "คนสั่งล็อกประตูอยู่ในเทป",
  212: "วาล์วอีกฝั่งอยู่ห้อง 205",
};

function sceneryAction(game, player) {
  const near = (p) => distance(p, player) < 2.1 && sight(player, p);
  const locked = (text) => ({ kind: "locked", text });
  const requireItem = (kind, type, text) => {
    const item = player.items.find((i) => i.type === type);
    return item ? { kind, items: [item], text } : locked("ให้คนที่ถือ" + itemTypes[type].name + "เป็นคนใช้");
  };
  const { stage } = game;
  const lower = player.floor === 2;
  if (lower && near(panel)) return stage === "pump" ? { kind: "pump", text: "เปิดปั๊มดับเพลิง" } :
    locked(stage === "exit" ? "ปั๊มกำลังทำงาน" : "เปิดวาล์วทั้งสองก่อน");
  if (lower && near(radio)) {
    if (stage !== "evidence" && stage !== "fax") return locked(
      ["water", "pump", "exit"].includes(stage) ? "ส่งหลักฐานแล้ว" : "ยังไม่มีสัญญาณ");
    const items = player.items.filter((i) => evidenceTypes.includes(i.type));
    if (!items.length) return locked("นำหลักฐานมาส่งได้ทีละชิ้น");
    return { kind: "fax", items, text: "ส่ง" + items.map((i) => itemTypes[i.type].name).join("และ") };
  }
  if (!lower && near(panel) && stage === "search") {
    const items = player.items.filter((i) => i.type === "fuse");
    if (!items.length) return locked("ติดตั้งฟิวส์แล้ว " + game.installed + " / 3 · ใส่ทีละชิ้นได้");
    return { kind: "panel", items, text: "ใส่ฟิวส์ " + items.length + " ชิ้น" };
  }
  if (!lower && near(radio) && !lowerStory(game))
    return stage === "radio" ? requireItem("radio", "tape", "เปิดเทปเสียงตามสาย") : locked("เครื่องกระจายเสียงต้องใช้เทป");
  if (near(exit)) return stage === "exit" ? { kind: "escape", text: "เปิดประตูหนีไฟ" } : locked("ประตูร้อนจัด ต้องเปิดปั๊มดับเพลิง");
  const container = containerAt(game, player);
  if (!container || container.kind) return container;
  const { number, type, index } = container;
  const open = opened(game, type, number, index);
  if (type === "files") {
    const marked = open && game.markedFiles[number - 207] === index;
    if (marked && number === CONTROL_ROOM && !game.fileWardTaken)
      return { kind: "ward", file: true, text: "เก็บยันต์จากตู้แฟ้ม" };
    const label = "ลิ้นชักตู้แฟ้ม " + (1 + Math.floor(index / 4)) + " · ช่อง " + (4 - index % 4);
    const text = marked && fileMemos[number] ? "ปิด · " + fileMemos[number] : (open ? "ปิด" : "เปิด") + label;
    return { kind: "toggle", type, number, index, text };
  }
  // Look down to reach the drawer underneath a bell or the locked tape box.
  if (type === "drawers" && player.pitch > -0.43) {
    if (number === CONTROL_ROOM) return atTerminal(game, player)
      ? { kind: "camera", text: "ดูกล้องวงจรปิด" } : locked("กล้องไม่มีไฟ · คืนไฟที่ชั้น 3");
    if (valves.includes(number)) {
      const i = valves.indexOf(number);
      if (game.water[i]) return locked("วาล์วเปิดแล้ว");
      return stage === "water" ? { kind: "water", i, text: "หมุนวาล์วดับเพลิง" } : locked("รอสัญญาณจากสถานีดับเพลิง");
    }
    if (number === 312 && stage !== "radio" && !lowerStory(game))
      return stage === "case" ? requireItem("case", "key", "ไขกล่องแล้วหยิบเทป") : locked("กล่องล็อกอยู่ ต้องใช้กุญแจ");
    if (bells.includes(number) && (stage === "search" || stage === "bells")) {
      if (stage === "search") return locked("กริ่งไม่มีไฟ");
      if (game.order.indexOf(number) < game.rung) return locked("กริ่งนี้ดังแล้ว");
      return { kind: "bell", room: number, text: "กดกริ่งห้อง " + number };
    }
  }
  const name = type === "cupboards" ? "ตู้เก็บของ" : type === "drawers" ? "ลิ้นชักบน" : "ลิ้นชักล่าง";
  if (type === storageFor(number)) {
    if (number === game.keyRoom && ["search", "bells"].includes(stage)) return locked("กดกริ่งให้ครบก่อน");
    if (open) {
      if (lower) {
        const page = records.indexOf(number) + 3;
        if (page >= 3 && !game.notes[page]) return { kind: "note", i: page, text: "อ่านบันทึกของเมย์" };
        const i = game.evidenceRooms.indexOf(number);
        if (i >= 0 && !game.found[i]) return stage === "evidence"
          ? { kind: "collect", i, text: "เก็บ" + evidence[i] }
          : { kind: "toggle", type, number, text: "ปิด" + name + " · เปิดเทปชั้น 3 ก่อน" };
      } else if (number <= 306) {
        const i = Math.floor((number - 301) / 2);
        if (noteDesk(game, i).number === number) {
          if (!game.notes[i]) return { kind: "note", i, text: "อ่านบันทึกของเมย์" };
        } else if (!game.fuses[i].taken) return { kind: "fuse", i, text: "เก็บฟิวส์" };
      }
      if (!game.wardTaken && number === wardDesk(game).number) return { kind: "ward", text: "เก็บยันต์สำรอง" };
      if (number === game.keyRoom && stage === "key") return { kind: "key", text: "เก็บกุญแจ" };
    }
  }
  const other = storageFor(number);
  const hint = type === other || opened(game, other, number) ? "ว่าง" :
    other === "cupboards" ? "ลองดูตู้ป้ายทอง" : other === "lowerDrawers" ? "ลองดูลิ้นชักล่าง" : "ลองดูลิ้นชักบน";
  return { kind: "toggle", type, number, text: open ? "ปิด" + name + " · " + hint : "เปิด" + name };
}

export function interact(game, player, request = true) {
  const action = actionAt(game, player);
  // A late pickup request cannot take another object or trigger a nearby door.
  if (!action || (request !== true && request !== action.id)) return;
  if (action.items) player.items = player.items.filter((item) => !action.items.includes(item));
  switch (action.kind) {
    case "camera":
      player.camera = 0;
      player.light = false;
      break;
    case "stopCamera":
      player.camera = null;
      break;
    case "pickup":
      pickUpDrop(game, player, action.id);
      break;
    case "collect":
      addItem(game, evidenceTypes[action.i], player);
      game.found[action.i] = true;
      if (game.found.every(Boolean)) game.stage = "fax";
      break;
    case "fax":
      for (const item of action.items) game.sent[evidenceTypes.indexOf(item.type)] = true;
      if (game.sent.every(Boolean)) game.stage = "water";
      break;
    case "water":
      game.water[action.i] = true;
      if (game.water.every(Boolean)) game.stage = "pump";
      break;
    case "pump":
      game.stage = "exit";
      break;
    case "toggle":
    case "hide":
      useStorage(game, player, action);
      break;
    case "fuse":
      addItem(game, "fuse", player);
      game.fuses[action.i].taken = true;
      break;
    case "note":
      game.notes[action.i] = true;
      break;
    case "ward":
      if (action.file) game.fileWardTaken = true;
      else game.wardTaken = true;
      addItem(game, "ward", player);
      break;
    case "panel":
      game.installed += action.items.length;
      if (game.installed === 3) game.stage = "bells";
      break;
    case "bell":
      // The chime carries through the building but only reveals the doorway.
      if (game.ghost.slot === null && game.ghost.floor === player.floor) {
        const { wing, z } = desk(action.room);
        game.ghost.trail = { x: wing, z, ttl: 9 };
      }
      if (game.order[game.rung] !== action.room) {
        game.mistakes++;
        game.rung = 0;
      } else if (++game.rung === bells.length) game.stage = "key";
      break;
    case "key":
      addItem(game, "key", player);
      game.stage = "case";
      break;
    case "case":
      addItem(game, "tape", player);
      game.stage = "radio";
      break;
    case "radio":
      game.stage = "evidence";
      break;
    case "escape":
      game.result = "won";
  }
}
