import test from "node:test";
import assert from "node:assert/strict";
import { wheelChoice } from "../src/team-ui.js";
import { compactMission } from "../src/hud-mission.js";
import { mission } from "../src/story.js";
import { newGame } from "../src/game.js";
test("radial options use short displacement from press origin, not center-screen coordinates",()=>{
 const bounds={left:100,top:100,width:200,height:200};
 const options=[["danger",{left:160,top:110,width:80,height:32}],["item",{left:102,top:215,width:80,height:32}],["rally",{left:218,top:215,width:80,height:32}]];
 for(const scale of [1,2,5]){
   assert.equal(wheelChoice(0,-18*scale,bounds,options),"danger");
   assert.equal(wheelChoice(-18*scale,9*scale,bounds,options),"item");
   assert.equal(wheelChoice(18*scale,9*scale,bounds,options),"rally");
 }
 assert.equal(wheelChoice(0,0,bounds,options),null);
 assert.equal(wheelChoice(5,7,bounds,options),null);
 // Rotated display: the rendered guide determines the actual screen angles.
 const rotated=[["danger",{left:260,top:184,width:32,height:32}],["item",{left:154,top:124,width:32,height:32}],["rally",{left:154,top:244,width:32,height:32}]];
 assert.equal(wheelChoice(18,0,bounds,rotated),"danger");
 assert.equal(wheelChoice(-12,-18,bounds,rotated),"item");
 assert.equal(wheelChoice(-12,18,bounds,rotated),"rally");
});
test("HUD concise while journal keeps full clue information and room",()=>{
 const game=newGame([0],{investigation:true}),p=game.players[0];game.stage="bells";game.installed=2;
 const task=mission(game,p),short=compactMission(game,p,task);
 assert(short.title.includes("เบาะแส"));assert(short.hint.includes("301"));assert(short.hint.length<task.hint.length);
});
