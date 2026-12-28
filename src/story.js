import {scoreWholeQuest,scoreEvent} from "./score-system.js";
import {photoDimension} from "./world-dimension.js";
import {romanVaultAction,beginVault} from "./roman-wall.js";
import {hasMedkitCache,takeMedkitCache} from "./medkit-cache.js";
import { finishRound } from "./round-outcome.js";
import { dormMission } from "./dorm-quests.js";
import { dormAction, dormUse, dormPhysicalAction } from "./dorm-play.js";
import { hospitalMission,hospitalAction,hospitalTravel,hospitalUtility,hospitalInteract,hospitalCaseComplete,caseChapter } from "./hospital.js";
import { roomLightAction, toggleRoomLight } from "./map-interactions.js";
import { archiveRequired, archiveRecords, clearArchive } from "./archive.js";
import { rescueAction, startRescue } from "./rescue.js";
import { roomDoorAction, useRoomDoor } from "./room-door.js";
import { pendingClue, readClue, nextValve } from "./investigation.js";
import { animate } from "./actor-motion.js";
import { FUSE_TOTAL, cctvDoor, cctvUnlocked } from "./power.js";
import { notes, stages } from "./narration.js";
export { notes, stages, chapters } from "./narration.js";
import { CONTROL_ROOM, atTerminal, watching } from "./cameras.js";
import { addItem, carrying, full, itemTypes, nearbyDrop, pickUpDrop, itemLimitAllows } from "./inventory.js";
import { recordSearched } from "./team-play.js";
import { containerAt, opened, storageFor, useStorage, locker } from "./storage.js";
import { bells, desk, distance, exit, panel, radio, roomsOn, sight } from "./floor.js";
import { publishQuestCompletion } from "./quest-completion.js";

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
export const lowerStory = (game) => stages.indexOf(game.stage) >= stages.indexOf("evidence");
export const fuseCount = (game) => game.fuses.filter((f) => f.taken).length;
export const noteCount = (game) => game.notes.filter(Boolean).length;
export const noteDesk = (game, i) => desk(game.noteRooms[i]);
export const wardDesk = (game) => desk(game.wardRoom);
const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};
export const wingRooms = (floor, wing) => roomsOn(floor).filter(r => r.wing === wing && r.number !== CONTROL_ROOM);
export const wingName = number => desk(number).wing ? "B" : "A";

export function story() {
  const upper = shuffle(roomsOn(3).filter(r => r.number !== 312).map(r => r.number));
  const lower = shuffle(roomsOn(2).filter(r => r.number !== CONTROL_ROOM && !records.includes(r.number)).map(r => r.number));
  const [upperFuse, ...up] = upper, [lowerFuse, ...down] = lower;
  // Three loose objects per floor; preserve three separate upper note rooms,
  // two fixed lower records and the locked CCTV room. Any other collectible
  // can be on either floor, with no two pickups sharing a container.
  const [keyRoom, wardRoom, ...evidenceRooms] = shuffle([...up.slice(0,2), ...down.slice(0,2)]);
  const noteRooms = roomsOn(3).filter(r=>![upperFuse,keyRoom,wardRoom,...evidenceRooms].includes(r.number)).map(r=>r.number);
  return {
    stage: "search", installed: 0, sent: [false, false],
    fuses: [upperFuse, lowerFuse].map(room => ({room, taken: false})),
    noteRooms: shuffle(noteRooms).slice(0,3), keyRoom, wardRoom,
    notes: notes.map(() => false),
    evidenceRooms,
    found: [false, false], water: [false, false],
    order: shuffle([...bells]), rung: 0, mistakes: 0,
    wardTaken: false,
  };
}

