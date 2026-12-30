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

function noxSetup(override={}){
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"normal",hunters:[{role:"blackout"}],...override});
 const g=game.ghost,p=game.players[0];
 Object.assign(g,{x:-23,z:2.1,floor:11,yaw:Math.PI/2});
 Object.assign(p,{x:-8,z:2.1,floor:11,hidden:0,worldId:0});
 return {game,g,p};
}
test("Normal Nox searches a genuinely rendered distant silhouette during work; no combat extension",()=>{
 const {game,g,p}=noxSetup();
 assert(hospitalClear(g.x,g.z,g.floor,game)&&hospitalClear(p.x,p.z,p.floor,game));
 assert(hunterVisible(g,p,game)&&sight(g,p,game));assert(!ghostCanSee(g,p,game));
 const old={x:p.x,z:p.z,floor:p.floor},target=hospitalVisibleSearch(game,g,[[0,p]]);
 assert.deepEqual(target,old);p.x+=.5;assert.deepEqual(target,old);
 assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
 assert(!ghostCanSee(g,p,game));
});
test("Nox forward visual search does not use hidden, rear, other-floor, photo or over-25m targets",()=>{
 for(const kind of ["hidden","behind","floor","photo","far"]){
  const {game,g,p}=noxSetup();
  if(kind==="hidden")p.hidden=1;
  if(kind==="behind")g.yaw=-Math.PI/2;
  if(kind==="floor")p.floor=10;
  if(kind==="photo")p.worldId=2;
  if(kind==="far"){p.x=3;assert(hunterVisible(g,p,game)&&sight(g,p,game));}
  assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null,kind);
 }
});
test("Nox candidate preserves Easy, Hard and other team sizes",()=>{
 for(const config of [{huntersLevel:"easy"},{huntersLevel:"hard"},{survivorCount:3},{survivorCount:5}]){
  const {game,g,p}=noxSetup(config);
  assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null,JSON.stringify(config));
 }
});

test("Hard Evelyn can search a rendered forward silhouette without extending combat vision or reading hidden actors",()=>{
 for(const role of ["doll"]){
  const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role}]});
  const g=game.ghost,p=game.players[0];
  Object.assign(g,{x:-23,z:2.1,floor:11,yaw:Math.PI/2});
  Object.assign(p,{x:-16,z:2.1,floor:11,hidden:0,worldId:0});
  assert(hunterVisible(g,p,game)&&sight(g,p,game));
  assert(!ghostCanSee(g,p,game));
  assert.deepEqual(hospitalVisibleSearch(game,g,[[0,p]]),{x:p.x,z:p.z,floor:p.floor});
  game.team.time+=.5;p.hidden=1;
  assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
  p.hidden=0;game.team.time+=.5;g.yaw=-Math.PI/2;
  assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
 }
});


test("Expert Warden and Lilith remember only a forward rendered silhouette",()=>{
 for(const role of ["warden","cursedDoll","doll","blackout","shadow","osman"]){
  const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role}]});
  const g=game.ghost,p=game.players[0];
  Object.assign(g,{x:-23,z:2.1,floor:11,yaw:Math.PI/2});
  Object.assign(p,{x:-12,z:2.1,floor:11,hidden:0,worldId:0});
  assert(hunterVisible(g,p,game)&&!ghostCanSee(g,p,game));
  const expected=["warden","cursedDoll","blackout","shadow","osman"].includes(role)?{x:p.x,z:p.z,floor:p.floor}:null;
  assert.deepEqual(hospitalVisibleSearch(game,g,[[0,p]]),expected,role);
  game.team.time+=.5;p.hidden=1;assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
  p.hidden=0;game.team.time+=.5;g.yaw=-Math.PI/2;assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
 }
});

