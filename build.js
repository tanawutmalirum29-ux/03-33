import {dormGuide} from "./scripts/dorm-guide.mjs";
import { bakeDormGrid } from "./src/dorm-path.js";
import { bakeHospitalGrid } from "./src/hospital-bot.js";
import { hospitalProfiles,dormProfiles } from "./src/map-scope.js";
import { levels } from "./src/hospital-plan.js";
import { deflateSync, zipSync } from "fflate";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import { cp, copyFile, rm, readFile, writeFile, readdir } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await cp("public", "dist", { recursive: true });
await writeFile("dist/dorm-map.html",dormGuide());
await copyFile("node_modules/three/LICENSE", "dist/three-license.txt");
// Embed the static grids in the hashed game asset (also works from file://).
const packGrid=grid=>Buffer.from(deflateSync(grid)).toString("base64");
const hospitalGrids=Object.fromEntries(levels.map(f=>[f,packGrid(bakeHospitalGrid(f,hospitalProfiles.full))]));
for(const p of Object.values(hospitalProfiles))if(p.profileId!=="full")
  for(const f of p.floors)hospitalGrids[p.profileId+":"+f]=packGrid(bakeHospitalGrid(f,p));
const encoder=await build({entryPoints:["src/frame-worker.js"],bundle:true,minify:true,format:"iife",write:false});
const bytes=encoder.outputFiles[0].contents;
const workerName="frame-worker-"+createHash("sha256").update(bytes).digest("hex").slice(0,16)+".js";
await writeFile("dist/"+workerName,bytes);
// Bundle everything in a normal script so the downloaded game works from file:// too.
await build({
  entryPoints: ["src/main.js"],
  define: {
    FRAME_WORKER_URL: JSON.stringify("/"+workerName),
    DORM_GRID: JSON.stringify(Object.fromEntries(["full","compact","standard","arena"].map(id=>[id,packGrid(bakeDormGrid(dormProfiles[id]))]))),
    HOSPITAL_GRIDS: JSON.stringify(hospitalGrids),
  },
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
for(const name of ["game.js","style.css","work.css","ward.css","round.css"]){
  const hash=createHash("sha256").update(await readFile("dist/"+name)).digest("hex").slice(0,16);
  html=html.replaceAll('"'+name+'"','"'+name+'?v='+hash+'"');
}
await writeFile("dist/index.html",html);
// The archive can be downloaded once and opened with no server or internet.
const offline = {};
const portraits=(await readdir("dist/portraits")).filter(name=>/\.webp$/.test(name)).map(name=>"portraits/"+name);
for (const name of [workerName, "index.html", "dorm-map.html", "style.css", "work.css", "ward.css", "round.css", "maps.webp", "game.js", "three-license.txt", "favicon.ico", "favicon-32.png", "favicon-192.png", "favicon.svg", "apple-touch-icon.png", ...["light","ward","fuse","key","tape","log","film","medkit"].map(type=>"items/"+type+".webp"), ...portraits]) {
  offline[name] = await readFile("dist/" + name);
}
await writeFile("dist/03-33-offline.zip", zipSync(offline, { level: 7 }));