export function mission(game, actor) {
  if(game.dorm)return dormMission(game,actor);
  if(game.hospital)return hospitalMission(game,actor);
  // A dropped objective can be on the opposite floor, including when its
  // previous carrier left the room. Keep its location discoverable.
  const lost = game.drops.find((d) => !["light", "ward"].includes(d.item.type));
  if (lost && actor?.job && !full(actor)) return {
    title: "เก็บ" + itemTypes[lost.item.type].name + "ที่ตกอยู่",
    hint: "ชั้น " + lost.floor + " · ดูจุดสีฟ้าบนแผนที่",
    target: lost.floor === actor.floor ? "drop" : "stairs",
  };
  if(archiveRequired(game)){
    const floor=actor?.floor===2, count=archiveRecords(game).length;
    return {title:"ภาพย้อนหลัง "+count+"/3",hint:"ห้อง 210 · ดูลำดับกริ่ง"+(floor?"":" · ใช้บันได"),target:floor?210:"stairs"};
  }
  const clue=pendingClue(game);
  if(clue){
    const floor=Math.floor(clue.room/100),stairs=actor&&actor.floor!==floor;
    return {title:"ตรวจเบาะแส "+(clue.index+1)+" / "+clue.total,
      hint:clue.title+" · ชั้น "+floor+" ปีก "+wingName(clue.room)+" ห้อง "+clue.room+(stairs?" · ใช้บันได":""),
      target:stairs?"stairs":clue.room};
  }
  const n = fuseCount(game);
  if (game.stage === "search") {
    const install = n === FUSE_TOTAL || (actor?.job && carrying(actor,"fuse"));
    const pending = game.fuses.filter(f=>!f.taken);
    const next = pending.find(f=>Math.floor(f.room/100)===actor?.floor) || pending[0];
    const floor = install ? 3 : Math.floor(next.room/100);
    const wing = next ? wingName(next.room) : "";
    const candidates = wingRooms(floor,next ? desk(next.room).wing : 0);
    const range = candidates[0].number+"–"+candidates.at(-1).number;
    const hint = install ? "ตู้ไฟทางเหนือ ชั้น 3 · ใส่ทีละชิ้น" :
      "ค้นชั้น " + floor + " ปีก " + wing + " · ห้อง " + range + (floor===2&&wing==="B"?" (เว้น 210)":"");
    const stair = actor && actor.floor !== floor;
    return { title: install ? "01  ติดตั้งฟิวส์ " + game.installed + " / " + FUSE_TOTAL : "01  ฟิวส์ " + n + " / " + FUSE_TOTAL,
      hint: hint + (stair ? " · บันไดหลัก A" : ""), target: stair ? "stairs" : install ? "panel" : "fuses" };
  }
  const missingEvidence = game.evidenceRooms.filter((n,i)=>!game.found[i]);
  const sendOne = game.stage === "evidence" && actor?.job && full(actor) && actor.items.some(i=>evidenceTypes.includes(i.type));
  const evidenceTarget = missingEvidence.find(n=>Math.floor(n/100)===actor?.floor) || missingEvidence[0];
  const floor = game.stage === "key" ? Math.floor(game.keyRoom/100) :
    game.stage === "evidence" && !sendOne ? Math.floor(evidenceTarget/100) : lowerStory(game) ? 2 : 3;
  const stairsHint = " · บันไดหลัก A หรือหนีไฟ B";
  if (actor && actor.floor !== floor) {
    const hint = game.stage === "key" ? "กุญแจอยู่ชั้น "+floor+" ปีก "+wingName(game.keyRoom)+" ห้อง "+game.keyRoom :
      game.stage === "evidence" && !sendOne ? "หลักฐานอยู่ชั้น "+floor+" ปีก "+wingName(evidenceTarget)+" ห้อง "+evidenceTarget : "ไปชั้น "+floor;
    return {title: "ไปชั้น "+floor, hint: hint+stairsHint, target:"stairs"};
  }
  switch (game.stage) {
    case "bells":
      return { title: "02  กริ่ง " + game.rung + " / 3", hint: game.investigation?(game.archiveMode?"ลำดับจากภาพย้อนหลัง · กริ่งปีก B ชั้น 3":"ใช้ลำดับจากบันทึก · กริ่งปีก B ชั้น 3"):"กดตามลำดับ " + game.order.slice(game.rung).join(" → "), target: game.investigation?"bells":game.order[game.rung] };
    case "key":
      return { title: "02  ตามหากุญแจ", hint: "ชั้น "+Math.floor(game.keyRoom/100)+" ปีก "+wingName(game.keyRoom)+" · ห้อง " + game.keyRoom, target: game.keyRoom };
    case "case":
      return { title: "02  เทปของเมย์", hint: "ไขกล่องบนโต๊ะห้อง 312", target: 312 };
    case "radio":
      return { title: "03  เสียงตามสาย", hint: "เปิดเทปที่ทางเชื่อมใต้", target: "radio" };
    case "evidence": {
      if (actor?.job && full(actor) && actor.items.some((i) => evidenceTypes.includes(i.type)))
        return { title: "04  ส่งหลักฐาน", hint: "ส่งทีละชิ้นที่แฟกซ์ทางใต้ได้", target: "radio" };
      const missing = game.evidenceRooms.map((n, i) => game.found[i] ? "" : evidence[i] + " ชั้น "+Math.floor(n/100)+" ปีก "+wingName(n)+" ห้อง " + n).filter(Boolean);
      return { title: "04  หลักฐาน " + (2 - missing.length) + " / 2", hint: missing.join(" · "), target: "evidence" };
    }
    case "fax": return { title: "05  ส่งหลักฐาน " + game.sent.filter(Boolean).length + " / 2", hint: "ใช้แฟกซ์ที่ทางเชื่อมใต้", target: "radio" };
    case "water": return { title: "06  วาล์วน้ำ " + game.water.filter(Boolean).length + " / 2",
      hint: game.investigation?"เปิดตามลำดับแรงดันจากบันทึก": "หมุนวาล์ว " + valves.filter((n, i) => !game.water[i]).join(" และ "), target: "valves" };
    case "pump": return { title: "06  จ่ายน้ำ", hint: "เปิดปั๊มที่ทางเชื่อมเหนือ", target: "panel" };
    case "exit": return { title: "07  ทางหนีไฟ", hint: "ประตูดาว · ใต้ปีก B ชั้น 2", target: "exit" };
  }
}