test("Expert Nox Vesper and Osman alternate one real gaze heading at a time without body yaw change",()=>{
 for(const role of ["blackout","shadow","osman"]){
  const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role}]});
  const g=game.ghost,p=game.players[0];
  Object.assign(g,{x:-23,z:2.1,floor:11,yaw:Math.PI/2+Math.PI/3});
  Object.assign(p,{x:-12,z:2.1,floor:11,hidden:0,worldId:0});
  assert(hunterVisible(g,p,game)&&!ghostCanSee(g,p,game));
  const yaw=g.yaw;
  assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
  game.team.time+=.25;assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
  game.team.time+=.25;assert.deepEqual(hospitalVisibleSearch(game,g,[[0,p]]),{x:p.x,z:p.z,floor:p.floor});
  assert.equal(g.yaw,yaw);
 }
});

test("Expert gaze can remember a real longer corridor sighting but cannot read the next floor or hidden body",()=>{
 for(const role of ["blackout","shadow","osman"]){
  const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role}]});
  const g=game.ghost,p=game.players[0];
  Object.assign(g,{x:-23,z:2.1,floor:11,yaw:Math.PI/2});
  Object.assign(p,{x:0,z:2.1,floor:11,hidden:0,worldId:0});
  assert(hunterVisible(g,p,game)&&sight(g,p,game)&&!ghostCanSee(g,p,game));
  assert.deepEqual(hospitalVisibleSearch(game,g,[[0,p]]),{x:p.x,z:p.z,floor:p.floor});
  game.team.time+=.5;p.floor=10;assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
  game.team.time+=.5;p.floor=11;p.hidden=1;assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
 }
});

test("Hospital narrow F1 lab sighting uses an alternate legal connected anchor rather than freezing both bots",async()=>{
 const {hospitalWaypoint,hospitalHunt,hospitalNavigateInput}=await import("../src/hospital-bot.js");
 const {hospitalPassable}=await import("../src/floor.js");
 const game=createBotArena({map:"hospital",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"hard",survivorsLevel:"expert",hunters:[{role:"blackout",perk:"fear"}]});
 const g=game.ghost,p=game.players[2];
 Object.assign(g,{x:25.4,z:-12.61,floor:11,active:true,delay:0,stun:0,frozen:false});
 Object.assign(p,{x:24.38,z:-7.35,floor:11,hidden:0,shield:0});
 assert(ghostCanSee(g,p,game));
 const next=hospitalWaypoint(g,p,game),back=hospitalWaypoint(p,g,game);
 assert(next&&back);assert(hospitalPassable(g,next,[],game.hospital));assert(hospitalPassable(p,back,[],game.hospital));
 const old={x:g.x,z:g.z};
 hospitalHunt(game,[[2,p]],.025,1);assert(Math.hypot(g.x-old.x,g.z-old.z)>0);
 const input=hospitalNavigateInput(game,p,{x:-67,z:-10,floor:11},.025);
 assert(Math.hypot(input.forward,input.right)>0);
});

test("Expert solo Full Osman can use ordinary rendered corridor sight but never photo or hidden data",async()=>{
 const {newTeamRound}=await import("../src/team-round.js");
 const slots=Array.from({length:9},(_,i)=>i);
 const game=newTeamRound(slots,{map:"hospital",mapScope:"full",dormV2:true,botSlots:slots,ghostType:"osman",difficulty:"expert",huntersLevel:"expert"});
 assert.equal(game.hospital.profileId,undefined);assert.equal(Object.keys(game.players).length,9);
 const g=game.ghost,p=game.players[0];
 Object.assign(g,{x:-23,z:2.1,floor:11,yaw:Math.PI/2});Object.assign(p,{x:0,z:2.1,floor:11,hidden:0,worldId:0});
 assert(hunterVisible(g,p,game)&&sight(g,p,game)&&!ghostCanSee(g,p,game));
 const target=hospitalVisibleSearch(game,g,[[0,p]]);assert.deepEqual(target,{x:p.x,z:p.z,floor:p.floor});
 game.team.time+=.5;p.hidden=1;assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
 game.team.time+=.5;p.hidden=0;g.worldId=1;p.worldId=1;assert.equal(hospitalVisibleSearch(game,g,[[0,p]]),null);
});
