import test from "node:test";
import assert from "node:assert/strict";
import { normalizeName, limitNameLength, displayName, canShowNameTag } from "../src/player-name.js";
import { createRoom, syncMembers, chooseName, chooseRole } from "../src/room.js";
import { newGame, stateFor } from "../src/game.js";

test("names accept Thai, spaces and Unicode, reject nonstrings/control chars and cap length",()=>{
  assert.equal(normalizeName("  วุฒิ   สาม  "),"วุฒิ สาม");
  assert.equal(normalizeName("A\u202eB\nC"),"A B C");
  assert.equal(normalizeName({name:"wrong"}),"");
  assert.equal(normalizeName("x".repeat(10000)),"x".repeat(6));
  assert.equal(displayName("",2),"ผู้เล่น 3");
  assert.equal(displayName("",9),"ผู้เล่น10");
  assert.equal(normalizeName("🙂".repeat(20)),"🙂".repeat(6));
  assert.equal(normalizeName("ก้".repeat(12)),"ก้".repeat(6));
  assert.equal(limitNameLength("a b c d e f"),"a b c ");
  const r=createRoom("normal","x".repeat(25),"dorm");syncMembers(r,[1]);chooseName(r,1,"🙂".repeat(24));
  assert.equal(r.names[0],"x".repeat(6));assert.equal(r.names[1],"🙂".repeat(6));
});

test("host owns names by slot, renames propagate to snapshots, rematch keeps names and reused slots reset",()=>{
  const r=createRoom("normal","วุฒิ");
  syncMembers(r,[1,3]);
  assert.equal(r.names[0],"วุฒิ");assert.equal(r.names[1],"ผู้เล่น 2");
  assert(!chooseName(r,2,"spoof"));assert(!chooseName(r,1,{}));
  chooseName(r,1,"น้อง");chooseName(r,3,"เพื่อน");chooseRole(r,3,"ghost");
  let g=newGame(r.slots,r);
  assert.equal(g.players[0].name,"วุฒิ");assert.equal(g.players[1].name,"น้อง");
  assert.equal(g.players[3],undefined);assert.equal(g.ghost.name,undefined);
  assert.equal(JSON.parse(JSON.stringify(stateFor(g,1))).players[0].name,"วุฒิ");
  g=newGame(r.slots,r);assert.equal(g.players[1].name,"น้อง");
  syncMembers(r,[3]);syncMembers(r,[1,3]);assert.equal(r.names[1],"ผู้เล่น 2");
});

test("head label only appears for a visible same-floor human teammate; no ghost or hidden target labels",()=>{
  const r=createRoom();syncMembers(r,[1,2]);chooseRole(r,2,"ghost");
  const g=newGame(r.slots,r);
  assert(canShowNameTag(g,0,1,true,true));
  assert(!canShowNameTag(g,2,0,true,true));
  assert(!canShowNameTag(g,0,2,true,true));
  assert(!canShowNameTag(g,0,0,true,true));
  assert(!canShowNameTag(g,0,1,false,true));
  assert(!canShowNameTag(g,0,1,true,false));
  assert(!canShowNameTag(g,0,1,true,true,true));
  g.players[1].floor=2;assert(!canShowNameTag(g,0,1,true,true));
  g.players[1].floor=3;g.players[1].hidden=301;
  assert(!canShowNameTag(g,0,1,true,true));
  g.players[1].hidden=0;g.players[0].hidden=307;
  assert(!canShowNameTag(g,0,1,true,true));
});

test("blind survivor never sees teammate labels, even nearby",()=>{
  const game=newGame([0,1],{careers:{0:"blind"}});
  assert.equal(game.players[0].job,"blind");
  assert(!canShowNameTag(game,0,1,true,true));
  assert(canShowNameTag(game,1,0,true,true));
});
