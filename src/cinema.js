import { sites as dormSites } from "./dorm-plan.js";
import { postscriptAvailable } from "./archive.js";
import { beats, notes, readingTime, say, tell } from "./narration.js";
import { scareLayout } from "./impact.js";

// Each lens key is [eye x,y,z, focus x,y,z, vertical fov] in floor space.
// Lines set the minimum length of the shot; sound cues run on the same clock.
function shot(from, to, lines, options = {}) {
  const { lead = 0.45, tail = 0.55, cues = [], floor = 3, ...props } = options;
  let time = lead;
  const captions = lines.map(line => {
    const start = time;
    const end = time + readingTime(line);
    time = end + 0.24;
    return { line, start, end };
  });
  return { from, to, captions, duration: time + tail, floor, cues, ...props };
}
const clockStart = [18.65,1.48,-14.7, 21,2.01,-13.86, 41];
const clockEnd = [19.86,2.08,-13.92, 21,2.09,-13.78, 48];
const star = [14.1,1.51,3.72, 14.2,1.71,5, 43];
const escape = [14.2,1.55,1.9, 14.2,1.48,5.1, 56];

const intro = [
  shot([32,-2.6,0, 21,1.3,-10, 45], [24,1.68,-11.7, 21.3,1.94,-16, 44], [
    tell("คืนนี้ครบสิบปีที่ไฟไหม้หอพัก พรุ่งนี้เขาจะรื้อที่นี่"),
    tell("พยาบาลเวรดึกฝากกุญแจไว้ให้คุณ พร้อมสำเนารายงานฉบับหนึ่ง"),
  ], { action: "outside", lead: 1.2, fadeIn: 1.5, fadeOut: 0.52 }),
  shot([-.91,-.19,9.35, -.91,1.53,4.62, 53], [-.91,1.57,4.26, 0,1.47,-4, 60], [
    say("พยาบาล · ข้อความที่ฝากไว้", "เขาบอกว่าทุกคนออกมาแล้ว แต่ฉันยังนับขาดอยู่สองคน"),
    say("พยาบาล", "ช่วยหาเทปบนชั้นสามที ก่อนเขาจะรื้อหอ"),
  ], { action: "stairs", fadeIn: 0.48, walking: true }),
  shot(clockStart, clockEnd, [
    tell("นาฬิกาในห้องที่ปิดตาย หยุดอยู่ที่ 03:33 น."),
  ], { lamp: 0.45, cues: [[1.3,"switch"]] }),
  shot([3.5,1.79,2.46, 7.1,1.69,4.86, 45], [6.54,2.28,3.74, 6.93,1.76,4.83, 33], [
    tell("โทรศัพท์ของคุณดังขึ้น หน้าจอขึ้นเพียงเลขห้อง"),
  ], { action: "ring", cues: [[0.1,"phone"],[2.3,"phone"]] }),
  shot([6.66,2.18,4.52, 6.9,1.77,4.85, 36], [6.89,2.12,4.72, 6.9,1.77,4.85, 39], [
    say("เมย์ · ห้อง 312", "พี่คะ… ได้ยินหนูไหม หนูชื่อเมย์"),
  ], { action: "call", cues: [[0,"switch"]] }),
  shot([14.09,1.43,-12.75, 15.93,1.73,-14.84, 46], [14.95,1.7,-15.69, 15.93,1.73,-14.84, 43], [
    beats.search[1],
  ], { danger: 0.34 }),
  shot([17.23,1.44,-16, 20.34,1.22,-16, 39], [19.26,1.23,-15.81, 20.34,1.15,-16, 38], [
    say("เมย์", "อยู่ในกล่องบนโต๊ะหนู… แม่ยังนับคนไม่ครบเลย"),
  ], { action: "chest", lamp: 0.38, cues: [[3.4,"drawer"]], danger: 0.55 }),
  shot([-.77,1.64,3.88, 0,1.3,-6, 54], [0,1.57,1.42, 0,1.57,-6, 70], [
    say("เมย์", "อย่าหันกลับไปนะ"),
  ], { action: "blackout", lead: 0.8, tail: 1.65, danger: 0.94,
    cues: [[0.28,"closet"],[3.9,"power"]], fadeOut: 1.28 }),
];

