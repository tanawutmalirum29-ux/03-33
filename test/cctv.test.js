import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cctvAtlas, screenFeeds } from "../src/cctv-atlas.js";
import { feeds, atTerminal, terminal, updateCamera } from "../src/cameras.js";
import { screenGeometry } from "../src/security-models.js";
import { newGame } from "../src/game.js";

test("four real camera stills use a compact embedded JPEG and valid unique feeds", () => {
  assert.deepEqual(screenFeeds, [0,1,6,7]);
  assert.equal(new Set(screenFeeds).size,4);
  for (const n of screenFeeds) assert(feeds[n]);
  const jpeg=Buffer.from(cctvAtlas.split(",")[1],"base64");
  assert.match(cctvAtlas,/^data:image\/jpeg;base64,/);
  assert.equal(jpeg.readUInt16BE(0),0xffd8);
  assert.equal(jpeg.readUInt16BE(jpeg.length-2),0xffd9);
  assert(jpeg.length<100_000);
  // Exactly 768 x 432 pixels (four 384 x 216 photos).
  let n=2, size;
  while (n+9<jpeg.length && jpeg[n]===0xff) {
    if ([0xc0,0xc2].includes(jpeg[n+1])) { size=[jpeg.readUInt16BE(n+7),jpeg.readUInt16BE(n+5)];break; }
    n+=2+jpeg.readUInt16BE(n+2);
  }
  assert.deepEqual(size,[768,432]);
});
test("each monitor samples its own photos, upright at 16:9",()=>{
  for(let i=0;i<4;i++){
    const g=screenGeometry(i), uv=g.attributes.uv;
    assert(Math.abs(g.parameters.width/g.parameters.height-16/9)<1e-9);
    for(let j=0;j<uv.count;j++){
      assert(uv.getX(j)>i%2*.5 && uv.getX(j)<(i%2+1)*.5);
      const row=1-Math.floor(i/2);
      assert(uv.getY(j)>row*.5 && uv.getY(j)<(row+1)*.5);
    }
    assert(uv.getY(0)>uv.getY(2));
    g.dispose();
  }
});
test("static monitors cannot change live camera rules and all eight feeds remain selectable",()=>{
  const game=newGame(), p=game.players[0];Object.assign(p,{x:terminal.x-1.2,z:terminal.z,floor:2,yaw:-Math.PI/2});
  assert(!atTerminal(game,p));game.stage="evidence";game.installed=2;
  assert(atTerminal(game,p));
  p.camera=0;
  for(let i=1;i<=feeds.length;i++){assert(updateCamera(game,p,{channel:1}));assert.equal(p.camera,i%feeds.length);}
  updateCamera(game,p,{use:true});assert.equal(p.camera,null);
});
test("security room uses a single atlas and never renders a camera at runtime",()=>{
  const source=readFileSync(new URL("../src/security-models.js",import.meta.url),"utf8");
  assert.doesNotMatch(source,/WebGLRenderTarget|new T\.PerspectiveCamera|renderer\.render|requestAnimationFrame|setInterval/);
  assert.match(source,/indicators\.visible = cctvUnlocked\(game\)/);
  assert.match(source,/lamps\.part\(screenGeometry\(i\)/);
});
