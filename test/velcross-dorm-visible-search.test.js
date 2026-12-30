import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {dormVelcrossVisibleSearch} from "../src/dorm-ai.js";
import {ghostCanSee,hunterVisible} from "../src/hearing.js";
import {sight} from "../src/floor.js";
function setup(level="expert"){
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:level,hunters:[{role:"velcross"}]});
 const g=game.ghost,p=game.players[0];
 Object.assign(g,{x:8,z:-15.5,floor:1,yaw:Math.PI/2});
 Object.assign(p,{x:15,z:-15.5,floor:1,hidden:0,shield:0});
 return {game,g,p};
}
test("expert walks to a real visible Dorm silhouette beyond combat sight without expanding combat vision",()=>{
 const {game,g,p}=setup();assert(sight(g,p,game)&&hunterVisible(g,p,game));assert(!ghostCanSee(g,p,game));
 const q=dormVelcrossVisibleSearch(game,g,[[0,p]]);assert(q);assert.deepEqual([q.x,q.z,q.floor],[15,-15.5,1]);
 assert(!ghostCanSee(g,p,game));p.x+=1;assert.equal(q.x,15,"last seen point is not live tracking");
});
test("hidden, behind, other floor, different world, downed and far targets do not create search points",()=>{
 for(const kind of ["hidden","behind","floor","world","downed","far"]){
  const {game,g,p}=setup();
  if(kind==="hidden")p.hidden=1;if(kind==="behind")g.yaw=-Math.PI/2;
  if(kind==="floor")p.floor=2;if(kind==="world")p.worldId=1;
  if(kind==="downed")p.downed={remaining:20};if(kind==="far")p.x=19;
  assert.equal(dormVelcrossVisibleSearch(game,g,[[0,p]]),null,kind);
 }
});
test("work-phase search has tiered attention but does not alter combat sight",()=>{
 const a=setup("easy");assert.equal(dormVelcrossVisibleSearch(a.game,a.g,[[0,a.p]]),null);
 const normal=setup("normal");assert.equal(dormVelcrossVisibleSearch(normal.game,normal.g,[[0,normal.p]]),null);
 for(const level of ["hard","expert"]){
  const b=setup(level);assert(dormVelcrossVisibleSearch(b.game,b.g,[[0,b.p]]));assert(!ghostCanSee(b.g,b.p,b.game));
 }
 const n=setup("normal"),h=setup("hard");
 for(const v of [n,h]){Object.assign(v.g,{x:-22,z:-15.5,yaw:0});Object.assign(v.p,{x:-22,z:-7});}
 assert(sight(n.g,n.p,n.game)&&hunterVisible(n.g,n.p,n.game));assert.equal(dormVelcrossVisibleSearch(n.game,n.g,[[0,n.p]]),null);
 assert(dormVelcrossVisibleSearch(h.game,h.g,[[0,h.p]]));assert(!ghostCanSee(h.g,h.p,h.game));
 const {game,g,p}=setup();game.dorm.done.push("report");assert.equal(dormVelcrossVisibleSearch(game,g,[[0,p]]),null);
});