export function ending(game) {
  if(game.dorm)return [game.notes.every(Boolean)?"แม่กลับมาแล้ว":"สองชื่อที่หายไป",
    "พยาบาลส่งเทปและหลักฐานให้ตำรวจ ชื่อเมย์กับแม่กลับมาอยู่ในรายงาน"+(game.notes.every(Boolean)?" นาฬิกาเดินต่อที่ 03:34":" ยังมีบันทึกที่เล่าเรื่องนัดพบของทั้งคู่อยู่ในหอ")];
  if(game.hospital&&(!hospitalCaseComplete(game.hospital)||!game.hospital.escape))
    return ["เวรสุดท้ายยังไม่สิ้นสุด","เสียงวิทยุเงียบลง นาฬิกายังหยุดอยู่ที่ 03:33"];
  if(game.hospital&&game.hospital.escape!=="เฮลิคอปเตอร์")
    return ["หนีออกทาง"+game.hospital.escape,"คุณส่งสมุดเวรและเสียงทั้งสี่ให้หน่วยกู้ภัย ตีสามสามสิบสี่นาที โทรศัพท์ที่เคาน์เตอร์ดังขึ้นเป็นครั้งสุดท้าย สายฝนฝากคำขอบคุณไว้ก่อนวางสาย"];
  if(game.hospital)return ["เวรสุดท้ายสิ้นสุดลง","วิทยุเรียกชื่อทีละคน ดาว จันทร์ แสง และสายฝน คราวนี้ทั้งสี่ตอบรับพร้อมกัน ตีสามสามสิบสี่นาที นาฬิกาในโถงเดินต่อเป็นครั้งแรกในรอบสิบเจ็ดปี"];
  return noteCount(game) === notes.length
    ? ["ปลายสายที่เงียบลง", "คุณนำบันทึกทั้งห้าหน้าออกมาได้ ชื่อของแม่กับเมย์กลับมาอยู่ในรายงาน นาฬิกาเดินต่อเป็นครั้งแรกในรอบสิบปี"]
    : ["สายที่ไม่ได้รับ", "คุณหนีออกมาได้ แต่พอถึงบ้าน โทรศัพท์ก็ดังขึ้นอีกครั้ง สายจากห้อง 312 ยังรอให้อ่านบันทึกของเมย์ครบทั้งห้าหน้า"];
}

