import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {chaseAt,DROP_SECONDS} from "../src/chase-plan.js";
import {dropPallet,tickRomanWalls,botBreakVisiblePallet,ROMAN_WALL} from "../src/roman-wall.js";
import {ghostCanSee} from "../src/hearing.js";
import {clear} from "../src/floor.js";
function fixture(){
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"doll",minorPerks:["swiftBreak","windowSeal"]}]});
 const h=game.ghost,p=game.players[0];
 Object.assign(h,{x:6,z:6,floor:1,active:true,delay:0,stun:0,wakeRemaining:0,skillLock:0});
 for(const q of Object.values(game.players))if(q!==p)Object.assign(q,{floor:2,bot:false});
 const w=chaseAt(game,1).pallets.find(q=>q.code==="P02");
 Object.assign(p,{floor:1,x:w.x+w.landing,z:w.z,yaw:Math.PI/2,shield:0,bot:false});
 assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 Object.assign(h,{x:9.5,z:4.725,yaw:0});Object.assign(p,{x:11.6,z:6.49});
 assert(ghostCanSee(h,p,game));return {game,h,p,w};
}
test("Hard Evelyn approaches a legal visible P02 face then breaks the actual dropped pallet with normal duration",()=>{
 const {game,h,p,w}=fixture(),plan=botBreakVisiblePallet(game,h,[p]);
 assert(plan?.approach);assert.equal(h.breakWall,undefined);assert(clear(plan.approach.x,plan.approach.z,1,true,true,game));
 let started=false;
 for(let i=0;i<240&&!game.pallets[w.id]?.broken;i++){
  advanceRound(game,{},.025);
  if(h.breakWall&&!started){started=true;assert.equal(h.breakWall.id,w.id);assert.equal(h.breakWall.duration,ROMAN_WALL.breakTime*.92);}
 }
 assert(started,"real interaction began");assert(game.pallets[w.id].broken,"real pallet was destroyed");
});
test("no visible opponent across a real dropped pallet means no suggested break or approach",()=>{
 const {game,h,p}=fixture();assert.equal(botBreakVisiblePallet(game,h,[]),false);
 Object.assign(p,{x:8.5,z:5.6});assert.equal(botBreakVisiblePallet(game,h,[p]),false);
});

test("Normal Standard Dorm Warden escapes the reproduced visible P02 corner using the real board break",()=>{
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal",hunters:[{role:"warden",perk:"hearing"}]});
 const h=game.ghost,p=game.players[3];
 Object.assign(h,{x:6,z:6,floor:1,active:true,delay:0,stun:0,wakeRemaining:0,skillLock:0});
 for(const q of Object.values(game.players))if(q!==p)Object.assign(q,{floor:3,bot:false});
 const w=chaseAt(game,1).pallets.find(q=>q.code==="P02");
 Object.assign(p,{floor:1,x:w.x+w.landing,z:w.z,yaw:Math.PI/2,shield:0,bot:false});
 assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 Object.assign(h,{x:9.3167907596276,z:5,yaw:Math.PI/2});
 Object.assign(p,{x:14.129414192585605,z:6.541450483827405});
 assert(ghostCanSee(h,p,game));
 assert.equal(h.breakWall,undefined);
 let started=false;
 for(let i=0;i<320&&!game.pallets[w.id]?.broken;i++){advanceRound(game,{},.025);if(h.breakWall&&!started){started=true;assert.equal(h.breakWall.duration,ROMAN_WALL.breakTime);}}
 assert(started);
 assert(game.pallets[w.id].broken);
});
