import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/game.js";
import {dormClear,dormRoute} from "../src/dorm-path.js";
import {sites} from "../src/dorm-plan.js";

const length=r=>r.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-r[i-1].x,p.z-r[i-1].z,(p.floor-r[i-1].floor)*3.8):0,0);
test("the front gate relay is in the actual front yard and not an unnecessary detour to the rear",()=>{
  const g=newGame([0],{dormV2:true});g.dorm.done.push("unlock","fireKey");
  const from=sites["ล็อบบี้"].stand,front=sites["แผงฉุกเฉินนอกหอ"].stand,rear=sites["ครัว"].stand;
  assert.ok(front.z>16);assert.ok(dormClear(g,front.x,front.z,front.floor));
  const distance=(key,exit)=>{const a=dormRoute(g,from,key),b=dormRoute(g,key,sites[exit].stand);assert.ok(a.length&&b.length);return length(a)+length(b);};
  const frontDistance=distance(front,"ประตูหน้า"),rearDistance=distance(rear,"รั้วหลัง");
  assert.ok(Math.abs(frontDistance-rearDistance)<5,{frontDistance,rearDistance});
});
