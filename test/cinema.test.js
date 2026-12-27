import { beginAttack, attackYaw } from "../src/ghost-combat.js";
import test from "node:test";
import assert from "node:assert/strict";
import { sequence, director } from "../src/cinema.js";
import { newGame, RULES, step } from "../src/game.js";
import { beats, captionQueue, chapters, discoveries, notes, readingTime, say, stages, storyEvents, tell } from "../src/narration.js";

const duration = shots => shots.reduce((t, s) => t + s.duration, 0);
const actions = g => sequence(g).map(s => s.action);
function won(pages) {
  const g = newGame();
  g.result = "won";
  g.notes.fill(true, 0, pages);
  return g;
}
function loss(caught) {
  const g = newGame();
  if (caught) {
    Object.assign(g.ghost, { active: true, floor:3, victim: "0", windup: RULES.windup, x: .1, z: 2 });
    g.ghost.yaw=attackYaw(g.ghost,g.players[0]);assert(beginAttack(g.ghost));g.ghost.attack.remaining=.01;
    g.players[0].lives=1;
    g.seconds = 17;
  } else g.seconds = .01;
  step(g, {}, .02);
  assert.equal(g.result, "lost");
  return g;
}

test("intro travels outside to inside, rings before May speaks and ends in darkness within one minute", () => {
  const shots = sequence(newGame());
  assert(duration(shots) >= 30 && duration(shots) <= 60);
  assert.equal(shots[0].action, "outside");
  assert.equal(shots[1].action, "stairs");
  assert.equal(shots.at(-1).action, "blackout");
  const ring = shots.findIndex(s => s.cues.some(([, sound]) => sound === "phone"));
  const may = shots.findIndex(s => s.captions.some(c => c.line.speaker?.startsWith("เมย์")));
  assert(ring >= 0 && may > ring);
  const advance = director(shots, () => {});
  assert(advance(duration(shots)-.01).fade > .99);
  assert.equal(advance(.02), null);
});

test("the real last-heart defeat selects a different reconstruction from a timeout", () => {
  const caught = loss(true), timeout = loss(false);
  assert.deepEqual(actions(caught), ["caught", "locked"]);
  assert.equal(caught.lastCatch.z, 1.42);
  assert(!actions(timeout).includes("caught"));
  assert(!timeout.lastCatch);
  assert.equal(actions(timeout).at(-1), "locked");
});

test("only five pages release both figures and restart the clock", () => {
  for (let i = 0; i < notes.length; i++) {
    assert(actions(won(i)).includes("homeRing"));
    assert(!actions(won(i)).includes("tick"));
  }
  assert.deepEqual(actions(won(5)).slice(-4), ["memory","together","release","tick"]);
});

test("every shot moves, has non-overlapping readable text and plays each sound just once across slow frames", () => {
  for (const game of [newGame(), won(5), won(0), loss(true), loss(false)]) {
    const before = structuredClone(game);
    const shots = sequence(game);
    for (const shot of shots) {
      assert.notDeepEqual(shot.from, shot.to);
      assert.equal(shot.from.length, 7);
      assert.equal(shot.to.length, 7);
      let previous = 0;
      for (const {start,end,line} of shot.captions) {
        assert(start >= previous && end <= shot.duration);
        assert(end-start >= readingTime(line)-1e-6);
        previous = end;
      }
      for (const [time] of shot.cues) assert(time < shot.duration);
    }
    const heard = [], play = director(shots, name => heard.push(name));
    for (let t=0; t<duration(shots)+1; t+=.213) {
      const frame = play(.213);
      if (frame) assert(frame.lens.every(Number.isFinite));
    }
    assert.deepEqual(heard, shots.flatMap(s => s.cues.map(c => c[1])));
    assert.deepEqual(game, before);
    // A new director has no shared playhead or pending cues.
    assert.deepEqual(director(shots, () => {})(0).lens, shots[0].from);
  }
});

test("simultaneous co-op discoveries precede their chapter, with no duplicate entries on the next snapshot", () => {
  const g = newGame();
  const prev = {stage:"evidence", proofs:g.found.slice(), notes:g.notes.slice()};
  g.notes[0] = g.notes[4] = true;
  g.found.fill(true);
  g.stage = "fax";
  const lines = storyEvents(g,prev);
  assert.deepEqual(lines.map(l => l.text), [notes[0],notes[4],...discoveries.map(l=>l.text),beats.fax[0].text]);
  assert.deepEqual(storyEvents(g,{stage:g.stage, proofs:g.found, notes:g.notes}), []);
  stages.forEach((id, i) => beats[id].forEach(l => assert(chapters[i][1].includes(l.text))));
});

test("one Thai line stays until its own deadline, then clears completely on reset", () => {
  const q = captionQueue();
  const a = tell("เสียงกริ่งดังขึ้น"), b = say("เมย์",notes[1]);
  assert(readingTime(b) > readingTime(a));
  q.add(a,b);
  assert.equal(q.advance(0),a);
  assert.equal(q.advance(readingTime(a)-.02),a);
  assert.equal(q.advance(.03),b);
  assert.equal(q.advance(0),b);
  q.clear();
  assert.equal(q.advance(0),null);
});

test("eliminating the last team life has its own loss narration even with time remaining", () => {
  const g = newGame();
  g.result = "lost";
  g.lossReason = "lives";
  g.seconds = 320;
  g.lastCatch = { x:0,z:-5,floor:3,gx:0.2,gz:-5.7 };
  const first = sequence(g)[0];
  assert.equal(first.action,"caught");
  assert.match(first.captions[0].line.text,/ชีวิตสุดท้ายของทีม/);
  delete g.lastCatch;
  assert.match(sequence(g)[0].captions[0].line.text,/ทุกคนหมดชีวิต/);
});