// The same context drives the visible prompt, suggested slot and host action.
export function actionAt(game, player) {
  if (player.eliminated||player.downed||player.transit||player.adrenalinePending) return null;
  if (watching(player)) return { kind: "stopCamera", text: "ออกจากจอกล้อง" };
  if(player.hospitalHide&&player.hospitalHide.phase!=="hidden")return {kind:"busy",text:player.hospitalHide.phase==="enter"?"กำลังซ่อนตัว":"กำลังออกจากที่ซ่อน"};
  if (player.hidden) return { kind: "leave", text: game.hospital||game.dorm?"ออกจากที่ซ่อน":"ออกจากตู้" };
  if(player.vault)return {kind:"busy",text:"กำลังปีนข้าม"};
  const vault=romanVaultAction(game,player);if(vault&&!rescueAction(game,player)&&!(player.bot&&vault.kind==="pallet"))return vault;
  if(photoDimension(player)){
    const rescue=rescueAction(game,player);if(rescue)return rescue;
    if(game.hospital){
      const action=hospitalTravel(game,player)||hospitalUtility(game,player);
      return ["door","switch","lift","liftCall","ramp","vent","hide","push","curtain","locked"].includes(action?.kind)?action:null;
    }
    if(game.dorm)return roomLightAction(game,player)||roomDoorAction(game,player)||dormPhysicalAction(game,player);
    const action=roomLightAction(game,player)||roomDoorAction(game,player)||sceneryAction(game,player);
    return ["roomDoor","roomLight","toggle","hide","leave","locked"].includes(action?.kind)?action:null;
  }
  if(game.dorm){
    const action=rescueAction(game,player)||roomLightAction(game,player)||dormAction(game,player)||roomDoorAction(game,player);
    const drop=nearbyDrop(game,player);
    if(drop&&(!action||drop.item.type==="medkit"&&player.pitch<-.78))return full(player)?{kind:"locked",text:"ของเต็ม"}:{kind:"pickup",id:drop.item.id,text:"เก็บ"+itemTypes[drop.item.type].name};
    return action;
  }
  let action = rescueAction(game,player) || (game.hospital ? hospitalAction(game,player) : roomLightAction(game,player) || roomDoorAction(game,player) || sceneryAction(game, player));
  if(archiveRequired(game)&&action?.kind==="bell")action={kind:"locked",text:"ดูภาพย้อนหลังห้อง 210 ให้ครบก่อน"};
  if(pendingClue(game)&&["bell","key","collect","water"].includes(action?.kind))
    action={kind:"locked",text:"ตรวจเบาะแสที่ระบุก่อน"};
  const drop = nearbyDrop(game, player);
  // Near a desk, aim down to deliberately choose the floor over the drawer.
  if (drop && (!action || action.kind === "locked" || (player.pitch < -0.78 && !full(player))))
    action = !itemLimitAllows(game,player,drop.item.type)
      ? { kind: "locked", text: "ถือฟิวส์ทีละตัว · นำไปติดตั้งก่อน" }
      : { kind: "pickup", id: drop.item.id, text: "เก็บ" + itemTypes[drop.item.type].name + "จากพื้น" };
  if (action && ["pickup", "collect", "ward", "fuse", "key"].includes(action.kind) && full(player))
    return { kind: "locked", text: "ของเต็ม 4 ช่อง · เลือกของแล้วกดทิ้ง" };
  return action;
}

