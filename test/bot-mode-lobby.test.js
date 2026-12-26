import test from "node:test";
import assert from "node:assert/strict";
import {addBot,chooseBotMode,chooseRole,createRoom,effectiveBotMode,hasRealSurvivor,syncMembers} from "../src/room.js";
import {newGame} from "../src/game.js";
test("new room always uses independent bots even after adding seats",()=>{
 const r=createRoom();assert.equal(r.botMode,"free");addBot(r);assert.equal(r.botMode,"free");
 for(const mode of ["assistant","free","untrusted"]){assert(!chooseBotMode(r,mode));assert.equal(r.botMode,"free");}
});
test("role changes, joins or departures never restore assistant settings",()=>{
 const r=createRoom();addBot(r);syncMembers(r,[1]);assert.equal(r.botMode,"free");
 chooseRole(r,0,"ghost");assert.equal(r.botMode,"free");syncMembers(r,[]);assert(!hasRealSurvivor(r));
 assert.equal(r.botMode,"free");syncMembers(r,[2]);assert.equal(r.botMode,"free");
 chooseRole(r,0,"human");assert.equal(r.botMode,"free");
});
test("old rooms and game constructor explicitly normalize assistant preference",()=>{
 const r=createRoom();delete r.botMode;delete r.botModePreference;
 assert.equal(effectiveBotMode(r),"free");addBot(r);r.botMode="assistant";r.botModePreference="assistant";
 syncMembers(r,[]);assert.equal(r.botMode,"free");assert.equal(r.botModePreference,"free");
 const g=newGame(r.slots,{...r,botMode:"assistant"});assert.equal(g.botMode,"free");
});
