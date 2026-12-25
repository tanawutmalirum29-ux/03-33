import test from "node:test";
import assert from "node:assert/strict";
import { createViewportSync, viewportSize } from "../src/viewport.js";

test("canvas aspect and original resolution caps are preserved", () => {
  for (const [w,h] of [[375,667],[1180,820],[820,1180],[1536,888],[1920,1080]]) {
    for (const low of [false,true]) {
      const next = viewportSize(w,h,low);
      assert.equal(next.aspect,w/h);
      assert(Math.max(next.width,next.height) <= (low ? 840 : 1440));
      assert(Math.abs(next.width/next.height-w/h)<0.005);
      assert(next.width*next.height <= (low?400000:1100000) + 1500); // rounding tolerance
    }
  }
  for (const size of [[0,888],[1536,0],[NaN,900],[Infinity,900]]) assert.equal(viewportSize(...size),null);
});

test("resume uses actual canvas geometry, skips hidden/zero size, and repairs without resize event", () => {
  let hidden=false, rect={width:1180,height:820}, projectionUpdates=0;
  const sizes=[];
  const canvas={width:300,height:150,getBoundingClientRect(){return rect}};
  const renderer={setSize(w,h,updateStyle){assert.equal(updateStyle,false);canvas.width=w;canvas.height=h;sizes.push([w,h])}};
  const camera={aspect:1,updateProjectionMatrix(){projectionUpdates++}};
  const sync=createViewportSync(canvas,renderer,camera,()=>hidden);
  assert(sync());
  assert.equal(camera.aspect,1180/820);
  assert.equal(sizes.length,1);
  assert(sync());
  assert.equal(sizes.length,1);
  assert.equal(projectionUpdates,1);
  hidden=true;rect={width:820,height:1180};
  assert(!sync());
  assert.equal(camera.aspect,1180/820);
  hidden=false;rect={width:0,height:0};
  assert(!sync());
  assert.equal(sizes.length,1);
  // On resume the actual canvas can change before, or without, a window event.
  rect={width:1536,height:888};assert(sync());
  assert.equal(camera.aspect,1536/888);
  assert.equal(sizes.length,2);
  assert(sync(true));assert.equal(sizes.length,3);
  assert.equal(camera.aspect,1536/888);
  assert.equal(projectionUpdates,2);
  // Context/backing-store change repairs itself even at the same visible ratio.
  canvas.width=300;canvas.height=150;
  assert(sync(true));assert.equal(sizes.length,4);
});

test("portrait fallback keeps the projection and touch axes in landscape", async () => {
  const { logicalDelta, enterLandscape } = await import("../src/landscape.js");
  assert.deepEqual(logicalDelta(22, -9, false), [22, -9]);
  assert.deepEqual(logicalDelta(22, -9, true), [-9, -22]);
  const canvas = { getBoundingClientRect: () => ({ width: 390, height: 844 }) };
  const camera = { updateProjectionMatrix() {} };
  const sync = createViewportSync(canvas, { setSize() {} }, camera, () => false, () => true);
  sync();
  assert.equal(camera.aspect, 844 / 390);
  const calls = [];
  await enterLandscape({ ownerDocument: {}, async requestFullscreen() { calls.push("full"); } },
    { async lock(mode) { calls.push(mode); throw Error("unsupported"); } });
  assert.deepEqual(calls, ["full", "landscape"]);
});
