import { stairAction, takeStair } from "./stairs.js";
import { containerAt, opened, storageFor, useStorage } from "./storage.js";
import { bells, desk, distance, exit, panel, radio, rows, sight } from "./floor.js";

export const items = ["ไฟฉาย", "ฟิวส์", "กุญแจ", "เทปเสียง", "ยันต์"];
export const records = [201, 208];
export const valves = [205, 212];
export const evidence = ["สมุดเวร", "ฟิล์ม"];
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
export const noteRoom = (game, i) => i < 3 ? noteDesk(game, i).number : records[i - 3];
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
    stage: "search",
    fuses: rows.map((z) => ({ x: Math.random() < 0.5 ? -6.14 : 6.14, z, taken: false })),
    notes: notes.map(() => false),
    evidenceRooms: [Math.random() < 0.5 ? 202 : 204, Math.random() < 0.5 ? 209 : 211],
    found: [false, false], water: [false, false],
    order, rung: 0, mistakes: 0,
    keyRoom: Math.random() < 0.5 ? 307 : 309,
    wardTaken: false,
  };
}

// Quest items belong to the whole team. The headlamp and ward are personal.
export function inventory(game, player) {
  if (lowerStory(game)) return [1, ...game.found.map((v) => Number(v && ["evidence", "fax"].includes(game.stage))), 0, player.wards];
  return [1, game.stage === "search" ? fuseCount(game) : 0,
    Number(game.stage === "case"), Number(game.stage === "radio"), player.wards];
}

