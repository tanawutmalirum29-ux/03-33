import test from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, PerspectiveCamera, Scene, Vector4 } from "three";
import { activate } from "../src/abilities.js";
import { newGame } from "../src/game.js";
import { echoLocation } from "../src/echo.js";
import { createVision } from "../src/vision.js";

test("cane temporarily reveals ghost across both floors and walls, with crisp anonymous geometry for blind",()=>{
 const scene=new Scene(),camera=new PerspectiveCamera();
 const vision=createVision(scene,camera,{pulse:{value:new Vector4()},blind:{value:0}});
 const game=newGame([0,1],{careers:{0:"blind"}}),[blind,ally]=Object.values(game.players),g=game.ghost;
 Object.assign(blind,{x:0,z:-5,floor:3});Object.assign(ally,{x:0,z:-5,floor:3});
 Object.assign(g,{active:true,x:18,z:-16,floor:2});
 const obj=new Group(),body=new Mesh();obj.add(body);
 vision.actor(obj,game,blind,g,true);assert(!obj.visible);
 activate(game,blind);blind.power-=1.2;
 vision.update(blind);vision.actor(obj,game,blind,g,true);assert(obj.visible);
 assert.equal(obj.getObjectByName("blind-impression"),undefined);
 assert(body.material.colorWrite&&!body.material.depthTest&&!body.material.depthWrite);
 assert.equal(body.material.opacity,1);assert.equal(body.material.color.getHex(),0xffffff);
 vision.actor(obj,game,ally,g,true);assert(obj.visible&&!body.material.depthTest);
 g.floor=3;g.x=5;vision.actor(obj,game,blind,g,true);assert(obj.visible);
 g.floor=2;g.x=18;
 blind.power-=3.5;vision.actor(obj,game,ally,g,true);assert(!obj.visible);
 vision.actor(obj,game,blind,g,true);assert(obj.visible);
 blind.power=0;vision.actor(obj,game,blind,g,true);assert(!obj.visible);
 const self=new Group();vision.actor(self,game,blind,blind,false);assert(!self.visible);
});
test("player ghost sees only nearby silhouettes, never distant, concealed or cross-floor players",()=>{
  const scene=new Scene(),camera=new PerspectiveCamera();
  const u={pulse:{value:new Vector4()},blind:{value:0},ghostSight:{value:0}};
  const vision=createVision(scene,camera,u);
  const game=newGame([0,1],{ghostSlot:1}),p=game.players[0],g=game.ghost;
  Object.assign(g,{x:0,z:-4,active:true});
  Object.assign(p,{x:0,z:-6,floor:3});
  const obj=new Mesh(),original=obj.material;
  vision.update(g);assert.equal(u.ghostSight.value,1);
  vision.actor(obj,game,g,p,false);assert(obj.visible&&obj.material!==original);
  p.z=-9;vision.actor(obj,game,g,p,false);assert(!obj.visible);
  p.z=-6;p.floor=2;vision.actor(obj,game,g,p,false);assert(!obj.visible);
  p.floor=3;p.hidden=301;vision.actor(obj,game,g,p,false);assert(!obj.visible);
  p.hidden=0;vision.update(p);assert.equal(u.ghostSight.value,0);
});

test("blind perception uses a soft anonymous impression and restores actual model for normal sight",()=>{
  const scene=new Scene(),camera=new PerspectiveCamera();
  const vision=createVision(scene,camera,{pulse:{value:new Vector4()},blind:{value:0}});
  const game=newGame([0,1],{careers:{0:"blind"}}),p=game.players[0],ally=game.players[1];
  Object.assign(p,{x:0,z:-5,floor:3});Object.assign(ally,{x:0,z:-7,floor:3});
  const obj=new Group(),body=new Mesh(),original=body.material;obj.add(body);
  vision.actor(obj,game,p,ally,false);
  assert(obj.visible);
  const haze=obj.getObjectByName("blind-impression");
  assert(haze.visible&&haze.material.transparent&&haze.material.depthTest);
  assert.equal(body.material.colorWrite,false);
  vision.appearance(obj,null);
  assert.equal(body.material,original);assert.equal(haze.visible,false);
  vision.actor(obj,game,p,ally,false);
  assert.equal(obj.children.filter(x=>x.name==="blind-impression").length,1);
  ally.z=-15;vision.actor(obj,game,p,ally,false);assert(!obj.visible);
});

test("the restored sonar tracks the actual ghost coordinate across floors only during the existing cooldown window",()=>{
 const game=newGame([0,1],{careers:{0:"blind"}}),p=game.players[0],ally=game.players[1],g=game.ghost;
 Object.assign(g,{active:true,x:18.43,z:-16.27,floor:2});
 assert.equal(echoLocation(game,p),null);activate(game,p);p.power-=1.5;
 assert.deepEqual(echoLocation(game,p),{x:18.43,z:-16.27,floor:2});
 assert.deepEqual(echoLocation(game,ally),{x:18.43,z:-16.27,floor:2});
 Object.assign(g,{x:18.9,z:-16.12,floor:3});
 assert.deepEqual(echoLocation(game,p),{x:18.9,z:-16.12,floor:3});
 p.power-=3;assert.equal(echoLocation(game,ally),null);
 assert(echoLocation(game,p));assert.equal(echoLocation(game,g),null);
 p.power=0;assert.equal(echoLocation(game,p),null);
});

test("blind ally silhouette follows real geometry only while cane wave reaches it, then returns to haze",()=>{
 const scene=new Scene(),camera=new PerspectiveCamera();
 const vision=createVision(scene,camera,{pulse:{value:new Vector4()},blind:{value:0}});
 const game=newGame([0,1],{careers:{0:"blind"}}),p=game.players[0],ally=game.players[1];
 Object.assign(p,{x:0,z:-5,floor:3});Object.assign(ally,{x:0,z:-7,floor:3});
 const obj=new Group(),arm=new Group(),body=new Mesh(),hand=new Mesh();obj.add(body,arm);arm.add(hand);
 const original=body.material;
 vision.actor(obj,game,p,ally,false);
 const haze=obj.getObjectByName("blind-impression");
 assert(haze.visible);assert.equal(body.material.colorWrite,false);
 activate(game,p);p.power-=.15;
 vision.actor(obj,game,p,ally,false);
 assert(obj.visible&&!haze.visible);assert.equal(body.material,hand.material);
 assert.equal(body.material.color.getHex(),0xb2cbd2);
 assert(body.material.colorWrite&&!body.material.depthTest&&!body.material.depthWrite);
 assert.equal(body.material.opacity,1);
 p.power=0;vision.actor(obj,game,p,ally,false);
 assert(haze.visible);assert.equal(body.material.colorWrite,false);
 vision.appearance(obj,null);assert.equal(body.material,original);assert(!haze.visible);
});
