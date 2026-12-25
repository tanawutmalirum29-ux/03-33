import test from "node:test";
import assert from "node:assert/strict";
import { logicalPoint, movementSide, stickMotion } from "../src/touch-stick.js";
import { readFileSync } from "node:fs";

test("touch origins follow any position in the left half of the actual canvas",()=>{
  const rect={left:8,top:12,width:1180,height:680};
  for(const [x,y] of [[22,30],[303,204],[589,672]]) {
    const p=logicalPoint(x+rect.left,y+rect.top,rect);
    assert.deepEqual([p.x,p.y],[x,y]);assert(movementSide(p));
  }
  assert(!movementSide(logicalPoint(800,250,rect)));
});
test("rotated portrait fallback tracks the logical left and right sides",()=>{
  const rect={left:0,top:0,width:390,height:844};
  const p=logicalPoint(300,155,rect,true);
  assert.deepEqual(p,{x:155,y:90,width:844,height:390});
  assert(movementSide(p));
  assert(!movementSide(logicalPoint(300,650,rect,true)));
});
test("movement starts neutral, sprint and direction persist; thumb remains inside circle",()=>{
  assert.deepEqual(stickMotion(0,0),{right:0,forward:-0,run:false,thumbX:0,thumbY:0});
  const up=stickMotion(0,-60);assert.equal(up.forward,1);assert(up.run);
  const right=stickMotion(15,0);assert(right.right>0);assert(!right.run);
  const rotated=stickMotion(60,0,true);assert.equal(rotated.forward,1);
  for(const d of [[100,100],[-80,15],[4,-90]]) {
    const m=stickMotion(...d,false,24);assert(Math.hypot(m.thumbX,m.thumbY)<=24.00001);
  }
});
test("joystick is hidden at startup, noninteractive and no fixed anchor is set",()=>{
  const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
  const css=readFileSync(new URL("../public/style.css",import.meta.url),"utf8");
  assert.match(html,/id="stick" hidden/);
  assert.match(css,/#stick\s*\{[^}]*pointer-events: none/);
  assert.doesNotMatch(css,/#stick\s*\{[^}]*\b(left|bottom):/);
});