// Use the same resolved interaction as the host and the on-screen prompt.
// Short verbs keep the fixed-size touch button readable.
export function actionButtonLabel(game, action, wardReady = false) {
  if (wardReady) return "ใช้ยันต์";
  if (!action) return "ใช้";
  if((game.dorm||game.hospital)&&action.verb)return action.verb;
  if(action.kind==="rescue")return "ช่วย";
  if(action.kind==="roomDoor"||action.kind==="roomLight")return action.verb;
  if (action.kind === "toggle")
    return opened(game, action.type, action.number, action.index) ? "ปิด" : "เปิด";
  return ({
    pickup: "หยิบ", collect: "หยิบ", ward: "หยิบ", fuse: "หยิบ", key: "หยิบ",
    clue: "อ่านเบาะแส", note: "อ่าน", hide: "เข้า", leave: "ออก", camera: "ดูกล้อง", stopCamera: "ออก",
    panel: "ใส่ฟิวส์", bell: "กดกริ่ง", case: "ไขกล่อง", radio: "เปิดเทป",
    fax: "ส่ง", water: "หมุน", pump: "เปิด", escape: "เปิด", locked: "ใช้ไม่ได้",
  })[action.kind] || "ใช้";
}

const fileMemos = {
  207: "ตรวจตำแหน่งหลักฐานจากแผนที่ภารกิจ",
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
  if (!cctvUnlocked(game) && lower && distance(player,cctvDoor) < 1.8)
    return locked("ห้องกล้องล็อก · ใส่ฟิวส์ครบ 2 ชิ้นที่ชั้น 3");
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
    if (!items.length) return locked("ติดตั้งฟิวส์แล้ว " + game.installed + " / " + FUSE_TOTAL + " · ใส่ทีละชิ้นได้");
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
      ? { kind: "camera", text: "ดูกล้องวงจรปิด" } : locked("กล้องไม่มีไฟ · ใส่ฟิวส์ครบ 2 ชิ้น");
    if (valves.includes(number)) {
      const i = valves.indexOf(number);
      if (game.water[i]) return locked("วาล์วเปิดแล้ว");
      if(stage==="water"&&nextValve(game)!=null&&nextValve(game)!==number)return locked("ผิดลำดับแรงดัน · ดูบันทึกก่อน");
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
    const clue=pendingClue(game);
    if(clue?.room===number){
      if(open)return {kind:"clue",clue,text:"อ่าน"+clue.title};
      return {kind:"toggle",type,number,text:"เปิด"+name+" · มีเบาะแส"};
    }
    if (number === game.keyRoom && ["search","bells"].includes(stage)) return locked("กดกริ่งให้ครบก่อน");
    if (open) {
      if (lower) {
        const page = records.indexOf(number) + 3;
        if (page >= 3 && !game.notes[page]) return { kind: "note", i: page, number, text: "อ่านบันทึกของเมย์" };
      } else {
        const i = game.noteRooms.indexOf(number);
        if (i >= 0 && !game.notes[i]) return { kind: "note", i, number, text: "อ่านบันทึกของเมย์" };
      }
      const proof = game.evidenceRooms.indexOf(number);
      if (proof >= 0 && !game.found[proof]) return stage === "evidence"
        ? { kind:"collect",i:proof,text:"เก็บ"+evidence[proof] }
        : {kind:"toggle",type,number,text:"ปิด"+name+" · เปิดเทปชั้น 3 ก่อน"};
      const i = game.fuses.findIndex(f => f.room === number && !f.taken);
      if (i >= 0 && stage === "search") return { kind: "fuse", i, text: "เก็บฟิวส์" };
      if (!game.wardTaken && number === wardDesk(game).number) return { kind: "ward", text: "เก็บยันต์สำรอง" };
      if (number === game.keyRoom && stage === "key") return { kind: "key", text: "เก็บกุญแจ" };
    }
  }
  if(open&&hasMedkitCache(game,"legacy:"+type+":"+number))return full(player)?locked("ของเต็ม"):{kind:"medkit",type,number,text:"เก็บกล่องพยาบาล"};
  const other = storageFor(number);
  const hint = type === other || opened(game, other, number) ? "ว่าง" :
    other === "cupboards" ? "ลองดูตู้ป้ายทอง" : other === "lowerDrawers" ? "ลองดูลิ้นชักล่าง" : "ลองดูลิ้นชักบน";
  return { kind: "toggle", type, number, text: open ? "ปิด" + name + " · " + hint : "เปิด" + name };
}

