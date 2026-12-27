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

test("clue progress counts documents read instead of numbering the next target",()=>{
 const game=newGame([0,1],{investigation:true}),p=game.players[0];
 game.stage="bells";
 assert.equal(compactMission(game,p,mission(game,p)).title,"เบาะแส 0/3");
 game.investigation.progress.bells=2;
 const short=compactMission(game,p,mission(game,p));
 assert.equal(short.title,"เบาะแส 2/3");assert(short.hint.includes("204"));
 game.drops.push({floor:2,x:0,z:-5,item:{id:99,type:"key"}});
 const recovered=compactMission(game,p,mission(game,p));
 assert(recovered.title.includes("กุญแจ")&&recovered.title.includes("ตกอยู่"));
 assert(recovered.hint.includes("ชั้น 2"));
});

test("HUD attributes the extra battery expense only to the active aiming player",async()=>{
 const {beamStatus}=await import("../src/hud-mission.js");
 const g=newGame([0,1,2],{ghostSlot:2}),a=g.players[0],b=g.players[1];
 Object.assign(g.ghost,{x:0,z:-9,floor:3,active:true,delay:0,frozen:true});
 Object.assign(a,{x:0,z:-6,floor:3,yaw:0,pitch:0,light:false});
 Object.assign(b,{x:0,z:-7,floor:3,yaw:0,pitch:0,light:true});
 assert.equal(beamStatus(g,a),"เพื่อนหยุดผีด้วยไฟฉาย");
 assert.equal(beamStatus(g,b),"ไฟฉายคุณหยุดผี · แบต 8.33/วิ");
 assert.equal(beamStatus(g,g.ghost,true),"ถูกไฟฉายหยุด");
 a.light=true;assert.equal(beamStatus(g,a),"ไฟฉายคุณหยุดผี · แบต 8.33/วิ");
 b.light=false;a.light=false;assert.equal(beamStatus(g,a),"ผีถูกไฟฉายหยุด");
 g.ghost.frozen=false;assert.equal(beamStatus(g,a),"");
});
