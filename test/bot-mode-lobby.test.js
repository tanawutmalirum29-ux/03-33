import test from "node:test";
import assert from "node:assert/strict";
import {addBot,chooseBotMode,chooseRole,createRoom,effectiveBotMode,hasRealSurvivor,syncMembers} from "../src/room.js";

test("assistant is default with real survivors, shared difficulty unchanged",()=>{
  const room=createRoom("hard");
  assert.equal(room.botMode,"assistant");
  assert(hasRealSurvivor(room));
  assert(!chooseBotMode(room,"free"),"mode hidden before adding humans");
  addBot(room);
  assert.equal(room.botMode,"assistant");
  assert(chooseBotMode(room,"free"));
  assert.equal(room.botMode,"free");
  assert.equal(room.difficulty,"hard");
  assert(chooseBotMode(room,"assistant"));
  assert(!chooseBotMode(room,"untrusted"));
  assert.equal(room.botMode,"assistant");
});
test("sole real ghost forces autonomous play, joining survivor restores helper, ghost relinquishing role reuses preference",()=>{
  const room=createRoom("easy");
  addBot(room);
  chooseBotMode(room,"assistant");
  chooseRole(room,0,"ghost");
  assert(!hasRealSurvivor(room));
  assert.equal(room.botMode,"free");
  assert.equal(room.botModePreference,"assistant");
  assert(!chooseBotMode(room,"assistant"));
  syncMembers(room,[1]);
  assert(hasRealSurvivor(room));
  assert.equal(room.botMode,"assistant");
  chooseBotMode(room,"free");
  syncMembers(room,[]);
  assert.equal(room.botMode,"free");
  chooseRole(room,0,"human");
  assert.equal(room.botMode,"free");
  assert.equal(room.difficulty,"easy");
});
test("helper mode adapts to losing the last real survivor before round start",()=>{
  const room=createRoom();
  addBot(room); chooseRole(room,0,"ghost");
  syncMembers(room,[1]); assert.equal(room.botMode,"assistant");
  syncMembers(room,[]);assert.equal(room.botMode,"free");
  syncMembers(room,[2]);assert.equal(room.botMode,"assistant");
});
test("old snapshots use defaults safely and explicit mode snapshots retain chosen behavior",()=>{
  const room=createRoom();
  delete room.botMode;delete room.botModePreference;
  assert.equal(effectiveBotMode(room),"assistant");
  chooseRole(room,0,"ghost");
  assert.equal(room.botMode,"free");
  chooseRole(room,0,"human");
  assert.equal(room.botMode,"assistant");
  delete room.botModePreference;room.botMode="free";
  addBot(room);
  assert.equal(room.botModePreference,"free");
  assert.equal(room.botMode,"free");
});