const good = [
  shot([6.35,1.69,3.42, 7.1,1.52,4.5, 42], [7.22,1.47,3.73, 7.1,1.47,4.5, 40], [
    tell("เมื่อเรียงบันทึกครบห้าหน้า เทปที่จบไปแล้วก็หมุนต่อ"),
    say("เจ้าของหอ · ท้ายเทป", "ถ้าเขารู้ว่าฉันสั่งล่ามโซ่ล่ะก็… ขีดชื่อสองแม่ลูกออกซะ"),
  ], { action: "rewind", cues: [[0,"paper"],[5.4,"tape"]], fadeIn: 0.7, lamp: 0.23 }),
  shot([13.21,1.37,-1.42, 14.08,1.20,4.36, 49], [13.88,1.11,.94, 14.2,1.29,4.29, 54], [
    tell("คืนนั้น แม่บ้านย้อนขึ้นไปปลุกเด็กทุกห้อง แล้วกลับลงมาหาลูก"),
    tell("ทั้งคู่เสียชีวิตหลังประตูที่ล่ามโซ่ แต่รายงานกลับบอกว่าทุกคนรอด"),
  ], { floor: 2, action: "memory", cues: [[0.4,"bell"],[6.2,"wrong"]], danger: 0.43 }),
  shot([13.58,1.31,2.12, 14.23,1.21,4.23, 45], [14.65,1.26,2.48, 14.2,1.17,4.23, 48], [
    say("เมย์", "แม่จ๋า… คราวนี้เขาได้ยินเราหรือยัง"),
    say("แม่", "ได้ยินแล้วลูก เขานับเราสองคนด้วยแล้ว"),
  ], { floor: 2, action: "together", cues: [[0,"switch"]] }),
  shot([14.65,1.26,2.48, 14.2,1.17,4.23, 48], [14.2,1.4,0.64, 14.2,1.31,5.08, 49], [
    say("แม่", "จับมือแม่ไว้… กลับบ้านกัน"),
  ], { floor: 2, action: "release", tail: 2.35, cues: [[1.8,"drawer"],[3.1,"ward"]], fadeOut: 0.68 }),
  shot(clockEnd, clockStart, [
    tell("03:34 น. เป็นครั้งแรกในรอบสิบปีที่ไม่มีสายจากห้อง 312"),
  ], { action: "tick", lead: 1.6, lamp: 0.56, fadeIn: 0.67, fadeOut: 1.1,
    cues: [1,2,3,4,5,6].map(second => [second,"switch"]) }),
];
const normal = [
  shot(escape, [14.2,1.56,3.75, 14.2,1.55,5.34, 64], [
    tell("ประตูเปิดออก คุณหนีจากหอได้ก่อนโซ่จะคล้องกลับ"),
  ], { floor: 2, action: "escape", walking: true, cues: [[0.1,"drawer"]], fadeOut: 1.15 }),
  shot([24,1.85,-12, 21,1.96,-16, 42], [29,-.8,-6, 21,1.68,-13, 50], [],
    { action: "outside", lead: 2.3, fadeIn: .58, fadeOut: .87, cues: [[1.3,"switch"]] }),
  shot([-3.8,1.57,-7.21, -5.7,0.78,-7.86, 54], [-4.97,1.33,-8.21, -6.14,1,-9, 41], [
    tell("คืนถัดมาที่บ้าน คุณยังนึกถึงหน้าบันทึกที่หาไม่พบ"),
  ], { action: "home", fadeIn: 1, lead: 0.84, cues: [[1.5,"paper"]] }),
  shot([-5.77,1.44,-8.76, -6.14,0.98,-9, 38], [-5.93,1.31,-9, -6.14,0.98,-9, 38], [
    tell("03:33 น. สายเรียกเข้าจากห้อง 312"),
    say("เมย์ · ห้อง 312", "พี่คะ… คราวนี้นับหนูกับแม่ด้วยได้ไหม"),
  ], { action: "homeRing", lead: 1, danger: 0.83, cues: [[0,"phone"],[2.2,"phone"],[4.3,"switch"]], fadeOut: 1.1 }),
];
function loss(game) {
  const hit = game.lastCatch;
  const depleted = game.lossReason === "lives";
  const timeout = shot(clockStart, clockEnd, [
    tell(depleted ? "ทุกคนหมดชีวิตแล้ว… ไม่มีใครหนีออกจากหอพักได้" : "หมดเวลาแล้ว… เข็มนาฬิกาไม่เคยขยับเลย"),
  ], { lamp: 0.26, cues: [[0,"switch"],[1,"switch"],[2,"wrong"]], danger: 0.84 });
  let first = timeout;
  const layout=scareLayout(game,hit,game.ghost.type);
  if (layout) {
    const {lens}=layout;
    // The dialogue timing and ending remain unchanged. A deliberate
    // close-up follows the actual rig's head, even for the tall ghosts.
    first = shot(lens, [...lens.slice(0,6),50], [
      tell(depleted ? "มือเย็นจัดคว้าคุณไว้ ชีวิตสุดท้ายของทีมดับลง" : "มือเย็นจัดคว้าคุณไว้ เวลาที่เหลือหายไปในพริบตา"),
    ], { ...layout, floor:hit.floor, action:"caught", danger:1, cues:[[0,"caught"],[.62,"closet"]], fadeOut:1.15 });
  }
  return [first, shot(star, escape, [
    tell("โซ่คล้องกลับ ประตูหนีไฟล็อกอีกครั้ง"),
    say("เมย์ · ห้อง 312", "พรุ่งนี้… ตีสามสามสิบสาม ลองใหม่นะ"),
  ], { floor: 2, action: "locked", danger: 0.76, cues: [[0,"drawer"],[0.34,"wrong"],[3.1,"phone"]], fadeOut: 1.4 })];
}

