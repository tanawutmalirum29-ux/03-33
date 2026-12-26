// Text has one source for the live captions and the journal. A missing
// speaker means observation, never a disembodied line of dialogue.
export const tell = (text) => ({ text });
export const say = (speaker, text) => ({ speaker, text });
export const notes = [
  "แม่บอกว่าถ้ากริ่งดังสามครั้ง ให้หนูรีบลงบันได",
  "แม่แอบอัดเสียงคนที่สั่งล็อกประตูไว้ในเทปของหนู",
  "แม่ย้อนขึ้นมาปลุกทุกห้อง แม่ไม่ได้ทิ้งเรา",
  "พี่พยาบาลพาหนูลงมาชั้นสอง ทำไมชื่อหนูในสมุดเวรถูกขีดทับ",
  "แม่วาดดาวไว้ที่ประตูสีเขียว หนูจะรอแม่ตรงนั้น",
];

export const discoveries = [
  tell("สมุดเวรมีชื่อเมย์อยู่ชั้นสอง ใครบางคนขีดมันทิ้ง"),
  tell("ในฟิล์ม แม่บ้านยืนข้างเมย์ที่ประตูติดดาว"),
];

export const beats = {
  search: [
    tell("ก่อนหอถูกรื้อ พยาบาลเวรดึกฝากให้ตามหาหลักฐานจากคืนไฟไหม้เมื่อสิบปีก่อน"),
    say("เมย์ · ห้อง 312", "ช่วยเปิดเทปให้แม่ฟังที"),
    tell("เหลือเพียงไฟฉุกเฉิน เหลือเวลา 12 นาที 33 วินาทีก่อนประตูล็อก"),
  ],
  bells: [
    tell("ไฟกลับมามากขึ้น ประตูกลห้องกล้อง 210 ปลดล็อกแล้ว ตรวจเบาะแสเพื่อหาลำดับกริ่งสามห้อง"),
    say("เมย์", "กดกริ่งตามที่แม่เขียนไว้ ระวังมันได้ยินนะ"),
  ],
  key: [
    say("แม่บ้าน", "สามร้อยสิบ… สามร้อยสิบเอ็ด… เมย์!"),
    tell("กริ่งเงียบลง ได้ยินเสียงปลดล็อกที่เก็บกุญแจ"),
  ],
  case: [tell("ป้ายกุญแจสลักว่า ‘312 เมย์ ลูกแม่บ้าน’")],
  radio: [say("ลายมือเมย์บนเทป", "ถ้าหนูออกไปไม่ได้ เปิดเสียงตามสายให้ทุกคนได้ยินนะ")],
  evidence: [
    say("เจ้าของหอ · ในเทป", "เอาโซ่ล่ามประตูหนีไฟไว้ เด็กจะได้ไม่หนีเที่ยว"),
    say("พยาบาล · ในเทป", "เมย์ลงมาชั้นสองแล้ว! ตามหาสมุดเวรกับฟิล์มกล้องที่กระจายอยู่ทั้งสองปีกและทั้งสองชั้นสิ"),
  ],
  fax: [tell("รายงานว่าไม่มีคนติดค้าง แต่หลักฐานทั้งสองชิ้นบอกอีกอย่าง")],
  water: [
    tell("แฟกซ์ตอบกลับ ลงวันที่เมื่อสิบปีก่อน"),
    say("สถานีดับเพลิง", "ได้หลักฐานแล้ว ตรวจลำดับแรงดันและเปิดวาล์ว 205 กับ 212 ให้น้ำหล่อเย็นประตู"),
  ],
  pump: [tell("เปิดทั้งสองฝั่งแล้ว แต่น้ำยังไม่ไหล ต้องเดินปั๊มทางเหนือ")],
  exit: [
    tell("น้ำเย็นไหลผ่านท่อ เสียงโซ่ตกกระทบพื้นชั้นสอง"),
    say("เมย์", "แม่… หนูรออยู่ตรงดาวนะ"),
  ],
};

const headings = [
  "03:33 · คืนครบรอบสิบปี", "01 · ตู้ไฟ", "02 · เสียงกริ่ง", "ป้ายกุญแจ", "ตลับเทปของเมย์",
  "03 · เสียงตามสาย", "04 · คนที่หายจากบัญชี", "05 · เสียงจากปลายสาย", "06 · เปิดทางให้น้ำ", "07 · ดาวบนประตู",
];
export const stages = Object.keys(beats);
export const chapters = stages.map((stage, i) => [headings[i], beats[stage].map(
  ({ speaker, text }) => speaker ? speaker + " “" + text + "”" : text,
).join(" ")]);

// Count readable clusters, including Thai combining vowels and tone marks.
const segmenter = typeof Intl.Segmenter === "function" && new Intl.Segmenter("th");
export function readingTime({ text, speaker }) {
  const count = segmenter ? Array.from(segmenter.segment(text)).length : Array.from(text.replace(/\p{M}/gu, "")).length;
  return Math.max(2.8, 1.05 + count / 10 + (speaker ? 0.45 : 0));
}

// Diff the shared snapshot, not a single local interaction. Co-op players
// can discover two pages, pick up both proofs or advance between frames.
export function storyEvents(game, prev) {
  const lines = [];
  if (prev.installed === 0 && game.installed === 1) lines.push(tell("ไฟวงจรแรกกลับมา แต่ประตูกลห้องกล้องยังล็อกอยู่"));
  if (!prev.fuses && game.fuses.some(f => f.taken)) lines.push(tell("เสียงฝีเท้าเริ่มตามมา ทั้งที่ทางเดินยังว่างเปล่า"));
  game.notes.forEach((read, i) => {
    if (read && !prev.notes[i]) lines.push(say("เมย์ · หน้า " + (i + 1), notes[i]));
  });
  if (prev.notes.some(n => !n) && game.notes.every(Boolean))
    lines.push(tell("พอเรียงครบห้าหน้า รอยกดหลังแผ่นสุดท้ายก็อ่านออก… ‘แม่กลับมาแล้ว’"));
  const passed = stages.slice(stages.indexOf(prev.stage) + 1, stages.indexOf(game.stage) + 1);
  const proofLines = discoveries.filter((_, i) => game.found[i] && !prev.proofs[i]);

  for (const stage of passed) {
    if (stage === "fax") lines.push(...proofLines);
    if(stage==="bells"&&game.archiveMode)lines.push(tell("ไฟกลับมา ห้องกล้อง 210 เปิดแล้ว · ดูภาพคืนเกิดเหตุเพื่อหาลำดับกริ่ง"),say("เมย์","ในจอเก่านั้น แม่ย้อนขึ้นไปปลุกทุกห้อง… ดูให้ครบสามช่วงนะ"));
    else lines.push(...beats[stage]);
  }
  if (!passed.includes("fax")) lines.push(...proofLines);
  if (game.water.some(Boolean) && !prev.water && game.stage === "water")
    lines.push(tell("มีเสียงเคาะตอบจากท่ออีกฝั่ง ทั้งที่ปั๊มยังไม่ทำงาน"));
  if (game.mistakes && !prev.mistakes) lines.push(say("เมย์", "ผิดห้อง… มันได้ยินแล้ว"));
  return lines;
}

export function captionQueue() {
  const pending = [];
  let remaining = 0;
  return {
    add(...lines) { pending.push(...lines); },
    clear() { pending.length = remaining = 0; },
    advance(dt) {
      if (remaining > 0 && (remaining -= dt) <= 0) pending.shift();
      if (!pending.length) return null;
      if (remaining <= 0) remaining = readingTime(pending[0]);
      return pending[0];
    },
  };
}
