import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {actionAt,interact} from "../src/story.js";
import {exit} from "../src/floor.js";
test("hospital preview does not enable dorm minigames or minimum win gate",()=>{
 const g=newGame([0],{map:"dorm",investigation:true,questEnabled:true});
 assert.equal(g.questEnabled,undefined);
 assert.equal(g.elapsedPlay,undefined);
 assert.equal(g.hospital,undefined);
 assert.equal(stateFor(g,0).questView,undefined);
 const p=g.players[0];Object.assign(p,exit,{floor:2,yaw:0});g.stage="exit";
 assert.equal(actionAt(g,p)?.kind,"escape");
 interact(g,p,true);
 assert.equal(g.result,"won");
});
test("ordinary dorm timing and five-second hunter start remain unchanged",()=>{
 const g=newGame([0],{map:"dorm",investigation:true,questEnabled:true});
 const origin={x:g.ghost.x,z:g.ghost.z,floor:g.ghost.floor};
 assert.equal(g.seconds,753);assert.equal(g.ghost.active,false);
 step(g,{},4.9);
 assert.equal(g.ghost.active,false);
 assert.deepEqual({x:g.ghost.x,z:g.ghost.z,floor:g.ghost.floor},origin);
 step(g,{},.1);assert.equal(g.ghost.active,true);
 assert.equal(g.elapsedPlay,undefined);
});
