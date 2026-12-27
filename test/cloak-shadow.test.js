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

test("two cloaked Blackouts each retain a floor contact patch on real hospital/dorm floors with no hidden target coordinates",async()=>{
 const {cloakShadowHints}=await import('../src/ghost-powers.js');
 const {hospitalPlans,B,F1,F2,ROOF}=await import('../src/hospital-plan.js');
 const {clear}=await import('../src/floor.js');
 for(const map of ['dorm','hospital']){
  const game=newGame([0,8,9],{map,dormV2:map==='dorm',ghostSlot:8,ghostType:'blackout',secondGhost:{slot:9,type:'blackout'}});
  const p=game.players[0];
  const floors=map==='hospital'?[B,F1,F2,ROOF]:[1,2,3,4];
  for(const floor of floors){
   if(map==='hospital')Object.assign(p,hospitalPlans[floor].rooms[0].spawn);
   else Object.assign(p,{x:map==='dorm'?-15:0,z:0,v2:true});
   p.floor=floor;
   // Pick a pair of genuine visible walkable floor patches.
   const candidates=[];
   for(let i=0;i<48&&candidates.length<2;i++){
    const angle=i*Math.PI/24,x=p.x+Math.cos(angle),z=p.z+Math.sin(angle),point={x,z,floor,...(game.dorm?{v2:true}:{})};
    if(clear(x,z,floor,true,true,game)&&sight(p,point,game)&&(!candidates.length||Math.hypot(candidates[0].x-x,candidates[0].z-z)>.6))candidates.push(point);
   }
   if(candidates.length<2){ // use a verified department station if spawn surrounded by props
    if(map==='hospital'){let found=false;for(const room of hospitalPlans[floor].rooms){Object.assign(p,room.station);p.floor=floor;candidates.length=0;for(let i=0;i<48&&candidates.length<2;i++){const angle=i*Math.PI/24,x=p.x+Math.cos(angle),z=p.z+Math.sin(angle),q={x,z,floor};if(clear(x,z,floor,true,true,game)&&sight(p,q,game)&&(!candidates.length||Math.hypot(candidates[0].x-x,candidates[0].z-z)>.6))candidates.push(q);}if(candidates.length===2){found=true;break;}}assert(found);}
    else {for(const x of [-21,-16,8,15,20]){Object.assign(p,{x,z:-10});candidates.length=0;for(let i=0;i<48&&candidates.length<2;i++){const angle=i*Math.PI/24,xx=p.x+Math.cos(angle),zz=p.z+Math.sin(angle),q={x:xx,z:zz,floor,v2:true};if(clear(xx,zz,floor,true,true,game)&&sight(p,q,game)&&(!candidates.length||Math.hypot(candidates[0].x-xx,candidates[0].z-zz)>.6))candidates.push(q);}if(candidates.length===2)break;}}
   }
   assert.equal(candidates.length,2,map+' floor '+floor);
   [game.ghost,game.partner].forEach((g,i)=>Object.assign(g,candidates[i],{active:true,delay:0,power:6,hearts:4}));
   const hints=cloakShadowHints(game,p);assert.equal(hints.length,2);
   const frame=stateFor(game,0);assert.equal(cloakShadowHints(frame,frame.players[0]).length,2);
   for(const g of [frame.ghost,frame.partner])assert(!Object.hasOwn(g,'x')&&!Object.hasOwn(g,'z')&&Object.hasOwn(g,'shadowHint'));
   game.partner.hearts=0;assert.equal(cloakShadowHints(game,p).length,1);
  }
 }
});
