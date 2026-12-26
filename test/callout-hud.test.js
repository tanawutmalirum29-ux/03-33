import test from "node:test";
import assert from "node:assert/strict";
import { wheelChoice } from "../src/team-ui.js";
import { compactMission } from "../src/hud-mission.js";
import { mission } from "../src/story.js";
import { newGame } from "../src/game.js";
test("radial options select by measured screen position; center/outside cancel",()=>{
 const bounds={left:100,top:100,width:200,height:200};
 const options=[["danger",{left:160,top:110,width:80,height:32}],["item",{left:102,top:215,width:80,height:32}],["rally",{left:218,top:215,width:80,height:32}]];
 assert.equal(wheelChoice(200,125,bounds,options),"danger");
 assert.equal(wheelChoice(142,230,bounds,options),"item");
 assert.equal(wheelChoice(256,232,bounds,options),"rally");
 assert.equal(wheelChoice(200,200,bounds,options),null);
 assert.equal(wheelChoice(20,20,bounds,options),null);
});
test("HUD concise while journal keeps full clue information and room",()=>{
 const game=newGame([0],{investigation:true}),p=game.players[0];game.stage="bells";game.installed=2;
 const task=mission(game,p),short=compactMission(game,p,task);
 assert(short.title.includes("เบาะแส"));assert(short.hint.includes("301"));assert(short.hint.length<task.hint.length);
});
