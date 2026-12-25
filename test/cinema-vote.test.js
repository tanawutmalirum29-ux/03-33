import test from "node:test";
import assert from "node:assert/strict";
import { createFilmVotes, filmId } from "../src/cinema-vote.js";

test("all connected players including the host and a player ghost must vote independently", () => {
  const id = filmId(12, "");
  const votes = createFilmVotes(id, [0, 1, 2, 4]);
  assert.deepEqual(votes.snapshot(), { id, voted: [], total: 4 });
  assert.equal(votes.cast(4, id), true);
  assert.equal(votes.cast(0, id), true);
  assert.equal(votes.cast(4, id), false);
  assert.equal(votes.cast(3, id), false);
  assert.equal(votes.unanimous(), false);
  assert.equal(votes.cast(1, id), true);
  assert.equal(votes.unanimous(), false);
  assert.equal(votes.cast(2, id), true);
  assert.deepEqual(votes.snapshot(), { id, voted: [0, 1, 2, 4], total: 4 });
  assert.equal(votes.unanimous(), true);
});

test("disconnect removes a member and their vote and releases only when the remaining team is unanimous", () => {
  const id = filmId(5, "lost");
  const votes = createFilmVotes(id, [0, 1, 2, 3]);
  votes.cast(0, id);
  votes.cast(1, id);
  assert.equal(votes.members([0, 2, 3]), true);
  assert.deepEqual(votes.snapshot(), { id, voted: [0], total: 3 });
  assert.equal(votes.cast(1,id), false);
  votes.cast(2,id);
  assert.equal(votes.unanimous(), false);
  assert.equal(votes.members([0,2]), true);
  assert.equal(votes.unanimous(), true);
  assert.equal(votes.members([0,2]), false);
});

test("ending and rematch cannot reuse a vote from an earlier film", () => {
  const intro = filmId(6, "");
  const ending = filmId(6, "won");
  const replay = filmId(7, "");
  assert.notEqual(intro, ending);
  assert.notEqual(intro, replay);
  const votes = createFilmVotes(ending, [0, 1]);
  assert.equal(votes.cast(1,intro), false);
  assert.equal(votes.cast(0,replay), false);
  assert.equal(votes.cast(1,ending), true);
  assert.equal(votes.unanimous(), false);
  assert.equal(votes.cast(0,ending), true);
  assert.equal(votes.unanimous(), true);
});

test("single remaining host can skip their cinematic, no empty room automatically passes", () => {
  const id = filmId(1,"lost");
  const votes = createFilmVotes(id, [0,1]);
  votes.members([0]);
  assert.equal(votes.unanimous(), false);
  assert.equal(votes.cast(0,id), true);
  assert.equal(votes.unanimous(), true);
  votes.members([]);
  assert.equal(votes.unanimous(), false);
});
