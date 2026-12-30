import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {hospitalVisibleSearch} from "../src/hospital-bot.js";
import {ghostCanSee,hunterVisible} from "../src/hearing.js";
import {hospitalClear} from "../src/hospital-plan.js";
import {sight} from "../src/floor.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
function setup(){
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal",hunters:[{role:"shadow"}]});
 completeCaseFixture(game.hospital);
 const g=game.ghost,p=game.players[0];
 Object.assign(g,{x:-23,z:2.1,floor:11,yaw:Math.PI/2});
 Object.assign(p,{x:-16,z:2.1,floor:11,hidden:0,worldId:0});
 return {game,g,p};
}
test("navigation observes only a player-visible forward silhouette; combat vision unchanged",()=>{
 const {game,g,p}=setup();
 assert(hospitalClear(g.x,g.z,g.floor,game)&&hospitalClear(p.x,p.z,p.floor,game));
 assert(hunterVisible(g,p,game)&&sight(g,p,game));assert(!ghostCanSee(g,p,game));
 const target=hospitalVisibleSearch(game,g,[[0,p]]);
 assert.deepEqual(target,{x:p.x,z:p.z,floor:p.floor});
 assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
 assert(!ghostCanSee(g,p,game));
});
test("hidden, behind, other-floor and beyond scan range silhouettes are not used",()=>{
 for(const kind of ["hidden","behind","floor","far"]){
  const {game,g,p}=setup();
  if(kind==="hidden")p.hidden=1;
  if(kind==="behind")g.yaw=-Math.PI/2;
  if(kind==="floor")p.floor=10;
  if(kind==="far")p.x=-11;
  assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null,kind);
 }
});

test("no automatic visual search during ordinary objective phase",()=>{
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal",hunters:[{role:"shadow"}]});
 const g=game.ghost,p=game.players[0];
 Object.assign(g,{x:-23,z:2.1,floor:11,yaw:Math.PI/2});
 Object.assign(p,{x:-16,z:2.1,floor:11,hidden:0,worldId:0});
 assert(hunterVisible(g,p,game));assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
});

function wardenSetup(level="hard",perk="hearing",minorPerks=["alertEar","bloodhound"]){
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:level,hunters:[{role:"warden",perk,minorPerks}]});
 const g=game.ghost,p=game.players[0];Object.assign(g,{x:-23,z:2.1,floor:11,yaw:Math.PI/2});
 Object.assign(p,{x:-16,z:2.1,floor:11,hidden:0,worldId:0});return {game,g,p};
}
test("Hard Warden trial searches a static visible silhouette during work, never extends combat range",()=>{
 const {game,g,p}=wardenSetup();assert(sight(g,p,game)&&hunterVisible(g,p,game));assert(!ghostCanSee(g,p,game));
 const target=hospitalVisibleSearch(game,g,[[0,p]]);assert.deepEqual(target,{x:-16,z:2.1,floor:11});
 p.x=-15;assert.equal(target.x,-16);assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
 assert(!ghostCanSee(g,p,game));
});
test("Hard Warden trial is scoped and rejects unavailable silhouettes",()=>{
 for(const kind of ["hidden","behind","floor","far","wrong-tier","wrong-perk","wrong-minor","complete"]){
  const {game,g,p}=wardenSetup(kind==="wrong-tier"?"normal":"hard",kind==="wrong-perk"?"silent":"hearing",kind==="wrong-minor"?["hunterVault","alertEar"]:["alertEar","bloodhound"]);
  if(kind==="hidden")p.hidden=1;if(kind==="behind")g.yaw=-Math.PI/2;if(kind==="floor")p.floor=10;if(kind==="far")p.x=-11;
  if(kind==="complete")completeCaseFixture(game.hospital);
  assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null,kind);
 }
});
