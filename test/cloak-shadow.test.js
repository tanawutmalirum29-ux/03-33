import test from "node:test";
import assert from "node:assert/strict";
import { newGame,stateFor } from "../src/game.js";
import { activate } from "../src/abilities.js";
import { cloakShadowHint,CLOAK_SHADOW_RANGE } from "../src/ghost-powers.js";
import { sight } from "../src/floor.js";
import { useRoomDoor } from "../src/room-door.js";

function fixture(){
  const game=newGame([0,1,2],{ghostSlot:2,ghostType:"blackout"});
  const [p,q]=Object.values(game.players),g=game.ghost;
  Object.assign(p,{x:0,z:-9,floor:3});
  Object.assign(q,{x:0,z:-9,floor:2});
  Object.assign(g,{x:.022,z:-12.022,floor:3,active:true,skillLock:0});
  activate(game,g);
  return {game,p,q,g};
}
test("cloak contact shadow is viewer-specific and not the hidden actor coordinates",()=>{
  const {game,p,q,g}=fixture();
  const near=stateFor(game,0),far=stateFor(game,1);
  assert.deepEqual(near.ghost.shadowHint,{x:0,z:-12,floor:3});
  assert.deepEqual(cloakShadowHint(game,p),near.ghost.shadowHint);
  assert.deepEqual(cloakShadowHint(near,near.players[0]),near.ghost.shadowHint);
  assert.equal(far.ghost.shadowHint,null);
  for(const s of [near,far])for(const key of ["x","z","floor","yaw","trail"])assert(!Object.hasOwn(s.ghost,key));
  assert.deepEqual(Object.keys(near.ghost.shadowHint).sort(),["floor","x","z"]);
  assert.equal(stateFor(game,2).ghost.x,g.x);
  assert.equal(cloakShadowHint(game,g),null,"ghost never sees its own clue");
  p.z=g.z+CLOAK_SHADOW_RANGE+.01;
  assert.equal(stateFor(game,0).ghost.shadowHint,null);
});
test("no contact shadow through a closed door or wall, including stale recipient snapshots",()=>{
  const {game,p,g}=fixture();
  Object.assign(p,{x:-2.5,z:-9,floor:3,yaw:-Math.PI/2});
  Object.assign(g,{x:-1.3,z:-9,floor:3});
  assert(sight(p,g,game));assert(cloakShadowHint(game,p));
  const near=stateFor(game,0);
  assert(useRoomDoor(game,p));assert(!sight(p,g,game));
  assert.equal(stateFor(game,0).ghost.shadowHint,null);
  // Revalidate the stale point locally if newer viewer/door state obstructs it.
  near.roomDoors=game.roomDoors;near.roomDoor=game.roomDoor;
  assert.equal(cloakShadowHint(near,near.players[0]),null);
  Object.assign(p,{x:0,z:-6.8});
  Object.assign(g,{x:-2.4,z:-6.8});
  assert(!sight(p,g,game));assert.equal(cloakShadowHint(game,p),null);
});
test("only a cloaked live Blackout leaves a shadow, not spectators, CCTV users, downed or hidden players",()=>{
  const {game,p,g}=fixture();
  for(const [key,value] of [["eliminated",true],["downed",{}],["hidden",true],["camera",0]]){
    p[key]=value;assert.equal(cloakShadowHint(game,p),null);delete p[key];
  }
  g.power=0;assert.equal(cloakShadowHint(game,p),null);
  g.power=6;g.type="warden";assert.equal(cloakShadowHint(game,p),null);
  g.type="blackout";g.active=false;assert.equal(cloakShadowHint(game,p),null);
});
