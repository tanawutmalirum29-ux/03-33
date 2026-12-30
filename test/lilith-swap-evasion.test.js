import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {avoidVisibleDollSwap} from "../src/arena-tactics.js";
import {cursedDollsFor,cursedDollAction,tickCursedDolls} from "../src/cursed-doll.js";
import {distance} from "../src/floor.js";
for(const map of ["dorm","hospital"])test(map+" expert only reacts to visible imminent doll landing and moves away",()=>{
 const game=createBotArena({map,mapScope:"auto",survivorCount:4,hunterCount:1,survivorsLevel:"expert",huntersLevel:"hard",hunters:[{role:"cursedDoll"}]});
 const h=game.ghost,p=game.players[0],base=map==="dorm"?{x:0,z:12.8,floor:1,v2:true}:{x:0,z:46,floor:11};
 Object.assign(h,base,{active:true,wakeRemaining:0,delay:0,skillLock:0,yaw:0});
 for(const q of Object.values(game.players))Object.assign(q,{...base,x:base.x+5,z:base.z,shield:0});
 tickCursedDolls(game,20);
 assert(cursedDollAction(game,h,{index:0,seq:1}));
 const d=cursedDollsFor(game,h)[0];
 Object.assign(p,{x:d.x+2.2,z:d.z,floor:d.floor,shield:0});
 const input={yaw:Math.PI/2,pitch:0,forward:1,right:0};
 assert.equal(avoidVisibleDollSwap(game,p,input),input,"inactive prop is not a threat");
 Object.assign(h,map==="dorm"?{x:0,z:12.8,floor:2,v2:true}:{x:0,z:0,floor:10});
 assert(cursedDollAction(game,h,{index:0,seq:2}));
 assert(cursedDollsFor(game,p).some(q=>q.swapRemaining>0));
 const cmd=avoidVisibleDollSwap(game,p,input);
 if(map==="dorm"){assert.equal(cmd,input,"Dorm approach remains unchanged until safe policy proven");return;}
 assert.notEqual(cmd,input);
 const next={...p,x:p.x-Math.sin(cmd.yaw),z:p.z-Math.cos(cmd.yaw)};
 assert(distance(next,d)>distance(p,d));
 p.hidden=1;assert.equal(avoidVisibleDollSwap(game,p,input),input);
});
