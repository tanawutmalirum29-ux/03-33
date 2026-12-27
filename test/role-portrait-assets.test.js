import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {jobs,ghosts} from "../src/abilities.js";
import {ROLE_PORTRAITS} from "../src/role-portrait-assets.js";

test("every playable role has a unique content-addressed WebP portrait of the actual model",()=>{
 const keys=[...Object.keys(jobs),...Object.keys(ghosts)];
 assert.deepEqual(Object.keys(ROLE_PORTRAITS).sort(),keys.sort());
 const hashes=new Set();
 for(const [role,url] of Object.entries(ROLE_PORTRAITS)){
  assert.match(url,new RegExp("^portraits/"+role+"\\.[a-f0-9]{12}\\.webp$"));
  const bytes=readFileSync(new URL("../public/"+url,import.meta.url));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.equal(bytes.toString("ascii",8,12),"WEBP");
  assert.ok(bytes.length>=1500&&bytes.length<=30000,"unexpected compressed portrait size: "+role);
  const hash=createHash("sha256").update(bytes).digest("hex").slice(0,12);
  assert.ok(url.includes(hash));hashes.add(hash);
 }
 assert.equal(hashes.size,keys.length);
});

test("default role portraits are preloaded before the first setup; picker uses the same assets",()=>{
 const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8"),source=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
 for(const id of ["runner","warden"])assert.ok(html.includes('<link rel="preload" as="image" href="'+ROLE_PORTRAITS[id]+'"'));
 assert.match(source,/function setupPortrait\(id,key\)[\s\S]*?ROLE_PORTRAITS\[key\]/);
 const roleItems=source.match(/function roleItems\(data\)\{[\s\S]*?\n\}/)?.[0]||"";
 assert.match(roleItems,/image:ROLE_PORTRAITS\[key\]/);assert.doesNotMatch(roleItems,/lobbyPortraits/);
});
