import test from "node:test";
import assert from "node:assert/strict";
import { newGame } from "../src/game.js";
import { useRoomDoor } from "../src/room-door.js";
import { FEAR_RULES, ambientPool, fearConditions, initialFear, advanceFear, fearPresentation } from "../src/fear.js";
const alone={eligible:true,lit:false,companion:false},safe={...alone,lit:true};
test("fear's real light pools share the visible ceiling circuit, dark bedrooms and cross-floor lighting",()=>{
 const game=newGame([0]);
 const p=game.players[0];
 Object.assign(p,{x:0,z:-5.5,floor:3,light:false});
 assert(ambientPool(game,p)<FEAR_RULES.litPool);
 game.installed=1;assert(ambientPool(game,p)>FEAR_RULES.litPool);
 p.floor=2;assert(ambientPool(game,p)<FEAR_RULES.litPool);
 game.installed=2;assert(ambientPool(game,p)>FEAR_RULES.litPool);
 Object.assign(p,{x:-4,z:-9});assert(ambientPool(game,p)<FEAR_RULES.litPool);
 Object.assign(p,{x:7.1,z:3.5,floor:3});assert(ambientPool(game,p)>FEAR_RULES.litPool);
 Object.assign(p,{x:0,z:7,floor:3});assert.equal(ambientPool(game,p),0);
});
test("actual battery and Blackout decide torch light regardless of blind or third-person camera appearance",()=>{
 const game=newGame([0],{careers:{0:"blind"},ghostType:"blackout"});
 const p=game.players[0];Object.assign(p,{x:-4,z:-9,floor:3,light:false});
 assert(!fearConditions(game,0).lit);
 assert(fearConditions(game,0,{light:true}).lit);
 p.light=true;const torch=p.items.find(i=>i.type==="light");torch.battery=0;
 assert(!fearConditions(game,0,{light:true}).lit);torch.battery=100;
 Object.assign(game.ghost,{x:-4,z:-8,floor:3,power:3,active:true});
 assert(!fearConditions(game,0,{light:true}).lit);
 game.ghost.power=0;assert(fearConditions(game,0).lit);
});
test("only actually nearby, visible teammates soothe fear; closed door, other floor, hidden and eliminated do not",()=>{
 const game=newGame([0,1]),p=game.players[0],q=game.players[1];
 Object.assign(p,{x:-2.5,z:-9,floor:3,yaw:-Math.PI/2,pitch:0});
 Object.assign(q,{x:-1.3,z:-9,floor:3});
 assert(fearConditions(game,0).companion);
 assert(useRoomDoor(game,p));assert(!fearConditions(game,0).companion);assert(useRoomDoor(game,p));
 q.floor=2;assert(!fearConditions(game,0).companion);
 q.floor=3;q.hidden=301;assert(!fearConditions(game,0).companion);
 q.hidden=0;q.eliminated=true;assert(!fearConditions(game,0).companion);
 q.eliminated=false;q.camera=0;assert(!fearConditions(game,0).companion);
 p.camera=0;assert(!fearConditions(game,0).eligible);
});
test("fear grows only after eight continuous dark seconds, issues limited breaths, and recovers in light or with teammates",()=>{
 let state=initialFear();
 for(let i=0;i<80;i++)state=advanceFear(state,.1,alone);
 assert(state.level<1e-6);assert(!state.breath);
 let cues=0;
 for(let i=0;i<250;i++){state=advanceFear(state,.1,alone);if(state.breath)cues++;}
 assert(state.level>=.99);assert(cues>=3&&cues<=4);assert(state.breathWait>=0);
 const lit=advanceFear(state,.1,safe);assert(lit.level<state.level);assert.equal(lit.caption,0);assert(!lit.breath);
 state=advanceFear(lit,6,{...alone,companion:true});assert(state.level<.001);assert.equal(state.alone,0);
 const again=advanceFear(state,4,alone);assert.equal(again.level,0);
});
test("reduced effects keep readable cue but no shade or breath; pause, camera, hiding and fresh round do not leak cues",()=>{
 const state={alone:19,level:.8,breathWait:4,caption:1,breath:true};
 const normal=fearPresentation(state,false,true);assert(normal.opacity>0);assert(normal.breath);assert(normal.caption.includes("หายใจ"));
 const reduced=fearPresentation(state,true,true);assert.equal(reduced.opacity,0);assert(!reduced.breath);assert.equal(reduced.caption,normal.caption);
 assert.deepEqual(fearPresentation(state,false,false),{opacity:0,caption:"",breath:false});
 const paused=advanceFear(state,20,alone,{paused:true});assert.equal(paused.level,state.level);assert.equal(paused.caption,0);assert(!paused.breath);
 const hidden=advanceFear(state,1,alone,{suppress:true});assert.deepEqual(hidden,{...initialFear(),breath:false});
});
test("local fear calculation cannot mutate shared world, AI noises, timer, battery or private events",()=>{
 const game=newGame([0,1]);const original=structuredClone(game);
 let s=initialFear();
 for(let i=0;i<500;i++){s=advanceFear(s,.1,fearConditions(game,0));fearPresentation(s);}
 assert.deepEqual(game,original);assert.equal(game.ghost.noises.length,0);
});
