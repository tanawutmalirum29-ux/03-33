import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {surface} from "../src/materials.js";
import {createRomanWallVisual} from "../src/roman-wall-visual.js";
import {ROMAN_WALL as R} from "../src/roman-wall-geometry.js";
import {F1} from "../src/hospital-plan.js";

for(const floor of [1,F1]){
 test(`Roman's installed wall follows map light and collision bounds on floor ${floor}`,()=>{
  const scene=new T.Scene(),lamp={value:0};
  const materials={plain:surface(null,0,{lamp}),wood:surface(null,0,{lamp})};
  const visual=createRomanWallVisual(scene,materials),viewer={floor};
  const w={floor,id:1,ax:6,az:0,bx:9.8,bz:0};
  const game={...(floor===1?{dorm:{}}:{hospital:{}}),romanWalls:[]};
  const guide=scene.getObjectByName("placement-span-guide");
  visual.update(game,viewer,w);
  assert(guide.parent.visible && guide.geometry.attributes.position.count>0);
  game.romanWalls.push(w);
  visual.update(game,viewer,null);
  assert(!guide.parent.visible);
  const wall=scene.getObjectByName("romanWall:1"),size=new T.Vector3();
  new T.Box3().setFromObject(wall).getSize(size);
  assert(size.distanceTo(new T.Vector3(w.bx-w.ax,R.height,R.thickness))<1e-5);
  assert.equal(wall.children.length,2);
  lamp.value=1;
  visual.update(game,viewer,null);
  assert.equal(scene.getObjectByName(wall.name),wall);
  let disposed=0;
  for(const part of wall.children){
   assert(part.isInstancedMesh && part.instanceMatrix.array.every(Number.isFinite));
   assert(Object.values(materials).includes(part.material));
   assert.equal(part.material.uniforms.lamp,lamp);
   assert.equal(part.material.uniforms.mode.value,0);
   part.addEventListener("dispose",()=>disposed++);
   part.geometry.addEventListener("dispose",()=>disposed++);
  }
  visual.update(game,{floor:floor+1},null);
  assert(!wall.visible);
  game.romanWalls=[];
  visual.update(game,viewer,null);
  assert(!wall.parent);
  assert.equal(disposed,4);
 });
}
