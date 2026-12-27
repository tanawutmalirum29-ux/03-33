import { zipSync } from "fflate";
import { build } from "esbuild";
import { cp, copyFile, rm, readFile, writeFile } from "node:fs/promises";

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

// The archive can be downloaded once and opened with no server or internet.
const offline = {};
for (const name of ["index.html", "style.css", "work.css", "ward.css", "game.js", "three-license.txt", "favicon.ico", "favicon-32.png", "favicon-192.png", "favicon.svg", "apple-touch-icon.png", ...["light","ward","fuse","key","tape","log","film","medkit"].map(type=>"items/"+type+".webp")]) {
  offline[name] = await readFile("dist/" + name);
}
await writeFile("dist/03-33-offline.zip", zipSync(offline, { level: 7 }));