export function mission(game, actor) {
  const floor = lowerStory(game) ? 2 : 3;
  if (actor && actor.floor !== floor) return {
    title: floor === 2 ? "04  ลงชั้น 2" : "กลับชั้น 3",
    hint: game.stage === "search" ? "บันไดหลัก · ใต้ปีก A" : "บันไดหลัก A หรือหนีไฟ B",
    target: "stairs",
  };
  const n = fuseCount(game);
  switch (game.stage) {
    case "search":
      if (n === 3) return { title: "01  คืนไฟให้หอ", hint: "ใส่ฟิวส์ที่ตู้ไฟทางเชื่อมเหนือ", target: "panel" };
      return { title: "01  ฟิวส์ " + n + " / 3", hint: "ค้นลิ้นชักและตู้ 301–306", target: "fuses" };
    case "bells":
      return { title: "02  กริ่ง " + game.rung + " / 3", hint: "กดตามลำดับ " + game.order.slice(game.rung).join(" → "), target: game.order[game.rung] };
    case "key":
      return { title: "02  ตามหากุญแจ", hint: "ค้นกุญแจในห้อง " + game.keyRoom, target: game.keyRoom };
    case "case":
      return { title: "02  เทปของเมย์", hint: "ไขกล่องบนโต๊ะห้อง 312", target: 312 };
    case "radio":
      return { title: "03  เสียงตามสาย", hint: "เปิดเทปที่ทางเชื่อมใต้", target: "radio" };
    case "evidence": {
      const missing = game.evidenceRooms.map((n, i) => game.found[i] ? "" : evidence[i] + " " + n).filter(Boolean);
      return { title: "04  หลักฐาน " + (2 - missing.length) + " / 2", hint: missing.join(" · "), target: "evidence" };
    }
    case "fax": return { title: "05  แจ้งเหตุ", hint: "ส่งหลักฐานที่แฟกซ์ทางใต้", target: "radio" };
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
  const near = (p) => distance(p, player) < 2.1 && sight(player, p);
  if (player.hidden) return { kind: "leave", text: "ออกจากตู้" };
  const locked = (text) => ({ kind: "locked", text });
  if (player.trip) return null;
  const stairs = stairAction(game, player);
  if (stairs) return stairs;
  const { stage } = game;
  const lower = player.floor === 2;
  if (lower && near(panel)) return stage === "pump" ? { kind: "pump", text: "เปิดปั๊มดับเพลิง" } :
    locked(stage === "exit" ? "ปั๊มกำลังทำงาน" : "เปิดวาล์วทั้งสองก่อน");
  if (lower && near(radio)) return stage === "fax" ? { kind: "fax", item: 1, text: "ส่งสมุดเวรและฟิล์ม" } :
    locked(["water", "pump", "exit"].includes(stage) ? "ส่งหลักฐานแล้ว" : "ต้องใช้สมุดเวรและฟิล์ม");
  if (!lower && near(panel) && stage === "search")
    return fuseCount(game) === 3 ? { kind: "panel", item: 1, text: "ใส่ฟิวส์ทั้ง 3 ชิ้น" } : locked("ตู้ไฟต้องใช้ฟิวส์ 3 ชิ้น");
  if (!lower && near(radio) && !lowerStory(game))
    return stage === "radio" ? { kind: "radio", item: 3, text: "เปิดเทปเสียงตามสาย" } : locked("เครื่องกระจายเสียงต้องใช้เทป");
  if (near(exit)) return stage === "exit" ? { kind: "escape", text: "เปิดประตูหนีไฟ" } : locked("ประตูร้อนจัด ต้องเปิดปั๊มดับเพลิง");
  const container = containerAt(game, player);
  if (!container || container.kind) return container;
  const { number, type } = container;
  // Look down to reach the drawer underneath a bell or the locked tape box.
  if (type === "drawers" && player.pitch > -0.43) {
    if (valves.includes(number)) {
      const i = valves.indexOf(number);
      if (game.water[i]) return locked("วาล์วเปิดแล้ว");
      return stage === "water" ? { kind: "water", i, text: "หมุนวาล์วดับเพลิง" } : locked("รอสัญญาณจากสถานีดับเพลิง");
    }
    if (number === 312 && stage !== "radio" && !lowerStory(game))
      return stage === "case" ? { kind: "case", item: 2, text: "ไขกล่องแล้วหยิบเทป" } : locked("กล่องล็อกอยู่ ต้องใช้กุญแจ");
    if (bells.includes(number) && (stage === "search" || stage === "bells")) {
      if (stage === "search") return locked("กริ่งไม่มีไฟ");
      if (game.order.indexOf(number) < game.rung) return locked("กริ่งนี้ดังแล้ว");
      return { kind: "bell", room: number, text: "กดกริ่งห้อง " + number };
    }
  }
  const open = opened(game, type, number);
  const name = type === "drawers" ? "ลิ้นชัก" : "ตู้เก็บของ";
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
  const hint = type === "drawers" && storageFor(number) === "cupboards" && !opened(game, "cupboards", number)
    ? "ลองดูตู้ป้ายทอง" : "ว่าง";
  return { kind: "toggle", type, number, text: open ? "ปิด" + name + " · " + hint : "เปิด" + name };
}

export function interact(game, player) {
  const action = actionAt(game, player);
  if (!action) return;
  switch (action.kind) {
    case "stair":
      takeStair(player, action.stair);
      break;
    case "collect":
      game.found[action.i] = true;
      if (game.found.every(Boolean)) game.stage = "fax";
      break;
    case "fax":
      game.stage = "water";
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
      game.fuses[action.i].taken = true;
      break;
    case "note":
      game.notes[action.i] = true;
      break;
    case "ward":
      game.wardTaken = true;
      player.wards++;
      break;
    case "panel":
      game.stage = "bells";
      break;
    case "bell":
      // The chime carries through the building but only reveals the doorway.
      if (game.ghost.slot === null && game.ghost.floor === player.floor && !game.ghost.trip) {
        const { wing, z } = desk(action.room);
        game.ghost.trail = { x: wing, z, ttl: 9 };
      }
      if (game.order[game.rung] !== action.room) {
        game.mistakes++;
        game.rung = 0;
      } else if (++game.rung === bells.length) game.stage = "key";
      break;
    case "key":
      game.stage = "case";
      break;
    case "case":
      game.stage = "radio";
      break;
    case "radio":
      game.stage = "evidence";
      break;
    case "escape":
      game.result = "won";
  }
}
