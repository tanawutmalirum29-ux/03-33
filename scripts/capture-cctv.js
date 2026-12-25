// Development-only capture entry point. Bundle with esbuild and load in a
// browser with a visible 384 x 216 canvas named world. Save the returned data
// URL into src/cctv-atlas.js. No capture code goes into the production bundle.
import { createScene } from "../src/scene.js";
import { feeds } from "../src/cameras.js";
import { screenFeeds } from "../src/cctv-atlas.js";
import { newGame } from "../src/game.js";

export function captureCctvAtlas(canvas) {
  const w = 384, h = 216;
  const atlas = document.createElement("canvas");
  atlas.width = w * 2; atlas.height = h * 2;
  const c = atlas.getContext("2d");
  const world = createScene(canvas);
  const game = newGame();
  game.stage = "evidence";
  game.installed = 2;
  game.ghost.active = false;
  const player = game.players[0];
  player.floor = 2; player.light = false; player.hidden = 210;
  for (const [tile, index] of screenFeeds.entries()) {
    player.camera = index;
    world.render(1000, game, 0, { exposure: 1.05, light: false, bob: 0, yaw: 0, pitch: 0 });
    const x = (tile % 2) * w, y = Math.floor(tile / 2) * h;
    c.drawImage(canvas, x, y, w, h);
    // Labels identify the source and that this is an archived still, not a
    // live feed with potentially misleading player/ghost locations.
    c.fillStyle = "#071312c0"; c.fillRect(x, y, w, 21);
    c.font = "bold 12px monospace"; c.fillStyle = "#defff0";
    const name = ["WING A", "WING B", "NORTH", "SOUTH"][index % 4];
    c.fillText("CAM " + String(index + 1).padStart(2, "0") + " / " + feeds[index].floor + "F " + name, x + 7, y + 14);
    c.fillStyle = "#a9c9bc"; c.textAlign = "right";
    c.fillText("STILL", x + w - 7, y + 14); c.textAlign = "left";
    c.fillStyle = "#07131220";
    for (let row = 23; row < h; row += 4) c.fillRect(x, y + row, w, 1);
  }
  return atlas.toDataURL("image/jpeg", 0.78);
}
window.captureCctvAtlas = captureCctvAtlas;