// An optional bonus film AFTER the ordinary result, never an altered ending.
const postscript = [
  shot([15.37,1.70,2.84,14.13,1.17,4.75,50],[15.38,1.46,3.25,14.20,1.08,4.84,47],[
    tell("ภาพสุดท้ายที่กู้คืนมา · ชั้น 2 · ก่อนเกิดเหตุ"),
    say("เจ้าของหอ","คืนนี้ห้ามใครออกไป ไม่ต้องลงชื่อฉันในสมุดเวร"),
  ],{floor:2,action:"chainOwner",lead:.85,fadeIn:.75,cues:[[.6,"drawer"],[3.2,"switch"]],lamp:.42}),
  shot([13.48,1.21,4.06,14.2,1.01,4.97,40],[13.68,1.24,4.18,14.2,1.04,4.97,35],[
    tell("โซ่ถูกคล้องกับประตูดาวจากด้านใน ก่อนแม่กับเมย์จะมาถึง"),
    tell("ภาพนี้กับเทปยืนยันว่าใครเป็นผู้ปิดทางหนีไฟ"),
  ],{floor:2,action:"chainProof",lamp:.45,cues:[[.25,"drawer"]],fadeOut:1.0})
];
export const postscriptSequence=game=>postscriptAvailable(game)?postscript:[];

