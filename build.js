import { zipSync } from "fflate";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import { cp, copyFile, rm, readFile, writeFile, readdir } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await cp("public", "dist", { recursive: true });
await copyFile("node_modules/three/LICENSE", "dist/three-license.txt");
// Bundle everything in a normal script so the downloaded game works from file:// too.
await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  minify: true,
  outfile: "dist/game.js",
  format: "iife",
});

// A fresh HTML release must never silently reuse a previous JS/CSS
// resource, even if a device has kept the old game tab open. A content
// hash makes each changed asset URL distinct; local offline files also
// support the query and the ZIP still contains their ordinary names.
let html=await readFile("dist/index.html","utf8");
for(const name of ["game.js","style.css","work.css","ward.css"]){
  const hash=createHash("sha256").update(await readFile("dist/"+name)).digest("hex").slice(0,16);
  html=html.replaceAll('"'+name+'"','"'+name+'?v='+hash+'"');
}
await writeFile("dist/index.html",html);
// The archive can be downloaded once and opened with no server or internet.
const offline = {};
const portraits=(await readdir("dist/portraits")).filter(name=>/\.webp$/.test(name)).map(name=>"portraits/"+name);
for (const name of ["index.html", "style.css", "work.css", "ward.css", "game.js", "three-license.txt", "favicon.ico", "favicon-32.png", "favicon-192.png", "favicon.svg", "apple-touch-icon.png", ...["light","ward","fuse","key","tape","log","film","medkit"].map(type=>"items/"+type+".webp"), ...portraits]) {
  offline[name] = await readFile("dist/" + name);
}
await writeFile("dist/03-33-offline.zip", zipSync(offline, { level: 7 }));
