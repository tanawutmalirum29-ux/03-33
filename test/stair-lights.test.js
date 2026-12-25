import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { buildStairwells } from "../src/stairwell.js";
import { stairs, lane, depth, height } from "../src/stairs.js";

test("all four stair light diffusers have flush wall backplates and stay out of the walking lane",()=>{
  const boxes=[];
  const scene=new T.Group();
  buildStairwells(scene,()=>({box(x,y,z,w,h,d,mat,color){boxes.push({x,y,z,w,h,d,mat,color})},part(){},finish(){}}),()=>null,()=>{});
  const lamps=boxes.filter(b=>b.mat==="neon" && b.w===.036 && b.h===.156);
  assert.equal(lamps.length,4);
  for(const lamp of lamps){
    const s=stairs.find(s=>Math.abs(depth(s,lamp)-1.3)<.01 && Math.abs(Math.abs(lane(s,lamp))-1.712)<.01);
    assert(s);
    const sign=Math.sign(lane(s,lamp));
    const housing=boxes.find(b=>b.w===.07 && b.h===.25 && b.y===lamp.y && b.z===lamp.z && Math.sign(lane(s,b))===sign && Math.abs(Math.abs(lane(s,b))-1.765)<.01);
    assert(housing);
    assert(Math.abs(lane(s,housing))+housing.w/2>=1.8-1e-8);
    assert(Math.abs(Math.abs(lane(s,housing))-housing.w/2-(Math.abs(lane(s,lamp))+lamp.w/2))<1e-8);
    assert(Math.abs(lane(s,lamp))-lamp.w/2>1.56);
    const floor=sign<0?3:2;
    assert(Math.abs(lamp.y-height({...lamp,floor})-2.1)<1e-8);
  }
  assert(!boxes.some(b=>b.mat==="neon" && b.w===1.11 && b.h===.062));
});