// The old camera track lives in a different coordinate system. These
// lenses stay in the new lobby, inside 312 and beside the star on 2F.
function dormSequence(game){
  // Follow the physical station metadata rather than the obsolete narrow-room
  // coordinates. Stay in the walkable approach when the room layout changes.
  const lens=(site,dist=0,y=1.48,fov=50)=>[
    site.stand.x+site.dx*dist,y,site.stand.z+site.dz*dist,site.x,1.16,site.z,fov
  ];
  const caseSite=dormSites[312],desk=lens(caseSite,.22,1.48,54),tape=lens(caseSite,-.16,1.36,46);
  const reportSite=dormSites["ล็อบบี้"];
  const exitSite=dormSites[({front:"ประตูหน้า",rear:"รั้วหลัง",fire:"หนีไฟ"})[game.dorm.exit]||"ประตูหน้า"];
  const lobby=[0,1.7,15,0,1.5,1,64],court=[-.6,1.58,10,-1,2.6,-3,68];
  if(!game.result)return [
    shot([.9,1.58,23,0,4.8,16,69],[0,1.64,20.5,0,2.9,16,67],[tell("พรุ่งนี้หอจะถูกรื้อ คืนนี้ครบสิบปีที่ไฟไหม้และนาฬิกาทั้งหอหยุดที่ 03:33 น.")],{floor:1,fadeIn:.7}),
    shot(lobby,court,[say("พยาบาลเวรดึก","รายงานบอกว่าทุกคนรอด แต่ฉันนับขาดไปสองคน เมย์กับแม่ของเธอ")],{floor:1}),
    shot(desk,tape,[say("พยาบาลเวรดึก","แม่ของเมย์เป็นแม่บ้านที่นี่ เทปที่เธอซ่อนไว้ในห้อง 312 อาจบอกได้ว่าทำไมสองคนนั้นถึงออกมาไม่ได้"),
      say("เมย์","พี่ช่วยเปิดไฟทีค่ะ กล้องถ่ายไว้ได้ว่าแม่ไปไหน")],{lamp:.66,cues:[[.3,"phone"],[5,"switch"]]}),
    shot(lens(reportSite,.1),lobby,[say("พยาบาลเวรดึก","ส่งเทปกับหลักฐานให้ฉันทางวิทยุในล็อบบี้ ก่อนไฟสำรองจะดับในอีก 18 นาที 33 วินาที")],{floor:1,fadeOut:.65})
  ];
  if(game.result!=="won"){
    const hit=game.lastCatch,layout=scareLayout(game,hit,game.ghost.type);
    const caught=layout?shot(layout.lens,[...layout.lens.slice(0,6),50],
      [tell(game.lossReason==="lives"?"ชีวิตสุดท้ายของทีมดับลงก่อนออกจากหอ":"เสียงฝีเท้าหยุดลงเมื่อไฟสำรองหมด")],
      {...layout,floor:hit.floor,action:"caught",danger:1,cues:[[0,"caught"],[.62,"closet"]],fadeOut:.8}):null;
    const aftermath=shot(tape,desk,game.dorm.done.includes("report")?
    [say("พยาบาลเวรดึก","ฉันได้รับเทปแล้ว ได้ยินฉันไหม ออกมาหรือยัง"),tell("ความจริงออกไปถึงข้างนอกแล้ว แต่ไม่มีเสียงใครตอบกลับมา")]:
    [tell(game.lossReason==="lives"?"ไม่มีใครเหลืออยู่ในหอเพื่อส่งเสียงของเมย์ออกไป":"ไฟสำรองดับลง ประตูหอล็อกอีกครั้ง"),say("เมย์","พรุ่งนี้เขาจะรื้อหอแล้ว ยังมีใครจำหนูกับแม่ได้ไหม")],{cues:[[0,"wrong"],[3,"phone"]],lamp:.45,fadeOut:1});
    return caught?[caught,aftermath]:[aftermath];
  }
  const all=game.notes.every(Boolean);
  return [
    shot(lens(exitSite,.15,1.58,58),lens(exitSite,-.12,1.52,51),
      [tell("ทางออกเปิดแล้ว หลักฐานที่รวบรวมได้ถูกส่งไปถึงพยาบาล"),tell("ผู้รอดชีวิตได้ออกมาจากหอก่อนประตูจะปิดอีกครั้ง")],
      {floor:exitSite.floor,action:"escape",cues:[[.1,"doorOpen"]],fadeIn:.4}),
    shot([18.7,1.6,12,22.92,1.7,12,52],[21.3,1.55,12,22.92,1.7,12,46],
      [tell("คืนนั้นแม่กลับมาหาเมย์ที่ประตูดาว แต่โซ่ที่เจ้าของหอสั่งให้ล่ามไว้ขวางทางหนี ทั้งคู่เสียชีวิตที่นี่"),
      say("พยาบาล","ฉันส่งเทปกับหลักฐานให้ตำรวจแล้ว เขาจะแก้รายงาน ใส่ชื่อเมย์กับแม่กลับเข้าไป")],{floor:2,lamp:.63,cues:[[0,"bell"]]}),
    shot(tape,desk,all?[say("เมย์","ได้ยินแล้วใช่ไหมคะว่าแม่กลับมาหาหนู"),say("แม่","กลับบ้านกันเถอะลูก"),
      tell("เมื่ออ่านบันทึกครบทั้งห้าหน้า นาฬิกาเดินต่อเป็นครั้งแรกในรอบสิบปี")]:
      [tell("คุณหนีออกมาได้พร้อมความจริง แต่ยังมีบันทึกบางหน้าหลงเหลืออยู่ในหอ"),say("เมย์","พี่เจอบันทึกของหนูครบหรือยังคะ")],
      {lamp:.5,cues:[[.3,all?"switch":"phone"]],fadeOut:1.1})
  ];
}

export function sequence(game) {
  if(game.dorm)return dormSequence(game);
  if (!game.result) return intro;
  if (game.result === "lost") return loss(game);
  return game.notes.filter(Boolean).length === notes.length ? good : normal;
}

export const smooth = t => t * t * (3 - 2 * t);
const ramp = t => smooth(Math.min(1, Math.max(0, t)));
export function director(shots, sound) {
  let index = 0, elapsed = 0, nextCue = 0;
  return function advance(dt) {
    elapsed += dt;
    while (index < shots.length) {
      const take = shots[index];
      const { duration, from, to, fadeIn, fadeOut, captions, cues } = take;
      while (nextCue < cues.length && elapsed >= cues[nextCue][0]) sound(cues[nextCue++][1]);
      if (elapsed < duration) {
        const progress = ramp(elapsed / duration);
        const lens = from.map((v, i) => v + (to[i] - v) * progress);
        const fade = Math.max(fadeIn ? ramp(1 - elapsed / fadeIn) : 0, fadeOut ? ramp(1 - (duration - elapsed) / fadeOut) : 0);
        return { ...take, elapsed, progress, lens, fade,
          line: captions.find(c => elapsed >= c.start && elapsed < c.end)?.line };
      }
      elapsed -= duration;
      index++;
      nextCue = 0;
    }
    return null;
  };
}