// Resolve a fixed authored object before the state mutation. Never mark
// where the worker happened to stand or their subsequent position.
function objectivePoint(game,action){
  if(game.hospital){
    if(action.kind==="panel")return caseChapter(game.hospital,2)[0];
    if(action.kind==="task"||action.kind==="fuse")return caseChapter(game.hospital,action.chapter)[action.index];
    if(action.kind==="unlock")return action;
    // Opening/escaping an exit is audible, not an automatic quest marker.
    return null;
  }
  if(action.kind==="panel"||action.kind==="pump")return {...panel,floor:action.kind==="panel"?3:2};
  if(action.kind==="radio"||action.kind==="fax")return {...radio,floor:action.kind==="radio"?3:2};
  if(action.kind==="bell"&&game.order[game.rung]!==action.room)return null;
  const number={fuse:game.fuses[action.i]?.room,key:game.keyRoom,collect:game.evidenceRooms[action.i],
    clue:action.clue?.room,bell:action.room,water:valves[action.i],case:312}[action.kind];
  if(!Number.isInteger(number))return null;
  const container=["fuse","key","collect","clue"].includes(action.kind);
  const point=container&&storageFor(number)==="cupboards"?locker(number):desk(number);
  return point?{x:point.x,z:point.z,floor:Math.floor(number/100)}:null;
}
export function interact(game, player, request = true) {
  const action = actionAt(game, player);
  // A late pickup request cannot take another object or trigger a nearby door.
  if(!action||action.kind==="locked")return;
  if(photoDimension(player)&&!["vault","roomDoor","roomLight","door","switch","lift","liftCall","ramp","vent","hide","leave","rescue","push","curtain","cart","toggle"].includes(action.kind))return;
  if(action.kind==="pallet")return null; // Explicit, validated pallet:<id> intents only.
  if(action.kind==="vault")return request===true&&beginVault(game,player,action.id)?action:null;
  if(game.hospital&&!["rescue","pickup"].includes(action.kind)){
    const point=objectivePoint(game,action);
    if(!hospitalInteract(game,player,action,request))return null;
    if(point)publishQuestCompletion(game,point);
    return action;
  }
  if(request!==true&&request!==action.id)return;
  const completedAt=game.dorm?null:objectivePoint(game,action);
  animate(player,action.kind);
  if(game.dorm&&dormUse(game,player,action))return action;
  if (action.items) player.items = player.items.filter((item) => !action.items.includes(item));
  switch (action.kind) {
    case "medkit":if(!takeMedkitCache(game,player,"legacy:"+action.type+":"+action.number))return;break;
    case "rescue":
      if(!startRescue(game,player,action.slot))return;
      break;
    case "roomLight":
      if(!toggleRoomLight(game,player))return;
      break;
    case "roomDoor":
      if(!useRoomDoor(game,player))return;
      break;
    case "camera":
      player.camera = 0;
      player.light = false;
      break;
    case "stopCamera":
      player.camera = null;clearArchive(player);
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
      if(!photoDimension(player)&&action.kind==="toggle"&&opened(game,action.type,action.number,action.index)){
        const after=actionAt(game,player);
        // Only an actual, now-open empty container is recorded. Never pre-mark
        // a quest item or a later phase as searched.
        if(after?.kind==="toggle"&&after.number===action.number&&after.type===action.type&&after.index===action.index&&
          (action.type==="files"||after.text.includes("ว่าง")||after.text.includes("ลองดู")))recordSearched(game,action);
      }
      break;
    case "fuse":
      addItem(game, "fuse", player);
      game.fuses[action.i].taken = true;
      break;
    case "clue":
      readClue(game,action.clue);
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
      if (game.installed === FUSE_TOTAL) game.stage = "bells";
      break;
    case "bell":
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
      scoreEvent(game,player,"escaped");
      finishRound(game,"won");
  }
  if(completedAt){
    publishQuestCompletion(game,completedAt);
    scoreWholeQuest(game,player,"legacy:"+action.kind+":"+completedAt.floor+":"+completedAt.x+":"+completedAt.z+(action.kind==="panel"?":"+game.installed:""));
  }
  return action;
}
